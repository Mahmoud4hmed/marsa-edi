import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type Point = [number, number, number];
const navy = 0x112b42,
  steel = 0x395267,
  white = 0xfff5df,
  teal = 0x05847f;
const palette = [0xe64a31, 0x00a699, 0xffae34, 0x2b6ca2, 0xe66b3d, 0xf2efdb, 0x174c6a, 0x17aea5];

export function painted(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function cargoPaint() {
  return painted(512, 192, (c) => {
    c.fillStyle = "#b3b6bb";
    c.fillRect(0, 0, 512, 192);
    const rib = c.createLinearGradient(0, 0, 24, 0);
    for (const [i, color] of [
      "#647080",
      "#818692",
      "#d6d8db",
      "#fff",
      "#fff",
      "#b2b1b4",
      "#828690",
      "#948e83",
    ].entries())
      rib.addColorStop(i / 7, color);
    for (let x = 4; x < 508; x += 24) {
      c.save();
      c.translate(x, 0);
      c.fillStyle = rib;
      c.fillRect(0, 8, 24, 174);
      c.restore();
    }
    const ao = c.createLinearGradient(0, 0, 0, 192);
    ao.addColorStop(0, "#00081066");
    ao.addColorStop(0.18, "#00081000");
    ao.addColorStop(0.84, "#00081000");
    ao.addColorStop(1, "#00081055");
    c.fillStyle = ao;
    c.fillRect(0, 0, 512, 192);
    c.strokeStyle = "#fff";
    c.lineWidth = 5;
    c.strokeRect(5, 4, 502, 182);
    c.fillStyle = "#fff";
    c.fillRect(24, 28, 88, 14);
    c.fillRect(24, 48, 41, 6);
    for (let i = 0; i < 4; i++) c.fillRect(438, 34 + i * 8, 36, 3);
    c.fillStyle = "#353946";
    c.fillRect(416, 127, 55, 26);
    c.fillStyle = "#ffdf65";
    c.fillRect(421, 131, 44, 18);
  });
}

export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// Collect repeated parts into a handful of instanced draws per moving assembly.
export function parts() {
  const shapes = {
    box: new T.BoxGeometry(),
    bevel: new RoundedBoxGeometry(1, 1, 1, 1, 0.056),
    pipe: new T.CylinderGeometry(0.5, 0.5, 1, 10),
    cargo: new RoundedBoxGeometry(1.28, 0.49, 0.49, 1, 0.024),
  };
  const paint = new T.MeshPhongMaterial({ shininess: 28, specular: 0x28282b });
  const coating = new T.MeshPhongMaterial({ map: cargoPaint(), shininess: 34, specular: 0x222025 });
  const axis = new T.Vector3(0, 1, 0);
  function batch(parent: T.Object3D, shadow = true) {
    const data = new Map<keyof typeof shapes, { matrix: T.Matrix4; color: number }[]>();
    function box(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
      kind: keyof typeof shapes = "box",
      q = new T.Quaternion(),
    ) {
      if (!data.has(kind)) data.set(kind, []);
      data
        .get(kind)!
        .push({ matrix: new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(w, h, d)), color });
    }
    function beam(a: Point, b: Point, diam: number, color: number) {
      const v = new T.Vector3(...b).sub(new T.Vector3(...a));
      const mid = new T.Vector3(...a).addScaledVector(v, 0.5);
      box(
        mid.x,
        mid.y,
        mid.z,
        diam,
        v.length(),
        diam,
        color,
        "pipe",
        new T.Quaternion().setFromUnitVectors(axis, v.normalize()),
      );
    }
    function finish() {
      data.forEach((items, key) => {
        const mesh = new T.InstancedMesh(shapes[key], key === "cargo" ? coating : paint, items.length);
        items.forEach(({ matrix, color }, i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, new T.Color(color));
        });
        mesh.castShadow = shadow;
        mesh.receiveShadow = shadow;
        parent.add(mesh);
      });
    }
    return { box, beam, finish };
  }
  function movableCargo(parent: T.Object3D, color: number) {
    const mesh = new T.Mesh(
      shapes.cargo,
      new T.MeshPhongMaterial({ map: coating.map, color, shininess: 34, specular: 0x222025 }),
    );
    parent.add(mesh);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  return { batch, movableCargo };
}
export type Parts = ReturnType<typeof parts>;

