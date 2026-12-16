import * as T from "three";
import { group, type Parts, painted } from "./models";

const iron = 0x405969,
  red = 0xd85130,
  cream = 0xffebc2,
  blue = 0x2a495d;
export function port(scene: T.Scene, kit: Parts) {
  const dock = group(scene);
  const { box, beam, finish } = kit.batch(dock, false);
  box(9, 0.23, -6.96, 15, 0.62, 4.5, blue);
  box(9, 0.57, -6.96, 15, 0.12, 4.52, 0xa99482);
  for (let i = 0; i < 20; i++) {
    box(1.8 + i * 0.66, 0.21, -4.68, 0.13, 0.64, 0.18, iron);
    box(1.8 + i * 0.66, 0.58, -4.63, 0.28, 0.085, 0.05, cream);
    if (i % 3 === 0) {
      box(1.8 + i * 0.66, 0.31, -4.56, 0.29, 0.43, 0.14, 0x253646, "bevel");
      box(1.8 + i * 0.66, 0.74, -4.95, 0.16, 0.19, 0.16, iron, "pipe");
      box(1.8 + i * 0.66, 0.82, -4.95, 0.23, 0.085, 0.23, 0xffb12e, "pipe");
    }
  }
  const colors = [0xa54a3d, 0xf7aa48, 0x618595, 0xe37236, 0x285b72];
  for (let i = 0; i < 9; i++)
    for (let k = 0; k < (i % 3) + 1; k++)
      box(2.3 + 1.34 * i, 0.89 + 0.51 * k, -7.9, 1, 1, 1, colors[(i + 2 * k) % 5], "cargo");
  const source = new T.Vector3(2.52, 1.39, -5.13);
  box(source.x, 0.89, source.z, 1, 1, 1, 0x24617d, "cargo");
  // A lattice harbour crane with a rotating jib and independent travelling trolley.
  const tower = group(scene, 5.95, 0.63, -6.4);
  const base = kit.batch(tower);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      base.beam([0.98 * x, 0, z * 0.91], [0.46 * x, 2.22, 0.46 * z], 0.24, red);
      base.box(x, 0.18, z * 0.91, 0.55, 0.32, 0.56, iron);
      base.box(x, 0.025, z * 0.91, 0.75, 0.06, 0.73, 0x524a49, "bevel");
      base.beam([x * 0.92, 0.46, z * 0.822], [x * 0.86, 0.69, z * 0.77], 0.254, cream);
      base.box(0.43 * x, 3.45, 0.43 * z, 0.125, 2.5, 0.125, red);
      for (let i = 0; i < 3; i++) {
        const h = 2.2 + i * 0.83;
        base.beam([0.43 * x, h, 0.43 * z], [-0.43 * x, h + 0.83, 0.43 * z], 0.07, red);
        base.beam([0.43 * x, h, 0.43 * z], [0.43 * x, h + 0.83, -0.43 * z], 0.07, red);
      }
    }
  base.box(0, 2.16, 0, 1.65, 0.22, 1.65, red);
  for (let i = 0; i < 16; i++) base.box(0, 2.35 + 0.14 * i, 0.47, 0.33, 0.028, 0.048, cream);
  for (const s of [-1, 1]) base.box(0.15 * s, 3.4, 0.48, 0.032, 2.32, 0.04, cream);
  base.box(0, 4.6, 0, 1.56, 0.25, 1.56, iron, "pipe");
  base.finish();
  const jib = group(tower, 0, 4.84, 0);
  const arm = kit.batch(jib);
  arm.box(0, 0.1, 0, 1.49, 0.23, 1.49, red);
  arm.box(0, 0.3, -1.77, 1, 0.79, 1.02, iron, "bevel");
  arm.box(0.62, 0.49, 0.65, 0.66, 0.8, 0.95, cream, "bevel");
  arm.box(0.62, 0.59, 0.65, 0.68, 0.38, 0.98, blue, "bevel");
  arm.box(0.62, 0.91, 0.65, 0.78, 0.085, 1.07, red);
  for (const z of [0.3, 0.65, 1]) arm.box(0.62, 0.6, z, 0.695, 0.43, 0.025, cream);
  for (let i = 0; i < 6; i++) arm.box(0, 0.1 + i * 0.1, -2.29, 0.78, 0.036, 0.06, 0x233542);
  for (const s of [-1, 1]) {
    arm.box(0.33 * s, 0.05, 3.63, 0.096, 0.16, 11.38, red);
    arm.box(0.33 * s, 0.48, 3.63, 0.068, 0.068, 11.38, red);
    for (let i = 0; i < 19; i++) {
      const z = -2.06 + i * 0.6;
      arm.beam([0.33 * s, i % 2 ? 0.05 : 0.48, z], [0.33 * s, i % 2 ? 0.48 : 0.05, z + 0.6], 0.055, red);
    }
    arm.beam([0.32 * s, 0.45, -0.65], [0.2 * s, 2.25, 0], 0.115, red);
    arm.beam([0.32 * s, 0.45, 0.65], [0.2 * s, 2.25, 0], 0.115, red);
    for (const z of [-2, 4.7, 9.12]) arm.beam([0.2 * s, 2.22, 0], [0.32 * s, 0.48, z], 0.03, iron);
  }
  arm.box(0, 2.24, 0, 0.6, 0.145, 0.35, cream);
  arm.box(0, 2.39, 0, 0.095, 0.2, 0.095, red, "pipe");
  for (let i = 0; i < 21; i++) {
    arm.box(0.34, 0.61, -1.34 + i * 0.51, 0.018, 0.27, 0.022, cream);
  }
  arm.box(0.34, 0.75, 3.71, 0.024, 0.022, 10.26, cream);
  arm.finish();
  const trolley = group(jib);
  const frame = kit.batch(trolley);
  frame.box(0, -0.09, 0, 0.95, 0.21, 0.79, iron, "bevel");
  frame.finish();
  const cable = group(scene);
  const lines = kit.batch(cable, false);
  for (const s of [-1, 1])
    for (const z of [-1, 1]) lines.box(0.34 * s, -0.5, 0.145 * z, 0.016, 1, 0.016, 0x263749);
  lines.finish();
  const hook = group(scene);
  const bar = kit.batch(hook);
  bar.box(0, 0, 0, 1.21, 0.11, 0.45, 0xffad22, "bevel");
  for (let i = -3; i <= 3; i++) bar.box(i * 0.15, 0, 0, 0.054, 0.115, 0.46, blue);
  bar.box(0, 0.095, 0, 0.82, 0.11, 0.25, iron, "bevel");
  bar.finish();
  // Distant working waterfront and its smaller gantries.
  box(0, 0.05, -19, 82, 0.7, 4, iron);
  for (let i = 0; i < 115; i++) {
    const x = ((i % 38) - 18) * 1.6,
      y = Math.floor(i / 38);
    if (y < 1.1 + Math.cos(i * 6.73)) box(x, 0.67 + 0.52 * y, -17.6, 1.55, 0.5, 1, colors[(i * 3) % 5]);
  }
  for (let i = -20; i <= 20; i++) {
    const h = 0.6 + Math.pow(Math.sin(i * 7.3), 4) * 2;
    box(i * 1.55, h / 2, -21.5, 1.34, h, 1.4, iron);
    if (i % 3 === 0) box(i * 1.55, h + 0.3, -21.5, 0.55, 0.62, 0.7, iron);
  }
  for (const [x, z, s] of [
    [-9, -15, 1.05],
    [-13, -17, 0.8],
    [-5.9, -19, 0.64],
    [9, -17, 0.8],
    [15, -18, 1.1],
  ]) {
    const c = x < -8 ? 0x9b5444 : 0x516475;
    for (const side of [-1, 1]) {
      const a = x + side * s;
      box(a, 1.86 * s, z, 0.26 * s, 3.72 * s, 0.45 * s, c);
      beam([a, 1 * s, z], [x, 3.7 * s, z], 0.135 * s, c);
      box(a, 0.32, z, 0.76 * s, 0.48 * s, 1, c);
      beam([x - 0.65 * s, 6.2 * s, z], [x + side * 3 * s, 3.95 * s, z], 0.055, c);
    }
    box(x - 0.65 * s, 5 * s, z, 0.18, 2.55 * s, 0.43, c);
    box(x, 3.88 * s, z, 6.6 * s, 0.24 * s, 0.6, c);
    box(x - 2.46 * s, 4.2 * s, z, 0.92, 0.66, 0.76, iron);
    box(x + 1.3 * s, 3.52 * s, z, 0.49, 0.43, 0.51, cream);
    for (const u of [1.9, 2.4]) beam([x + u * s, 3.85 * s, z], [x + u * s, 2.3 * s, z], 0.025, iron);
    box(x + 2.15 * s, 2.26 * s, z, 0.8, 0.13, 0.3, blue);
  }
  finish();
  const beacon = lampAtCrane(jib);
  return { jib, trolley, cable, hook, source, beacon };
}

