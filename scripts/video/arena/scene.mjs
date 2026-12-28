import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { Reflector } from "three/addons/objects/Reflector.js";

// Downsample the 4K scene into the 1080p viewport to stabilize thin geometry.
const W = 3840,
  H = 2160,
  PERIOD = 10;
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: "high-performance",
});
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#171d22");
scene.fog = new THREE.FogExp2("#17242c", 0.021);
const camera = new THREE.PerspectiveCamera(72, W / H, 0.08, 110);
const environment = new THREE.PMREMGenerator(renderer);
scene.environment = environment.fromScene(new RoomEnvironment(), 0.055).texture;
scene.environmentIntensity = 0.38;
const mat = (color, roughness = 0.55, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const M = {
  floor: mat("#777f80", 0.78),
  dark: mat("#1e292e", 0.68, 0.3),
  steel: mat("#65747a", 0.34, 0.8),
  aluminum: mat("#c0c7c7", 0.28, 0.85),
  black: mat("#10171a", 0.9),
  rubber: mat("#242b2c", 0.88),
  red: mat("#b33226", 0.38, 0.4),
  blue: mat("#225f96", 0.36, 0.4),
  cream: mat("#d9d4c2", 0.48, 0.2),
  yellow: mat("#d8a646", 0.55, 0.15),
  wall: mat("#59676d", 0.82),
  upper: mat("#303f48", 0.88),
  lane: mat("#35454a", 0.85),
  glass: mat("#172b33", 0.17, 0.75),
};
const led = new THREE.MeshStandardMaterial({
  color: "#e8f2ed",
  emissive: "#c9e8e4",
  emissiveIntensity: 2.2,
  roughness: 0.3,
});
const amber = new THREE.MeshStandardMaterial({
  color: "#f3c477",
  emissive: "#f5b752",
  emissiveIntensity: 1.25,
});
const cyan = new THREE.MeshStandardMaterial({
  color: "#9ccbcc",
  emissive: "#55a9b3",
  emissiveIntensity: 0.7,
  metalness: 0.2,
  roughness: 0.15,
});
const copper = mat("#c97739", 0.3, 0.75),
  cableMaterial = mat("#df762f", 0.55),
  recess = mat("#0b1218", 0.77);
M.red.color.set("#a92119");
M.blue.color.set("#164d94");
M.floor.color.set("#505a61");
M.floor.roughness = 0.52;
M.floor.metalness = 0.27;
M.floor.transparent = true;
M.floor.opacity = 0.9;
M.lane.color.set("#26333c");
M.lane.roughness = 0.58;
M.lane.metalness = 0.2;
M.cream.color.set("#b6bfc0");
M.wall.color.set("#323d46");
M.upper.color.set("#17242e");
const shapeCache = new Map();
function box(w, h, d, material, x = 0, y = 0, z = 0, parent = scene, r = 0.025) {
  const key = [w, h, d, r].join(":");
  if (!shapeCache.has(key))
    shapeCache.set(key, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 4, h / 4, d / 4)));
  const o = new THREE.Mesh(shapeCache.get(key), material);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const cylinderCache = new Map();