// Width stations from transom to stem, flared above the waterline.
const stations = [
  [-5.15, 0.04],
  [-5.13, 0.65],
  [-5.03, 0.92],
  [-4.8, 1.065],
  [-4.38, 1.15],
  [-3.65, 1.19],
  [2.62, 1.19],
  [3.25, 1.15],
  [3.83, 1.04],
  [4.29, 0.88],
  [4.68, 0.68],
  [5.02, 0.43],
  [5.28, 0.16],
  [5.36, 0.015],
];
function hull(root: T.Group) {
  const outline = [...stations, ...[...stations].reverse().map(([x, z]) => [x, -z])];
  const rings = [
    [-0.46, 0.93, 0.79, 0xa53028],
    [0.19, 0.972, 0.95, 0xdc4931],
    [0.22, 0.974, 0.952, 0x112c41],
    [0.36, 0.982, 0.97, 0x162f49],
    [1.06, 1, 1, 0x183852],
    [1.095, 1, 1, 0xe99d50],
    [1.18, 1, 1, 0x152d46],
  ];
  const pos: number[] = [],
    idx: number[] = [],
    colors: number[] = [];
  for (let j = 0; j < rings.length - 1; j++) {
    const base = pos.length / 3,
      n = outline.length;
    for (const [y, sx, sz] of rings.slice(j, j + 2)) {
      for (const [x, z] of outline) {
        const bow = Math.max(0, (x - 3) / 2.36);
        pos.push(x * sx - bow * (1 - sx) * 4, y + Math.pow(bow, 2) * Math.max(0, y - 0.3) * 0.34, z * sz);
        const tint = new T.Color(rings[j + 1][3]).multiplyScalar(y < 0.3 ? 0.76 : 1);
        colors.push(tint.r, tint.g, tint.b);
      }
    }
    for (let i = 0; i < n; i++) {
      const a = base + i,
        b = base + ((i + 1) % n);
      idx.push(a, b, a + n, b, b + n, a + n);
    }
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geom.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  const skin = new T.Mesh(
    geom,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.18 }),
  );
  skin.castShadow = skin.receiveShadow = true;
  root.add(skin);
  const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)));
  const deck = new T.ShapeGeometry(shape);
  deck.rotateX(-Math.PI / 2);
  const vertices = deck.attributes.position;
  for (let i = 0; i < vertices.count; i++)
    vertices.setY(i, 1.18 + 0.3 * Math.pow(Math.max(0, (vertices.getX(i) - 3) / 2.36), 2));
  deck.computeVertexNormals();
  const top = new T.Mesh(deck, new T.MeshStandardMaterial({ color: 0x586579 }));
  top.receiveShadow = true;
  root.add(top);
  const marks = painted(2048, 256, (c) => {
    c.fillStyle = "#fff7df";
    c.font = "900 125px Arial";
    c.textAlign = "center";
    c.fillText("M A R S A", 1100, 170);
    c.save();
    c.translate(-75, 0);
    c.beginPath();
    c.moveTo(588, 141);
    c.lineTo(660, 116);
    c.lineTo(732, 141);
    c.lineTo(708, 176);
    c.lineTo(661, 156);
    c.lineTo(613, 176);
    c.fill();
    c.fillRect(620, 76, 81, 31);
    c.fillRect(645, 56, 31, 30);
    c.restore();
    for (const x of [64, 1970]) {
      for (let i = 0; i < 10; i++) c.fillRect(x, 54 + 17 * i, i % 2 ? 12 : 23, 4);
      c.strokeStyle = "#f5e6d2";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(x - 34, 142, 19, 0, 2 * Math.PI);
      c.stroke();
    }
  });
  const decal = new T.Mesh(
    new T.PlaneGeometry(6.1, 0.79),
    new T.MeshBasicMaterial({ map: marks, transparent: true, depthWrite: false }),
  );
  decal.position.set(-0.5, 0.706, 1.193);
  root.add(decal);
  return decal;
}