function lampAtCrane(parent: T.Group) {
  const lamp = new T.Mesh(new T.SphereGeometry(0.09, 10, 6), new T.MeshBasicMaterial({ color: 0xff4b22 }));
  lamp.position.set(0, 2.48, 0);
  parent.add(lamp);
  return lamp;
}

export function gulls(parent: T.Scene) {
  const wing = new T.BufferGeometry();
  wing.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        0, 0, -0.063, 0.22, 0.128, 0, 0, 0, 0.064, 0, 0, 0.064, 0.22, 0.128, 0, 0.25, 0.088, 0.079, 0.22, 0.128,
        0, 0.25, 0.088, 0.079, 0.51, 0.048, 0.19,
      ],
      3,
    ),
  );
  wing.computeVertexNormals();
  const feathers = new T.MeshBasicMaterial({ color: 0x263b49, side: T.DoubleSide, fog: false });
  return [0, 1, 2].map((i) => {
    const bird = group(parent);
    bird.scale.setScalar(0.9 - 0.17 * i);
    const wings = [-1, 1].map((s) => {
      const part = new T.Mesh(wing, feathers);
      part.scale.x = s;
      bird.add(part);
      return part;
    });
    return (t: number) => {
      bird.position.set(
        -4.4 + i * 1.05 + 1.6 * Math.sin(0.12 * t),
        7.08 + i * 0.28 + Math.sin(0.9 * t + i) * 0.1,
        -8 - i * 1.7,
      );
      bird.rotation.z = 0.12 * Math.sin(t * 0.73 + i);
      for (const part of wings) part.rotation.z = part.scale.x * Math.sin(4 * t + i) * 0.26;
    };
  });
}

export function lights(scene: T.Scene, ship: T.Group) {
  const glow = painted(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.1, "#fff");
    g.addColorStop(0.23, "#ffffff93");
    g.addColorStop(0.52, "#ffffff27");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  function lamp(root: T.Object3D, x: number, y: number, z: number, color: number, size: number) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    root.add(sprite);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    return sprite;
  }
  for (let i = 0; i < 31; i++) lamp(scene, i * 1.2 - 18, 0.78, -16.8, 0xffad57, 0.35 + (i % 3) * 0.11);
  const bow = lamp(ship, 4.74, 2.45, 0, 0xffdf88, 0.44);
  const mast = lamp(ship, -3.69, 4.76, 0, 0xff6932, 0.44);
  const running = lamp(ship, -3.02, 3.44, 1.16, 0x36ffbc, 0.36);
  const warning = lamp(ship, -3.38, 3.65, 0.8, 0xff9326, 0.8);
  return { bow, mast, running, warning };
}
