import * as T from "three";
import { parts, vessel } from "./models";
import { gulls, lights, port } from "./port";
import { sea, skyline } from "./water";

type Signals = { authorized: boolean; warning: boolean };
const ease = T.MathUtils.smoothstep;
const lerp = T.MathUtils.lerp;
const damp = T.MathUtils.damp;

function world(scene: T.Scene, compact: boolean) {
  const kit = parts();
  const yard = new T.Scene();
  scene.add(yard);
  const model = vessel(yard, kit);
  const crane = port(yard, kit);
  const lamps = lights(yard, model.ship);
  const birds = compact ? [] : gulls(yard);
  const water = sea(scene, compact);
  const ambient = new T.HemisphereLight(0xfff6fa, 0x699cbe, 1.42);
  const sun = new T.DirectionalLight(0xffd396, 2.67);
  sun.position.set(-8, 8, 2);
  const rim = new T.DirectionalLight(0xffb064, 2.45);
  rim.position.set(-4, 4, -9);
  const fill = new T.DirectionalLight(0xc5eaff, 0.91);
  fill.position.set(3, 2, 5);
  scene.add(ambient, sun, rim, fill);
  sun.castShadow = !compact;
  Object.assign(sun.shadow.camera, { near: 0.5, far: 27, left: -7, right: 7, bottom: -6, top: 6 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.013;
  sun.shadow.bias = -0.0003;
  sun.shadow.radius = 2.5;
  scene.fog = new T.Fog(0xf4ab86, 16.9, 43);
  return { model, crane, lamps, water, sun, rim, ambient, yard, birds };
}

// One continuous, reversible cycle per slot. Reversing the target reverses
// the same spatial path, including the unloaded hook's trip back to the pier.
function transfers({ model, crane }: ReturnType<typeof world>, progress: number, focus: number, t: number) {
  const { source, trolley, jib, cable, hook } = crane;
  const { slots, cargo, ship } = model;
  const active = Math.min(slots.length - 1, Math.floor(progress));
  const phase = progress - active;
  ship.updateMatrix();
  const destination = slots[active].clone().applyMatrix4(ship.matrix);
  const lift = ease(phase, 0.045, 0.255);
  const cross = ease(phase, 0.225, 0.55);
  const lower = ease(phase, 0.54, 0.745);
  const carried = source.clone().lerp(destination, cross);
  carried.y = lerp(lerp(source.y, 3.99, lift), destination.y, lower);
  const angle = ship.rotation.y * cross;
  for (let i = 0; i < cargo.length; i++) {
    const item = cargo[i];
    item.visible = i <= active;
    if (i < active || phase >= 0.745) {
      item.position.copy(slots[i]).applyMatrix4(ship.matrix);
      if (i === active && phase < 0.835)
        item.position.y += 0.023 * Math.sin(((phase - 0.745) * Math.PI) / 0.09);
      item.quaternion.copy(ship.quaternion);
    } else if (i === active) {
      item.position.copy(carried);
      item.rotation.set(ship.rotation.x * lower, angle, ship.rotation.z * lower);
    }
  }
  const returning = ease(phase, 0.805, 0.962);
  const released = ease(phase, 0.745, 0.828);
  const rest = 1 - focus;
  const end = phase === 1 ? source : carried;
  const head = hook.position.copy(end).lerp(source, returning);
  head.y = lerp(carried.y + 0.31, 4.48, released);
  head.y = lerp(head.y, source.y + 0.31, ease(phase, 0.948, 1));
  head.y += rest * 1.48 * (1 - ease(phase, 0, 0.045) + ease(phase, 0.948, 1));
  head.x += Math.sin(t * 0.82) * 0.02 * rest;
  hook.rotation.y = angle * (1 - returning);
  const dx = head.x - 5.95,
    dz = head.z + 6.4;
  jib.rotation.y = Math.atan2(dx, dz);
  trolley.position.z = Math.hypot(dx, dz);
  cable.position.set(head.x, 5.31, head.z);
  cable.rotation.y = hook.rotation.y;
  cable.scale.y = 5.31 - head.y;
  crane.beacon.material.color.setHex(focus > 0.45 ? 0xffe05e : 0xff4123);
  crane.beacon.scale.setScalar(1 + focus * (0.27 + 0.26 * Math.sin(t * 6)));
}

export function mount(panel: HTMLDivElement, signals: Signals) {
  const login = panel.closest("main")!;
  const form = login.querySelector("form")!;
  const email = form.querySelector<HTMLInputElement>('input[name="email"]')!;
  const password = form.querySelector<HTMLInputElement>('input[name="password"]')!;
  const visibility = form.querySelector<HTMLButtonElement>(".password button")!;
  const submit = form.querySelector<HTMLButtonElement>("button.primary")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = panel.clientHeight < 375 || Math.min(innerWidth, innerHeight) < 600 || innerWidth <= 800;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  if (!context) return;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(43, 1, 0.25, 95);
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let renderer: T.WebGLRenderer | undefined, observer: ResizeObserver | undefined;
  let intersection: IntersectionObserver | undefined;
  let onScreen = true;
  let display: ReturnType<typeof world> | undefined;
  let frame = 0,
    disposed = false,
    exiting = false,
    exitTimer = 0;
  let bounds = panel.getBoundingClientRect();
  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    controller.abort();
    observer?.disconnect();
    intersection?.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(exitTimer);
    canvas.remove();
    const resources = new Set<{ dispose(): void }>();
    scene.traverse((obj) => {
      if (obj instanceof T.InstancedMesh) resources.add(obj);
      if (obj instanceof T.Mesh || obj instanceof T.Sprite) {
        if (obj.geometry) resources.add(obj.geometry);
        resources.add(obj.material);
        if (obj.material.map) resources.add(obj.material.map);
      }
    });
    resources.forEach((resource) => resource.dispose());
    if (scene.background instanceof T.Texture) scene.background.dispose();
    display?.sun.shadow.dispose();
    display?.water.noise.dispose();
    display?.water.reflection.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
  };
  try {
    const gl = new T.WebGLRenderer({ canvas, context, alpha: false, antialias: true });
    renderer = gl;
    gl.debug.onShaderError = () => {
      throw new Error("Harbor shader unavailable");
    };
    gl.shadowMap.enabled = !compact;
    gl.shadowMap.type = T.PCFShadowMap;
    gl.shadowMap.autoUpdate = false;
    const harbor = world(scene, compact);
    display = harbor;
    const { model, lamps, water, sun, rim, ambient, yard } = harbor;
    const { ship, shutters, windows, radar } = model;
    const uniforms = water.uniforms;
    const look = new T.Vector3();
    let side = 1,
      vertical = false;
    let t = 0,
      previous = 0,
      lastMirror = -1,
      lastShadow = -1,
      lastEmail = -1;
    let progress = 0,
      target = 0,
      pulse = 0,
      ripple = 10,
      warning = 0;
    let px = 0,
      py = 0,
      cursorX = 0,
      cursorY = 0,
      privacy = 0,
      focus = 0,
      engine = 0,
      journey = 0,
      show = 0;
    let quality = 1,
      slow = 0;
    let dirty = true;
    function resize() {
      if (disposed || exiting) return;
      bounds = panel.getBoundingClientRect();
      const { width, height } = bounds;
      if (!width || !height) return;
      const rect = form.getBoundingClientRect();
      vertical = rect.top >= bounds.bottom - 1;
      side = vertical || rect.left > bounds.left ? 1 : -1;
      yard.scale.x = side;
      model.decal.scale.x = side;
      sun.position.x = -8 * side;
      rim.position.x = -4 * side;
      uniforms.side.value = side;
      const aspect = width / height;
      if (Math.abs(aspect - camera.aspect) > 0.01 || !scene.background) {
        if (scene.background instanceof T.Texture) scene.background.dispose();
        scene.background = skyline(aspect);
      }
      if (scene.background instanceof T.Texture) {
        scene.background.repeat.x = side;
        scene.background.offset.x = side === 1 ? 0 : 1;
      }
      camera.aspect = aspect;
      gl.setPixelRatio(Math.min(window.devicePixelRatio, compact || vertical ? 1.2 : 1.65) * quality);
      gl.setSize(width, height, false);
      wake();
    }
    const updateTarget = () => {
      const length = email.value.length;
      if (length === lastEmail) return;
      lastEmail = length;
      target = Math.min(model.slots.length, Math.ceil(length / 4));
      wake();
    };
    // Reduced motion draws a single still on demand, including after a resize.
    function wake() {
      dirty = true;
      if (!disposed && onScreen && !document.hidden && !frame) frame = requestAnimationFrame(tick);
    }
    email.addEventListener("input", updateTarget, options);
    email.addEventListener("change", updateTarget, options);
    password.addEventListener(
      "input",
      () => {
        if (!reduced.matches) {
          pulse = 1;
          ripple = 0;
        }
      },
      options,
    );
    form.addEventListener("focusin", wake, options);
    form.addEventListener("focusout", wake, options);
    visibility.addEventListener("click", wake, options);
    reduced.addEventListener("change", wake, options);
    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "touch") return;
        cursorX = (e.clientX / window.innerWidth) * 2 - 1;
        cursorY = (e.clientY / window.innerHeight) * 2 - 1;
      },
      options,
    );
    const reset = () => {
      cursorX = cursorY = 0;
    };
    document.documentElement.addEventListener("pointerleave", reset, options);
    window.addEventListener("blur", reset, options);
    canvas.addEventListener("webglcontextlost", cleanup, options);
    function render(now: number) {
      if (disposed || document.hidden) return;
      const dt = previous ? Math.min(0.28, (now - previous) / 1000) : 0;
      previous = now;
      const still = reduced.matches;
      updateTarget();
      if (still) {
        pulse = 0;
        ripple = 10;
      }
      if (!still) t += dt;
      const active = document.activeElement;
      const hidden = active === password || active === visibility;
      const visible = visibility.getAttribute("aria-pressed") === "true";
      const usingEmail = active === email;
      const approach = (v: number, to: number, rate = 4) => (still ? to : damp(v, to, rate, dt));
      if (signals.warning) {
        warning = 1;
        signals.warning = false;
      }
      if (signals.authorized && !still) journey += dt;
      warning = still ? 0 : Math.max(0, warning - dt * 0.96);
      pulse = Math.max(0, pulse - dt * 1.6);
      ripple += dt;
      focus = approach(focus, usingEmail ? 1 : 0);
      privacy = approach(privacy, hidden || visible ? 1 : 0);
      show = approach(show, visible ? 1 : 0);
      px = approach(px, still ? 0 : cursorX, 3.6);
      py = approach(py, still ? 0 : cursorY, 3.6);
      const power = signals.authorized
        ? 1.4
        : submit.disabled
          ? 0.91
          : submit.matches(":hover") && !warning
            ? 0.56
            : 0;
      engine = approach(engine, still ? 0 : power, 6);
      const goal = hidden || submit.disabled ? Math.round(progress) : target;
      const distance = goal - progress;
      const prior = progress;
      if (still) progress = target;
      else if (!usingEmail || focus > 0.75 || prior % 1 !== 0)
        progress +=
          Math.sign(distance) *
          Math.min(Math.abs(distance), dt * Math.min(1.18, 0.62 + Math.abs(distance) * 0.17));
      if (!still && Math.floor(progress + 0.255) !== Math.floor(prior + 0.255)) ripple = 0;
      const tilt = vertical ? -0.15 : 0.125;
      const bob = still ? 0 : Math.sin(1.33 * t) * 0.046 + Math.sin(t * 0.86) * 0.018;
      ship.rotation.order = "YXZ";
      ship.rotation.y = -0.535 + tilt * focus - tilt * 1.48 * privacy - tilt * 0.92 * show + px * 0.042 * side;
      ship.rotation.z = still ? 0 : Math.sin(t * 1.35 + 0.4) * 0.011;
      ship.rotation.x = still ? 0 : Math.sin(1.02 * t) * 0.021 + engine * 0.005 * Math.sin(t * 22);
      const sailing = journey * 2.8 + journey * journey * 2;
      ship.position.set(
        -0.38 + sailing * 0.84,
        bob - progress * 0.012 - 0.044 * Math.exp(-4 * ripple) * Math.sin(ripple * 16),
        sailing * 0.55,
      );
      radar.rotation.y = t * 0.71 + engine * 0.45 + pulse * 0.12;
      shutters.scale.y = 0.025 + privacy * 0.42 + show * 0.55;
      windows.material.emissiveIntensity = 0.62 * (1 - privacy * 0.88);
      transfers(harbor, progress, Math.max(focus, Math.sin((progress % 1) * Math.PI)), t);
      for (const move of harbor.birds) move(t);
      lamps.bow.material.opacity = 0.6 + pulse * 0.7 + engine;
      lamps.running.material.opacity = 0.66 + pulse + engine;
      lamps.mast.material.opacity = 0.55 + 0.23 * Math.sin(t * 3) + pulse + engine;
      lamps.warning.material.opacity = warning * Math.pow(Math.sin(warning * 8), 2) * 1.8;
      lamps.bow.scale.setScalar(0.41 + 0.23 * engine + 0.29 * pulse);
      lamps.running.scale.setScalar(0.42 + 0.4 * engine + 0.48 * pulse);
      sun.intensity = 2.74 - 0.67 * privacy;
      ambient.intensity = 1.36 - 0.13 * privacy;
      rim.intensity = 2.23 - 0.6 * privacy;
      const entrance = still ? 0 : Math.exp(-t * 2.35);
      const span = Math.max(11.8 / camera.aspect, vertical ? 6.9 : 9.6);
      const height = vertical ? 4.45 : 5.93;
      const drift = still ? 0 : 0.083 * Math.sin(0.42 * t);
      camera.position.set(
        side * 0.3 + px * 0.73 + drift - entrance * 1.5,
        height + py * 0.39 + entrance * 1.12,
        16,
      );
      look.set(0.15 * side + px * 0.12, vertical ? 2 : 1.84 + engine * 0.14, 0);
      camera.fov = T.MathUtils.radToDeg(
        2 *
          Math.atan(
            (span * (1 + 0.12 * entrance - 0.042 * focus + 0.03 * engine)) /
              (2 * camera.position.distanceTo(look)),
          ),
      );
      camera.updateProjectionMatrix();
      camera.lookAt(look);
      uniforms.clock.value = t;
      uniforms.energy.value = engine;
      uniforms.ripple.value = ripple;
      uniforms.calm.value = privacy;
      ship.updateWorldMatrix(true, false);
      uniforms.local.value.copy(ship.matrixWorld).invert();
      if (dirty || t - lastShadow > (quality < 1 ? 0.48 : 0.075)) {
        gl.shadowMap.needsUpdate = true;
        lastShadow = t;
      }
      if (dirty || t - lastMirror > (quality < 1 ? 0.46 : compact ? 0.12 : 0.064)) {
        water.reflect(gl, camera, look);
        lastMirror = t;
      }
      gl.render(scene, camera);
      dirty = false;
      if (!canvas.isConnected && !exiting) {
        panel.append(canvas);
        if (!still) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
      }
      if (!still && t > 1 && quality === 1) {
        slow = dt > 0.037 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 10) {
          quality = 0.82;
          gl.shadowMap.type = T.BasicShadowMap;
          resize();
        }
      }
    }
    function tick(now: number) {
      if (disposed || document.hidden) return;
      if ((compact || vertical) && !dirty && !exiting && now - previous < 32) {
        frame = requestAnimationFrame(tick);
        return;
      }
      try {
        render(now);
      } catch {
        cleanup();
        return;
      }
      frame = reduced.matches ? 0 : requestAnimationFrame(tick);
    }
    document.addEventListener(
      "visibilitychange",
      () => {
        cancelAnimationFrame(frame);
        frame = 0;
        previous = 0;
        if (!document.hidden) wake();
        else if (exiting) cleanup();
      },
      options,
    );
    observer = new ResizeObserver(resize);
    observer.observe(panel);
    intersection = new IntersectionObserver(([entry]) => {
      if (disposed || exiting) return;
      onScreen = entry.isIntersecting;
      if (onScreen) wake();
      else {
        cancelAnimationFrame(frame);
        previous = frame = 0;
      }
    });
    intersection.observe(panel);
    const direction = new MutationObserver(resize);
    direction.observe(document.documentElement, { attributes: true, attributeFilter: ["dir"] });
    controller.signal.addEventListener("abort", () => direction.disconnect());
    resize();
    return () => {
      if (
        !signals.authorized ||
        reduced.matches ||
        !onScreen ||
        window.scrollY ||
        document.hidden ||
        disposed ||
        !canvas.parentElement
      ) {
        cleanup();
        return;
      }
      // Continue only the artwork over the already mounted dashboard. No navigation wait.
      exiting = true;
      intersection?.disconnect();
      observer?.disconnect();
      Object.assign(canvas.style, {
        position: "fixed",
        zIndex: "3",
        pointerEvents: "none",
        left: bounds.x + "px",
        top: bounds.y + "px",
        width: bounds.width + "px",
        height: bounds.height + "px",
        borderRadius: vertical ? "0" : "22px",
      });
      document.body.append(canvas);
      canvas
        .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 570, fill: "forwards", easing: "ease-in" })
        .finished.then(cleanup, cleanup);
      exitTimer = window.setTimeout(cleanup, 680);
    };
  } catch {
    cleanup();
  }
}
