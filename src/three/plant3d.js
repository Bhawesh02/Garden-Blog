// The 3D plant. Everything on screen is worked out from two numbers, growth and time,
// so a slow or skipped frame can never leave a part stuck halfway.
import {
  AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group,
  HemisphereLight, InstancedMesh, LatheGeometry, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial,
  Object3D, PerspectiveCamera, Scene, SphereGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { clamp, lerp, smoothstep, damp } = MathUtils;
const ease = (g, at, span = 0.13) => smoothstep(g, at, at + span);
const back = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2); // a small overshoot, like a leaf opening

function tube(points, r0, r1, rings = 40, sides = 7) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p))), geo = new TubeGeometry(curve, rings, 1, sides, false), pos = geo.attributes.position, c = new Vector3(), v = new Vector3();
  for (let i = 0; i <= rings; i++) {
    curve.getPointAt(i / rings, c);
    const r = lerp(r0, r1, i / rings);
    for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); }
  }
  return { geo, curve, grow: (t) => geo.setDrawRange(0, Math.floor(rings * clamp(t, 0, 1)) * sides * 6) };
}

// One leaflet: folded along the rib, drooping at the tip.
function leaflet(len, wide) {
  const N = 6, p = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, w = wide * Math.sin(Math.PI * Math.pow(t, 0.72)) * (1 - t * 0.25), y = 0.1 * len * Math.sin(t * 2.4) - 0.16 * len * t * t;
    p.push(t * len, y + w * 0.32, -w, t * len, y, 0, t * len, y + w * 0.32, w);
    if (i < N) { const a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(idx);
  return g;
}
function leaf() {
  const put = (g, x, y, turn) => { g.applyMatrix4(new Matrix4().makeRotationY(turn).setPosition(x, y, 0)); return g; };
  const arc = (x) => 0.16 * Math.sin(x * 2.4) - 0.12 * x * x;
  const rib = tube([[0, 0, 0], [0.35, arc(0.35), 0], [0.72, arc(0.72), 0]], 0.022, 0.012, 6, 4).geo;
  rib.deleteAttribute("uv"); rib.deleteAttribute("normal");
  const parts = [rib, put(leaflet(0.54, 0.24), 0.7, arc(0.7), 0)];
  for (const [x, l, w] of [[0.5, 0.44, 0.19], [0.26, 0.34, 0.15]]) for (const s of [-1, 1]) parts.push(put(leaflet(l, w), x, arc(x), s * 1.05));
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
function star(points, long, short, lift) {
  const p = [], n = points * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, r = i % 2 ? short : long, q = i % 2 ? long : short;
    p.push(0, 0, 0, Math.cos(b) * q, i % 2 ? lift : 0, Math.sin(b) * q, Math.cos(a) * r, i % 2 ? 0 : lift, Math.sin(a) * r);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  g.computeVertexNormals();
  return g;
}

const LEAVES = [[0.09, 0.3, 0.6, 0.1, 1], [0.1, 3.4, 0.58, 0.12, 1], [0.24, 1.5, 0.9, 0.2], [0.31, 4.1, 0.98, 0.27], [0.42, 0.1, 1.06, 0.35], [0.5, 2.7, 1.04, 0.42], [0.58, 5.2, 1, 0.5], [0.67, 1.2, 0.92, 0.58], [0.76, 3.6, 0.8, 0.67], [0.84, 0, 0.7, 0.75], [0.91, 2.2, 0.56, 0.82], [0.97, 4.6, 0.42, 0.87], [0.995, 0.7, 0.36, 0.9]];
const FRUIT = [[0.38, 0.55, 0.34, 0.6, 0.235], [0.51, 2.5, 0.42, 0.66, 0.22], [0.6, 0.95, 0.5, 0.72, 0.21], [0.7, 2.15, 0.58, 0.78, 0.19], [0.8, 0.8, 0.68, 0.84, 0.16]];

export function createPlant(canvas, { onLost } = {}) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
  const scene = new Scene(), camera = new PerspectiveCamera(26, 1, 0.1, 60), world = new Group(), plant = new Group(), o = new Object3D(), v = new Vector3(), colour = new Color();
  scene.add(world); world.add(plant);
  scene.add(new HemisphereLight(0xffffff, 0x8a6a4c, 1.7), new AmbientLight(0xffffff, 0.35));
  const sun = new DirectionalLight(0xfff3d6, 2.3);
  sun.position.set(3, 5, 4); scene.add(sun);
  const lam = (c, more) => new MeshLambertMaterial({ color: c, ...more });

  // Pot, cut open at the front so the roots show
  const CUT = 0.3, open = 2.5, wall = [[0, -1.36], [0.76, -1.36], [0.8, -1.3], [1, 0.02], [1.12, 0.02], [1.12, 0.2], [0.98, 0.2], [0.9, 0], [0.7, -1.24], [0, -1.24]].map(([x, y]) => new Vector2(x, y));
  const pot = new Mesh(new LatheGeometry(wall, 28, open / 2, Math.PI * 2 - open), lam(0xb9552f, { side: DoubleSide }));
  const earth = new Mesh(new LatheGeometry([[0, -1.24], [0.69, -1.24], [0.88, -0.02], [0.8, 0.03], [0.4, 0.07], [0, 0.05]].map(([x, y]) => new Vector2(x, y)), 28), lam(0x4b2e1d));
  { // slice the soil flat, just in front of the stem
    const p = earth.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.min(p.getZ(i), CUT));
    earth.geometry = earth.geometry.toNonIndexed(); earth.geometry.computeVertexNormals();
  }
  world.add(pot, earth);

  const seed = new Mesh(new SphereGeometry(0.11, 12, 9), new MeshPhongMaterial({ color: 0xe9b872, shininess: 30 }));
  const face = (a, y, r = 0.012) => { const R = lerp(0.69, 0.88, (y + 1.24) / 1.22) + r; return [Math.sin(a) * R, y, CUT + r]; };
  seed.position.set(...face(0, -0.36)); seed.scale.set(0.8, 1.15, 0.6); seed.rotation.z = 0.4;
  world.add(seed);
  const rootMat = lam(0xe9cfa4), roots = [[[0, -0.4], [0.03, -0.7], [-0.03, -0.95], [0.02, -1.2]], [[0, -0.44], [-0.2, -0.56], [-0.42, -0.8], [-0.5, -1.15]], [[0, -0.44], [0.22, -0.58], [0.4, -0.76], [0.55, -1.12]], [[0, -0.42], [-0.3, -0.42], [-0.62, -0.5], [-0.82, -0.42]], [[0, -0.42], [0.28, -0.44], [0.6, -0.4], [0.84, -0.5]], [[-0.02, -0.6], [-0.14, -0.8], [-0.2, -1], [-0.24, -1.2]], [[0.02, -0.66], [0.13, -0.84], [0.26, -1], [0.26, -1.2]]]
    .map((pts) => { const t = tube(pts.map(([a, y]) => face(a, y)), 0.026, 0.008, 22, 5); world.add(new Mesh(t.geo, rootMat)); return t; });

  // Shoot: from the seed at the front, up through the soil, then a leaning stem
  const shoot = tube([[...face(0, -0.36)], [0.01, -0.18, CUT + 0.03], [-0.01, 0, CUT + 0.01], [0, 0.12, 0.26]], 0.03, 0.07, 14, 7);
  const stem = tube([[0, 0.06, 0.27], [-0.05, 0.6, 0.18], [0.07, 1.3, 0.05], [-0.02, 2.05, 0.02], [-0.05, 2.75, 0], [0.09, 3.5, 0]], 0.075, 0.024, 54, 7);
  const green = lam(0x3b7d3a);
  world.add(new Mesh(shoot.geo, green)); plant.add(new Mesh(stem.geo, green));

  const many = (geo, mat, n, parent = plant) => { const m = new InstancedMesh(geo, mat, n); m.frustumCulled = false; parent.add(m); return m; };
  const leaves = many(leaf(), lam(0xffffff, { side: DoubleSide }), LEAVES.length + 2);
  const flowers = many(star(5, 0.2, 0.07, -0.05), lam(0xffe95c, { side: DoubleSide, emissive: 0x554400 }), FRUIT.length);
  const ball = new SphereGeometry(1, 18, 13);
  { const p = ball.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), k = 1 + 0.035 * Math.cos(Math.atan2(z, x) * 6) * r; p.setXYZ(i, x * k * 1.06, y * 0.88 - 0.16 * Math.exp(-r * r * 9) * Math.sign(y), z * k * 1.06); } ball.computeVertexNormals(); }
  const fruit = many(ball, new MeshPhongMaterial({ color: 0xffffff, shininess: 70, specular: 0x555555 }), FRUIT.length);
  const caps = many(star(5, 0.85, 0.2, 0.12), lam(0x2c6b34, { side: DoubleSide }), FRUIT.length);
  const stalks = many(new CylinderGeometry(0.018, 0.022, 1, 5).translate(0, 0.5, 0), green, FRUIT.length);

  // Weather for each stage
  const env = {}, add = (name, ...m) => { const g = new Group(); g.add(...m); g.visible = false; world.add(g); env[name] = { g, w: 0 }; return g; };
  const rain = many(new CylinderGeometry(0.014, 0.014, 0.24, 4), new MeshBasicMaterial({ color: 0x17617f }), 44, new Group()); add("water", rain);
  const disc = new Group(), hot = new MeshBasicMaterial({ color: 0xf26b1d });
  disc.add(new Mesh(new SphereGeometry(0.46, 20, 14), new MeshPhongMaterial({ color: 0xf26b1d, emissive: 0xc24a08 })));
  const rays = many(new BoxGeometry(0.09, 0.24, 0.09), hot, 12, disc);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; o.position.set(Math.sin(a) * 0.74, Math.cos(a) * 0.74, 0); o.rotation.set(0, 0, -a); o.scale.setScalar(1); o.updateMatrix(); rays.setMatrixAt(i, o.matrix); }
  disc.position.set(1.15, 3.05, -0.9); add("sun", disc);
  const frame = lam(0x31572c), bars = [[0, 0.95, 1.3, 0.09], [0, -0.95, 1.3, 0.09], [0, 0, 1.3, 0.06], [-0.61, 0, 0.09, 1.9], [0.61, 0, 0.09, 1.9], [0, 0, 0.06, 1.9]].map(([x, y, w, h]) => { const m = new Mesh(new BoxGeometry(w, h, 0.09), frame); m.position.set(x, y, 0); return m; });
  const win = new Group(); win.add(...bars); win.position.set(-1.05, 2.55, -1.3); win.rotation.y = 0.5;
  const beam = new BufferGeometry(); // a slab of light from the window down to the pot
  beam.setAttribute("position", new BufferAttribute(new Float32Array([-1.55, 1.65, -1, -0.5, 3.5, -1.5, 1.5, 1.3, 0.5, -1.55, 1.65, -1, 1.5, 1.3, 0.5, 0.9, 0.1, 0.9]), 3));
  add("light", win, new Mesh(beam, new MeshBasicMaterial({ color: 0xfff6b8, transparent: true, opacity: 0.6, side: DoubleSide, depthWrite: false })));
  const grains = many(new SphereGeometry(0.05, 7, 5), lam(0xfff4e0), 26, new Group()); add("fertiliser", grains);
  const bug = new Group(), shell = new Mesh(new SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new MeshPhongMaterial({ color: 0xd8281c, shininess: 80 })), dark = lam(0x1b1a12), nose = new Mesh(new SphereGeometry(0.045, 8, 6), dark), line = new Mesh(new BoxGeometry(0.2, 0.012, 0.012), dark);
  shell.scale.set(1.2, 0.9, 1); nose.position.set(0.12, 0.02, 0); line.position.y = 0.088; bug.add(shell, nose, line);
  for (const [x, z] of [[-0.03, 0.055], [-0.03, -0.055], [0.05, 0.05], [0.05, -0.05]]) { const d = new Mesh(new SphereGeometry(0.018, 6, 4), dark); d.position.set(x, 0.068, z); bug.add(d); }
  add("care", bug);

  const rand = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  const LEAF = new Color(0x3f9447), YOUNG = new Color(0x7fbf55), OLD = new Color(0xe8cf4a), UNRIPE = new Color(0x7fb24a), TURNING = new Color(0xf09a33), RIPE = new Color(0xd0231a);
  let W = 1, H = 1, grown = -1, facing = 0;

  // Leaf attachment on the stem, leaning out by its own angle
  const place = (i, t, g, out) => {
    const [at, turn, size, birth, old] = LEAVES[i], s = back(ease(g, birth)) * size * 1.12, fall = old ? ease(g, 0.74, 0.1) : 0;
    stem.curve.getPointAt(at, v);
    out.position.copy(v); out.position.y -= fall * (v.y - 0.1); out.position.x += Math.cos(turn) * fall * 0.35;
    out.rotation.order = "YZX";
    out.rotation.set(Math.sin(t * 1.1 + i * 1.7) * 0.05 + fall * 1.2, turn, lerp(0.95, 0.28, ease(g, birth, 0.25)) + Math.sin(t * 1.4 + i) * 0.035 - fall * 0.5);
    out.scale.setScalar(Math.max(0.0001, s * (1 - ease(fall, 0.75, 0.25))));
    out.updateMatrix();
    return out;
  };

  function draw(g, stage, t, dt) {
    const snap = grown < 0; grown = g;
    for (const [name, e] of Object.entries(env)) {
      e.w = snap ? +(name === stage) : damp(e.w, name === stage ? 1 : 0, 7, dt);
      e.g.visible = e.w > 0.01;
    }
    roots.forEach((r, i) => r.grow((g - 0.01 - i * 0.012) * 2.3));
    shoot.grow((g - 0.02) * 14); stem.grow((g - 0.07) * 1.5);
    seed.scale.setScalar(Math.max(0.0001, 1 - ease(g, 0.16, 0.12))).multiply(v.set(0.8, 1.15, 0.6));
    for (let i = 0; i < LEAVES.length; i++) {
      leaves.setMatrixAt(i, place(i, t, g, o).matrix);
      colour.copy(YOUNG).lerp(LEAF, ease(g, LEAVES[i][3] + 0.05, 0.2));
      if (LEAVES[i][4]) colour.lerp(OLD, ease(g, 0.6, 0.12));
      leaves.setColorAt(i, colour);
    }
    // Two folded leaves ride on the growing tip
    const up = clamp((g - 0.07) * 1.5, 0, 1);
    stem.curve.getPointAt(up, v);
    for (let k = 0; k < 2; k++) {
      o.position.copy(v); o.position.y -= 0.03; o.rotation.order = "YZX"; o.rotation.set(0, 0.4 + k * Math.PI, 1.1 + Math.sin(t * 1.4) * 0.04); o.scale.setScalar(Math.max(0.0001, ease(up, 0, 0.05) * lerp(0.42, 0.3, up))); o.updateMatrix();
      leaves.setMatrixAt(LEAVES.length + k, o.matrix); leaves.setColorAt(LEAVES.length + k, YOUNG);
    }
    leaves.instanceMatrix.needsUpdate = leaves.instanceColor.needsUpdate = true;
    for (let i = 0; i < FRUIT.length; i++) {
      const [at, turn, bloom, set, size] = FRUIT[i], swing = Math.sin(t * 1.3 + i * 2) * 0.04, stalk = ease(g, bloom - 0.05), swell = back(ease(g, set, 0.16)) * size, open = back(ease(g, bloom, 0.08)) * (1 - ease(g, set, 0.08));
      stem.curve.getPointAt(at, v);
      const dx = Math.cos(turn), dz = Math.sin(turn), reach = 0.42;
      o.position.copy(v); o.rotation.order = "YXZ"; o.rotation.set(0, -turn, -1.15 + swing); o.scale.set(Math.max(0.0001, stalk), Math.max(0.0001, stalk * reach * 1.08), Math.max(0.0001, stalk)); o.updateMatrix(); stalks.setMatrixAt(i, o.matrix);
      const x = v.x + dx * reach, y = v.y + 0.18 + swing * 0.3, z = v.z + dz * reach;
      o.position.set(x, y, z); o.rotation.set(1.15, Math.atan2(dx, dz), swing); o.scale.setScalar(Math.max(0.0001, open)); o.updateMatrix(); flowers.setMatrixAt(i, o.matrix);
      o.position.set(x, y - swell * 0.86, z); o.rotation.set(swing, i, swing); o.scale.setScalar(Math.max(0.0001, swell)); o.updateMatrix(); fruit.setMatrixAt(i, o.matrix);
      o.position.y = y - swell * 0.12; o.updateMatrix(); caps.setMatrixAt(i, o.matrix);
      colour.copy(UNRIPE).lerp(TURNING, ease(g, 0.8 + i * 0.012, 0.08)).lerp(RIPE, ease(g, 0.88 + i * 0.012, 0.07));
      fruit.setColorAt(i, colour);
    }
    for (const m of [stalks, flowers, fruit, caps]) m.instanceMatrix.needsUpdate = true;
    fruit.instanceColor.needsUpdate = true;

    if (env.water.g.visible) {
      for (let i = 0; i < 44; i++) { const y = 4.2 - ((t * 3.4 + rand(i, 1) * 4.4) % 4.4); o.position.set((rand(i, 2) - 0.5) * 3.4, y, (rand(i, 3) - 0.5) * 2.4); o.rotation.set(0, 0, 0.08); o.scale.setScalar(env.water.w * smoothstep(y, -0.1, 0.4)); o.updateMatrix(); rain.setMatrixAt(i, o.matrix); }
      rain.instanceMatrix.needsUpdate = true;
    }
    if (env.sun.g.visible) { disc.scale.setScalar(env.sun.w); rays.rotation.z = t * 0.16; }
    if (env.light.g.visible) { win.scale.setScalar(env.light.w); env.light.g.children[1].material.opacity = env.light.w * 0.55; }
    if (env.fertiliser.g.visible) {
      const w = env.fertiliser.w;
      for (let i = 0; i < 26; i++) { const a = rand(i, 4) * 6.283, r = 0.3 + rand(i, 5) * 0.5, k = clamp(w * 1.7 - rand(i, 6) * 0.65, 0, 1); o.position.set(Math.cos(a) * r, 0.09 + (1 - k * k) * 1.6, Math.min(0.24, Math.sin(a) * r)); o.rotation.set(0, 0, 0); o.scale.setScalar(Math.max(0.0001, Math.min(1, k * 4))); o.updateMatrix(); grains.setMatrixAt(i, o.matrix); }
      grains.instanceMatrix.needsUpdate = true;
    }
    if (env.care.g.visible) { // walks along a leaf and back
      const host = place(4, t, g, o), k = 0.42 + 0.3 * Math.sin(t * 0.45), going = Math.cos(t * 0.45) > 0;
      v.set(k, 0.16 * Math.sin(k * 2.4) - 0.12 * k * k + 0.03, 0).applyMatrix4(host.matrix).applyMatrix4(plant.matrix);
      bug.position.copy(v); bug.rotation.set(0, LEAVES[4][1] + (going ? 0 : Math.PI) + plant.rotation.y, 0); bug.scale.setScalar(env.care.w);
    }

    facing = lerp(-0.35, 0.75, g);
    plant.rotation.set(0, facing, Math.sin(t * 0.8) * 0.012); plant.updateMatrix();
    pot.rotation.y = 0; world.rotation.y = lerp(0.32, -0.3, g);
    // Start close on the seed, step back as the plant needs room
    const back0 = ease(g, 0.03, 0.55), tall = lerp(2.15, 5.55, back0), wide = lerp(2.7, 3.5, back0), mid = lerp(-0.5, 1.22, back0);
    const dist = Math.max(tall, wide / camera.aspect) / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.position.set(0, mid + dist * 0.27, dist * 0.965); camera.lookAt(0, mid, 0);
    renderer.render(scene, camera);
  }

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onLost?.(); });
  return {
    draw,
    size(w, h, dpr) { W = w; H = h; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose() { scene.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); }); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