export function vessel(scene: T.Scene, kit: Parts) {
  const ship = group(scene);
  const decal = hull(ship);
  const { box, beam, finish } = kit.batch(ship);
  // Safety rails follow the changing height of the bow.
  for (const side of [-1, 1]) {
    const path: Point[] = [];
    for (let i = 0; i < stations.length - 1; i++) {
      const [x, z] = stations[i],
        [xx, zz] = stations[i + 1],
        n = Math.ceil((xx - x) / 0.36);
      for (let k = 0; k < n; k++) {
        const a = x + ((xx - x) * k) / n;
        path.push([
          a,
          1.185 + 0.3 * Math.pow(Math.max(0, (a - 3) / 2.36), 2),
          side * (z + ((zz - z) * k) / n) * 0.98,
        ]);
      }
    }
    path.forEach(([x, y, z], i) => {
      beam([x, y, z], [x, y + 0.145, z], 0.015, white);
      if (i)
        for (const h of [0.065, 0.145]) {
          const [a, b, c] = path[i - 1];
          beam([a, b + h, c], [x, y + h, z], 0.013, white);
        }
    });
    for (const x of [-4.45, -4.15, 4.15, 4.45]) {
      box(x, 1.37, side * 0.45, 0.13, 0.21, 0.13, navy, "pipe");
      box(x, 1.48, side * 0.45, 0.18, 0.04, 0.18, steel, "pipe");
    }
    for (const x of [-4.44, -4.18, -3.93, 3.17, 3.44, 3.71]) {
      box(x, 0.87, side * (x < 0 ? 1.14 : 1.16 - (x - 3.17) * 0.14), 0.13, 0.09, 0.075, 0x051c2c, "bevel");
    }
  }
  const bridge = group(ship, -3.54, 1.19, 0);
  const cabin = kit.batch(bridge);
  const b = cabin.box;
  b(0, 0.94, 0, 1.18, 1.88, 1.65, white, "bevel");
  for (let i = 0; i < 4; i++) {
    const y = 0.42 + i * 0.435;
    b(0, y, 0, 1.33, 0.065, 1.84, 0xe4ddd1, "bevel");
    b(0, y - 0.05, 0, 1.21, 0.042, 1.69, 0x526574);
    for (const s of [-1, 1]) {
      for (let j = -2; j <= 2; j++) b(0.195 * j, y - 0.215, s * 0.833, 0.115, 0.135, 0.035, navy);
      for (let j = -3; j <= 3; j++) b(s * 0.595, y - 0.215, j * 0.215, 0.04, 0.125, 0.123, navy);
      cabin.beam([-0.64, y + 0.14, s * 0.88], [0.64, y + 0.14, s * 0.88], 0.014, white);
      for (let j = -2; j <= 2; j++) b(0.31 * j, y + 0.075, s * 0.88, 0.017, 0.15, 0.017, white);
    }
  }
  // Cantilevered wheelhouse and retractable visor.
  b(0.055, 1.87, 0, 1.55, 0.14, 2.21, white, "bevel");
  b(0.055, 2.05, 0, 1.37, 0.27, 2.08, navy, "bevel");
  b(0.055, 2.24, 0, 1.6, 0.11, 2.29, white, "bevel");
  b(0.055, 2.31, 0, 1.55, 0.05, 2.21, teal, "bevel");
  const windows = new T.Mesh(
    new T.BoxGeometry(1.39, 0.19, 2.1),
    new T.MeshStandardMaterial({ color: 0x355461, emissive: 0xffac54 }),
  );
  bridge.add(windows);
  windows.position.set(0.055, 2.064, 0);
  const shutters = group(bridge, 0.055, 2.18, 0);
  const visor = kit.batch(shutters);
  visor.box(0, -0.12, 0, 1.412, 0.24, 2.115, steel, "bevel");
  for (let j = 0; j < 4; j++) visor.box(0, -0.055 * j, 0, 1.42, 0.015, 2.12, 0x708993);
  visor.finish();
  for (const s of [-1, 1]) {
    for (let j = -3; j <= 3; j++) b(0.055 + j * 0.223, 2.05, 1.066 * s, 0.04, 0.275, 0.05, white);
    for (let j = -5; j <= 5; j++) b(0.055 + 0.71 * s, 2.05, j * 0.205, 0.045, 0.275, 0.033, white);
    b(-0.01, 0.53, 1.025 * s, 0.83, 0.24, 0.23, 0xff6024, "bevel");
    b(-0.01, 0.67, 1.025 * s, 0.59, 0.095, 0.175, white, "bevel");
    for (const x of [-0.31, 0.27]) b(x, 0.54, 1.026 * s, 0.036, 0.28, 0.25, navy);
  }
  // Funnel, receiver domes, antenna stays and radar.
  b(-0.96, 0.72, -0.18, 0.48, 1.44, 0.88, teal, "bevel");
  b(-0.96, 1.27, -0.18, 0.5, 0.16, 0.9, white);
  b(-0.96, 1.52, -0.18, 0.51, 0.2, 0.93, navy, "bevel");
  for (const z of [-0.47, -0.17, 0.13]) b(-0.98, 1.67, z, 0.18, 0.19, 0.18, steel, "pipe");
  b(-0.15, 2.79, 0, 0.088, 1, 0.088, white, "pipe");
  b(-0.15, 3.39, 0, 0.034, 0.34, 0.034, navy, "pipe");
  b(-0.15, 3.06, 0, 0.06, 0.045, 1.19, white);
  for (const s of [-1, 1]) {
    b(0.29, 2.55, 0.65 * s, 0.045, 0.48, 0.045, navy, "pipe");
    b(-0.15, 3.17, 0.56 * s, 0.024, 0.24, 0.024, navy, "pipe");
    cabin.beam([-0.15, 2.39, s * 0.4], [-0.15, 3.05, 0], 0.032, white);
    b(-0.46, 2.46, s * 0.72, 0.22, 0.23, 0.22, white, "bevel");
  }
  const radar = group(bridge, 0.26, 2.75, 0);
  const r = kit.batch(radar);
  r.box(0, -0.19, 0, 0.06, 0.4, 0.06, white, "pipe");
  r.box(0, 0, 0, 0.83, 0.076, 0.09, white, "bevel");
  r.finish();
  cabin.finish();
  box(4.74, 1.91, 0, 0.048, 1.06, 0.048, white, "pipe");
  box(4.74, 2.12, 0, 0.04, 0.04, 0.47, white);
  box(4.17, 1.37, 0, 0.45, 0.2, 0.42, navy, "bevel");
  const xs = [-2.06, -0.72, 0.62, 1.96, 3.3];
  const zs = [-0.765, -0.255, 0.255, 0.765];
  const heights = [3, 2, 2, 2, 1];
  const slots = [
    [1, 3],
    [2, 2],
    [3, 3],
    [2, 3],
    [4, 2],
    [4, 3],
  ].map(([i, j]) => new T.Vector3(xs[i], 1.445 + 0.505 * heights[i], zs[j]));
  for (let i = 0; i < 5; i++) {
    box(xs[i], 1.19, 0, 1.32, 0.058, 2.12, navy);
    for (let j = 0; j < 4; j++) {
      for (let k = 0; k < heights[i]; k++) {
        const color = palette[(i * 5 + j * 2 + k * 3 + i * k + j * k) % palette.length];
        box(xs[i], 1.445 + 0.505 * k, zs[j], 1, 1, 1, color, "cargo");
        if (j === 3) {
          const x = xs[i],
            y = 1.445 + 0.505 * k;
          box(x - 0.42, y + 0.127, 1.014, 0.21, 0.031, 0.009, white);
          box(x - 0.46, y + 0.085, 1.014, 0.13, 0.014, 0.009, white);
          box(x + 0.525, y - 0.14, 1.014, 0.071, 0.054, 0.009, 0xffdc76);
        }
        if (i === 4 || heights[i + 1] <= k) {
          const x = xs[i] + 0.645,
            y = 1.445 + 0.505 * k;
          for (const offset of [-0.164, -0.05, 0.05, 0.164])
            box(x, y, zs[j] + offset, 0.018, 0.416, 0.014, 0x9ca7a6);
          box(x, y, zs[j], 0.012, 0.445, 0.012, steel);
        }
      }
    }
  }
  finish();
  const cargo = slots.map((_, i) =>
    kit.movableCargo(scene, [0xf29429, 0xe55937, 0x058b88, 0xe35130, 0x207990, 0xffab2f][i]),
  );
  return { ship, cargo, slots, windows, shutters, radar, decal };
}