function cylinder(r, length, material, parent, x, y, z) {
  const key = r + ":" + length;
  if (!cylinderCache.has(key)) cylinderCache.set(key, new THREE.CylinderGeometry(r, r, length, 20));
  const mesh = new THREE.Mesh(cylinderCache.get(key), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function line(a, b, r = 0.035, material = M.steel, parent = scene) {
  const pa = new THREE.Vector3(...a),
    pb = new THREE.Vector3(...b),
    delta = pb.clone().sub(pa);
  const o = cylinder(
    r,
    delta.length(),
    material,
    parent,
    ...pa.clone().add(pb).multiplyScalar(0.5).toArray()
  );
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return o;
}
function cable(points, parent, r = 0.015, material = cableMaterial) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, r, 7, false), material);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function panel(points, holes, material, parent, position, rotation = [0, 0, 0]) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  for (const corners of holes) {
    const h = new THREE.Path();
    corners.forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y)));
    h.closePath();
    shape.holes.push(h);
  }
  const mesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.045,
      steps: 1,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.008,
      bevelSegments: 2,
    }),
    material
  );
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
let seed = 2731;
function rand() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
function concreteTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 2048;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#869095";
  ctx.fillRect(0, 0, 2048, 2048);
  for (let i = 0; i < 95000; i++) {
    const v = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.012 + rand() * 0.022})`;
    const s = 1 + rand() * 4;
    ctx.fillRect(rand() * 2048, rand() * 2048, s, s);
  }
  for (let i = 0; i < 3500; i++) {
    const x = rand() * 2048,
      y = rand() * 2048;
    ctx.strokeStyle = `rgba(215,224,225,${0.025 + rand() * 0.08})`;
    ctx.lineWidth = 0.4 + rand() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 10 + rand() * 90, y - 3 + rand() * 6);
    ctx.stroke();
  }
  for (let i = 0; i <= 4; i++) {
    ctx.strokeStyle = "rgba(25,40,44,.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i * 512, 0);
    ctx.lineTo(i * 512, 2048);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * 512);
    ctx.lineTo(2048, i * 512);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 5);
  t.anisotropy = 8;
  return t;
}
M.floor.map = concreteTexture();
M.floor.bumpMap = M.floor.map;
M.floor.bumpScale = 0.022;
box(38, 0.18, 30, M.floor, 0, -0.105, -2, scene, 0.01);
// Low-resolution planar reflections deliberately blurred and mixed below the
// rough translucent floor; no painted/borrowed scene imagery is involved.
const reflectionShader = {
  ...Reflector.ReflectorShader,
  uniforms: THREE.UniformsUtils.clone(Reflector.ReflectorShader.uniforms),
};
reflectionShader.fragmentShader = reflectionShader.fragmentShader.replace(
  "vec4 base = texture2DProj( tDiffuse, vUv );",
  `vec2 uv=vUv.xy/vUv.w; vec4 base=vec4(0.0);
 for(int xx=-2;xx<=2;xx++)for(int yy=-2;yy<=2;yy++)base+=texture2D(tDiffuse,uv+vec2(float(xx),float(yy))*.0019)/25.0;`
);
const reflector = new Reflector(new THREE.PlaneGeometry(38, 30), {
  textureWidth: 960,
  textureHeight: 540,
  color: 0x555b60,
  clipBias: 0.003,
  multisample: 2,
  shader: reflectionShader,
});
reflector.rotation.x = -Math.PI / 2;
reflector.position.set(0, -0.017, -2);
scene.add(reflector);
const reflectBefore = reflector.onBeforeRender;
reflector.onBeforeRender = function (r, s, c, ...rest) {
  if (!s.overrideMaterial) reflectBefore.call(this, r, s, c, ...rest);
};

// A wide, continuous practice lane. Everything is geometry or generated texture.
const track = new THREE.Shape();
track.absellipse(0, 0, 6.0, 4.9, 0, Math.PI * 2, false);
const hole = new THREE.Path();
hole.absellipse(0, 0, 3.5, 2.55, 0, Math.PI * 2, true);
track.holes.push(hole);
const trackMesh = new THREE.Mesh(new THREE.ShapeGeometry(track, 100), M.lane);
trackMesh.rotation.x = -Math.PI / 2;
trackMesh.position.set(0, 0.002, -1.4);
trackMesh.receiveShadow = true;
scene.add(trackMesh);
function ellipseStripe(rx, rz, color, width = 0.045) {
  const curve = new THREE.EllipseCurve(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
  const points = curve.getPoints(180).map((p) => new THREE.Vector3(p.x, 0.014, -1.4 - p.y));
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 180, width, 5, true),
    color
  );
  mesh.receiveShadow = true;
  scene.add(mesh);
}
ellipseStripe(5.88, 4.78, M.cream, 0.035);
ellipseStripe(3.62, 2.67, M.cream, 0.032);
for (let i = 0; i < 40; i++) {
  const a = (i / 40) * Math.PI * 2;
  const mark = box(
    0.055,
    0.012,
    0.37,
    M.yellow,
    4.5 * Math.sin(a),
    0.018,
    -1.4 + 3.7 * Math.cos(a),
    scene,
    0.002
  );
  mark.rotation.y = Math.atan2(4.5 * Math.cos(a), -3.7 * Math.sin(a));
}
// Low islands with bevelled steel, colored docking blocks, diagonal caution paint.
for (const side of [-1, 1]) {
  box(1.8, 0.22, 1.9, M.dark, side * 2.2, 0.11, -1.5);
  box(1.55, 0.28, 1.55, side < 0 ? M.red : M.blue, side * 2.2, 0.33, -1.5);
  box(1.35, 0.025, 1.35, M.steel, side * 2.2, 0.485, -1.5);
  for (let i = 0; i < 6; i++)
    box(0.04, 0.012, 1.3, M.black, side * 2.2 - 0.6 + i * 0.23, 0.508, -1.5);
  box(1.8, 0.06, 0.12, led, side * 2.2, 0.18, -0.49);
}
// Arena perimeter: matte impact skirts, glazing, and clean industrial upper wall.
for (const side of [-1, 1]) {
  box(0.24, 1.2, 22, M.dark, side * 13.5, 0.6, -2);
  box(0.18, 3.2, 24, M.wall, side * 14, 2.8, -2);
  box(0.18, 3, 24, M.upper, side * 14, 5.85, -2);
  line([side * 13.5, 1.25, -13], [side * 13.5, 1.25, 9], 0.045, M.aluminum);
  for (let z = -12; z < 10; z += 3.4) {
    box(0.15, 6.5, 0.16, M.dark, side * 13.8, 3.25, z);
    box(0.05, 0.09, 2.55, led, side * 13.86, 3.1, z + 1.55);
    box(0.18, 0.5, 0.85, side < 0 ? M.red : M.blue, side * 13.35, 0.7, z + 1.5);
  }
}
box(29, 1.15, 0.25, M.dark, 0, 0.575, -13.6);
box(29, 5.8, 0.22, M.upper, 0, 4.05, -13.9);
for (let x = -12; x <= 12; x += 3) {
  box(0.15, 6.9, 0.22, M.dark, x, 3.45, -13.65);
  box(2.5, 2.6, 0.06, M.glass, x + 1.5, 4.6, -13.7);
  box(2.6, 0.06, 0.065, led, x + 1.5, 2.6, -13.48);
}
// Dark chamfered buttresses and recessed metal ventilation banks add depth.
for (const side of [-1, 1])
  for (let z = -11; z < 8; z += 4.8) {
    panel(
      [
        [0, 0],
        [0.5, 0],
        [0.5, 3.5],
        [0.34, 4.4],
        [0, 4.65],
      ],
      [],
      M.dark,
      scene,
      [side * 13.1, 0, z],
      [0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0]
    );
    box(0.13, 1.7, 2.55, recess, side * 13.73, 4.05, z + 1.4);
    for (let j = 0; j < 16; j++)
      box(0.15, 0.036, 2.45, M.steel, side * 13.64, 3.29 + j * 0.095, z + 1.4, scene, 0.003);
  }
for (let x = -10; x <= 10; x += 5) {
  box(3.2, 1.5, 0.17, recess, x, 5.4, -13.48);
  for (let j = 0; j < 12; j++)
    box(3.05, 0.036, 0.13, M.steel, x, 4.76 + j * 0.115, -13.36, scene, 0.003);
}
const teamLights = [];
for (const side of [-1, 1]) {
  const glowMat = new THREE.MeshStandardMaterial({
    color: side < 0 ? "#a73028" : "#2b78cd",
    emissive: side < 0 ? "#da291a" : "#1d68df",
    emissiveIntensity: 2.1,
  });
  for (let z = -10; z <= 4; z += 3.5) {
    box(0.07, 0.15, 1.4, glowMat, side * 13.3, 0.46, z);
  }
  const lamp = new THREE.PointLight(side < 0 ? "#f04b35" : "#458dff", 55, 15, 2);
  lamp.position.set(side * 10, 1.15, -5);
  scene.add(lamp);
  teamLights.push(lamp);
}
// Rear service gate and opaque team bays, without symbols, lettering or logos.
box(4.8, 2.7, 0.4, M.wall, 0, 1.35, -13.3);
for (let y = 0.25; y < 2.65; y += 0.19) box(4.5, 0.04, 0.07, M.steel, 0, y, -13.05);
for (const side of [-1, 1]) {
  box(2.5, 1.3, 0.7, side < 0 ? M.red : M.blue, side * 8.6, 0.65, -12.7);
  box(2.2, 0.09, 0.8, M.aluminum, side * 8.6, 1.33, -12.7);
  box(1.6, 0.06, 0.05, led, side * 8.6, 0.45, -12.25);
}
for (let z = -11; z <= 8; z += 5) {
  line([-14, 7.45, z], [14, 7.45, z], 0.09, M.dark);
  line([-14, 6.85, z], [14, 6.85, z], 0.055, M.steel);
  for (let x = -13; x < 13; x += 2) line([x, 6.85, z], [x + 2, 7.45, z], 0.028, M.steel);
  box(16, 0.065, 0.22, led, 0, 7.31, z + 0.6);
  box(16, 0.07, 0.3, M.dark, 0, 7.4, z + 0.6);
}
// Foreground scale: a low armored curb, inset emissive strips and precision seams.
for (const side of [-1, 1]) {
  box(3, 0.24, 0.65, M.dark, side * 8.8, 0.12, 5.5);
  box(2.85, 0.08, 0.12, side < 0 ? M.red : M.blue, side * 8.8, 0.29, 5.54);
  for (let i = 0; i < 6; i++) {
    const stripe = box(0.18, 0.015, 0.52, M.yellow, side * 8.8 - 1.14 + i * 0.43, 0.25, 5.5);
    stripe.rotation.y = -0.34;
  }
}

// Original, non-weaponized four-wheel racers with machined hubs and roller tires.
function makeRobot(team, variant = 0) {
  const root = new THREE.Group();
  scene.add(root);
  const body = new THREE.Group();
  root.add(body);
  const paint = team === "red" ? M.red : M.blue;
  const wheels = [];
  // Open ladder chassis, recessed electronics and visible diagonal bracing.
  for (const side of [-1, 1]) box(0.09, 0.13, 1.68, M.dark, side * 0.56, 0.43, 0, body, 0.015);
  for (const z of [-0.7, -0.22, 0.36, 0.76])
    box(1.25, 0.1, 0.075, M.steel, 0, 0.43, z, body, 0.012);
  line([-0.56, 0.43, -0.7], [0.56, 0.43, 0.76], 0.035, M.dark, body);
  line([0.56, 0.43, -0.7], [-0.56, 0.43, 0.76], 0.035, M.dark, body);
  box(0.72, 0.2, 0.73, recess, 0, 0.61, -0.18, body, 0.035);
  box(0.94, 0.035, 0.94, M.steel, 0, 0.76, -0.03, body, 0.015);
  box(0.75, 0.13, 0.44, M.dark, 0, 0.85, -0.28, body, 0.04);
  const hood = box(1.16, 0.055, 0.59, paint, 0, 0.73, 0.52, body, 0.025);
  hood.rotation.x = -0.22;
  panel(
    [
      [-0.61, 0],
      [0.61, 0],
      [0.68, 0.19],
      [0.55, 0.35],
      [-0.55, 0.35],
      [-0.68, 0.19],
    ],
    [],
    paint,
    body,
    [0, 0.43, 0.82],
    [-0.24, 0, 0]
  );
  panel(
    [
      [-0.55, 0],
      [0.55, 0],
      [0.63, 0.16],
      [0.51, 0.3],
      [-0.51, 0.3],
      [-0.63, 0.16],
    ],
    [],
    M.dark,
    body,
    [0, 0.42, -0.87],
    [0.16, Math.PI, 0]
  );
  const contact = document.createElement("canvas");
  contact.width = contact.height = 128;
  const contactCtx = contact.getContext("2d"),
    g = contactCtx.createRadialGradient(64, 64, 7, 64, 64, 64);
  g.addColorStop(0, "rgba(0,0,0,.8)");
  g.addColorStop(0.4, "rgba(0,0,0,.45)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  contactCtx.fillStyle = g;
  contactCtx.fillRect(0, 0, 128, 128);
  const contactMaterial = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(contact),
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
  });
  const contactMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.25), contactMaterial);
  contactMesh.rotation.x = -Math.PI / 2;
  contactMesh.position.y = 0.009;
  root.add(contactMesh);
  box(1.53, 0.14, 0.15, M.aluminum, 0, 0.45, 0.94, body, 0.04);
  box(1.37, 0.18, 0.13, M.dark, 0, 0.57, -0.94, body, 0.04);
  for (const side of [-1, 1]) {
    line([side * 0.62, 0.53, -0.73], [side * 0.62, 0.53, 0.73], 0.025, M.aluminum, body);
    const sideShape = [
      [-0.7, 0],
      [0.65, 0],
      [0.78, 0.15],
      [0.58, 0.34],
      [-0.59, 0.34],
      [-0.77, 0.17],
    ];
    const holes = [];
    for (let i = 0; i < 4; i++) {
      const x = -0.51 + i * 0.25;
      holes.push([
        [x, 0.1],
        [x + 0.12, 0.1],
        [x + 0.22, 0.25],
        [x + 0.1, 0.25],
      ]);
    }
    panel(sideShape, holes, paint, body, [side * 0.64, 0.51, -0.02], [0, (side * Math.PI) / 2, 0]);
    box(0.12, 0.14, 0.43, M.dark, side * 0.73, 0.47, 0, body, 0.02);
    box(0.07, 0.045, 0.5, M.aluminum, side * 0.79, 0.48, 0, body, 0.008);
    cable(
      [
        [side * 0.57, 0.61, -0.74],
        [side * 0.6, 0.69, -0.5],
        [side * 0.59, 0.66, 0],
        [side * 0.59, 0.57, 0.55],
        [side * 0.5, 0.58, 0.73],
      ],
      body,
      0.018
    );
    cable(
      [
        [side * 0.52, 0.62, -0.7],
        [side * 0.55, 0.7, -0.42],
        [side * 0.54, 0.65, 0.13],
        [side * 0.54, 0.58, 0.51],
      ],
      body,
      0.012,
      recess
    );
    line([side * 0.57, 0.7, 0.75], [side * 0.57, 0.44, 0.99], 0.035, M.aluminum, body);
    for (const z of [-0.53, 0.46]) {
      const guard = box(0.29, 0.11, 0.51, paint, side * 0.77, 0.8, z, body, 0.045);
      guard.rotation.z = -side * 0.075;
    }
    for (let i = 0; i < 8; i++)
      box(0.17, 0.025, 0.025, M.black, side * 0.48, 0.886, -0.72 + i * 0.09, body, 0.006);
    for (const z of [-0.66, 0.67]) {
      const bolt = cylinder(0.035, 0.018, M.aluminum, body, side * 0.48, 0.901, z);
      bolt.castShadow = false;
    }
    const lamp = box(0.18, 0.07, 0.05, led, side * 0.45, 0.64, 1.022, body, 0.01);
    lamp.castShadow = false;
  }
  // Compact instrument pod rather than a weapon/turret silhouette.
  cylinder(0.14, 0.23, M.steel, body, 0, 0.99, -0.22);
  cylinder(0.18, 0.045, M.dark, body, 0, 1.09, -0.22);
  for (const side of [-1, 1]) {
    box(0.055, 0.3, 0.18, M.aluminum, side * 0.3, 1.22, -0.23, body, 0.015);
    cylinder(0.065, 0.08, copper, body, side * 0.34, 1.28, -0.23).rotation.z = Math.PI / 2;
  }
  box(variant ? 0.57 : 0.53, 0.24, 0.35, recess, 0, 1.29, -0.2, body, 0.025);
  box(0.47, 0.035, 0.31, M.steel, 0, 1.43, -0.2, body, 0.01);
  const lenses = [
    [-0.12, 0.088],
    [0.16, 0.051],
  ];
  for (const [x, r] of lenses) {
    cylinder(r + 0.027, 0.085, M.black, body, x, 1.3, 0.017).rotation.x = Math.PI / 2;
    cylinder(r + 0.012, 0.014, copper, body, x, 1.3, 0.064).rotation.x = Math.PI / 2;
    cylinder(r, 0.018, M.glass, body, x, 1.3, 0.078).rotation.x = Math.PI / 2;
    cylinder(r * 0.73, 0.004, cyan, body, x, 1.3, 0.09).rotation.x = Math.PI / 2;
    cylinder(r * 0.4, 0.006, M.black, body, x, 1.3, 0.094).rotation.x = Math.PI / 2;
  }
  cable(
    [
      [0.2, 0.8, -0.3],
      [0.29, 0.95, -0.38],
      [0.22, 1.12, -0.45],
      [0.15, 1.27, -0.4],
    ],
    body,
    0.013
  );
  box(0.13, 0.018, 0.14, amber, 0, 1.457, -0.25, body, 0.008);
  for (const side of [-1, 1])
    for (const z of [-0.61, 0.61]) {
      const wheel = new THREE.Group();
      wheel.position.set(side * 0.83, 0.34, z);
      root.add(wheel);
      wheels.push(wheel);
      cylinder(0.258, 0.22, M.black, wheel, 0, 0, 0).rotation.z = Math.PI / 2;
      for (let j = 0; j < 14; j++) {
        const a = (j / 14) * Math.PI * 2;
        const roller = cylinder(
          0.049,
          0.25,
          M.rubber,
          wheel,
          0,
          0.278 * Math.cos(a),
          0.278 * Math.sin(a)
        );
        roller.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(
            1,
            -Math.sin(a) * side * Math.sign(z),
            Math.cos(a) * side * Math.sign(z)
          ).normalize()
        );
      }
      cylinder(0.19, 0.026, M.aluminum, wheel, side * 0.129, 0, 0).rotation.z = Math.PI / 2;
      cylinder(0.118, 0.035, paint, wheel, side * 0.148, 0, 0).rotation.z = Math.PI / 2;
      cylinder(0.052, 0.052, M.steel, wheel, side * 0.17, 0, 0).rotation.z = Math.PI / 2;
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * Math.PI * 2;
        cylinder(
          0.018,
          0.018,
          M.black,
          wheel,
          side * 0.17,
          0.15 * Math.cos(a),
          0.15 * Math.sin(a)
        ).rotation.z = Math.PI / 2;
      }
      for (let j = 0; j < 18; j++) {
        const a = (j / 18) * Math.PI * 2;
        const tooth = box(
          0.024,
          0.035,
          0.037,
          M.steel,
          side * 0.19,
          0.095 * Math.cos(a),
          0.095 * Math.sin(a),
          wheel,
          0.004
        );
        tooth.rotation.x = a;
        tooth.castShadow = false;
      }
      const tyreContact = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.8), contactMaterial);
      tyreContact.rotation.x = -Math.PI / 2;
      tyreContact.position.set(side * 0.83, 0.012, z);
      root.add(tyreContact);
    }
  return { root, body, wheels };
}
const red = makeRobot("red"),
  blue = makeRobot("blue", 1);

scene.add(new THREE.HemisphereLight("#b2cbdc", "#33302c", 0.48));
function sun(color, intensity, x, y, z, size) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(x, y, z);
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
  light.shadow.camera.left = -17;
  light.shadow.camera.right = 17;
  light.shadow.camera.top = 15;
  light.shadow.camera.bottom = -15;
  light.shadow.camera.near = 0.3;
  light.shadow.camera.far = 60;
  light.shadow.bias = -0.00015;
  light.shadow.normalBias = 0.025;
  light.shadow.radius = 4;
  scene.add(light);
  return light;
}
sun("#ffe3bd", 4.4, -5, 8, 5, 4096);
const fill = new THREE.DirectionalLight("#7eafe0", 0.72);
fill.position.set(10, 7, -4);
scene.add(fill);
const rim = new THREE.DirectionalLight("#85bce3", 2.3);
rim.position.set(4, 6, -10);
scene.add(rim);
const target = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, target);
composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const ao = new GTAOPass(scene, camera, W, H);
ao.updateGtaoMaterial({
  radius: 0.45,
  thickness: 0.6,
  distanceExponent: 1.2,
  distanceFallOff: 0.9,
});
ao.blendIntensity = 1.2;
composer.addPass(ao);
const bokeh = new BokehPass(scene, camera, { focus: 7.4, aperture: 0.00008, maxblur: 0.004 });
composer.addPass(bokeh);
composer.addPass(new OutputPass());

// Travel is not linear in the polar angle of an ellipse. Integrate its arc
// length, then add opposite yaw contributions for the left and right wheels.
// Use complete turns for a seamless loop (effective rolling radius ~0.328).
const path = new THREE.EllipseCurve(0, 0, 4.4, 3.45, -0.64, Math.PI * 2 - 0.64);
const lengthSamples = path.getLengths(2400);
function wheelTravel(angle) {
  const sample = (angle / (Math.PI * 2)) * 2400;
  const i = Math.floor(sample);
  const length = THREE.MathUtils.lerp(
    lengthSamples[i],
    lengthSamples[i + 1] ?? lengthSamples[i],
    sample - i
  );
  return (12 * Math.PI * 2 * length) / lengthSamples[2400];
}
const heading = (a) => Math.atan2(4.4 * Math.cos(a), -3.45 * Math.sin(a));
window.renderFrame = (time) => {
  const angle = ((time % PERIOD) / PERIOD) * Math.PI * 2;
  for (const [robot, phase] of [
    [red, -0.64],
    [blue, Math.PI - 0.64],
  ]) {
    const a = angle + phase;
    robot.root.position.set(4.4 * Math.sin(a), -0.005, -1.4 + 3.45 * Math.cos(a));
    robot.root.rotation.y = heading(a);
    robot.body.rotation.z = 0.012 * Math.sin(a * 2);
    robot.body.position.y = 0.006 * Math.cos(a * 8);
    for (const wheel of robot.wheels)
      wheel.rotation.x =
        wheelTravel(angle) - Math.sign(wheel.position.x) * 4 * (heading(a) - heading(phase));
  }
  camera.position.set(
    0.08 * Math.sin(angle),
    1.06 + 0.012 * Math.sin(angle * 2),
    6.2 + 1.4 * Math.sin(angle - 0.64) ** 2
  );
  camera.lookAt(0.05, 0.93, -1.9);
  bokeh.uniforms.focus.value = Math.min(
    camera.position.distanceTo(red.root.position),
    camera.position.distanceTo(blue.root.position)
  );
  composer.render();
  renderer.getContext().finish();
  return { drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
};
window.renderFrame(0);
window.arenaReady = true;
