// The HQ: "Wright meets Stark". A warm luxury headquarters (walnut, stacked stone, brick, brass, art glass,
// low horizontal lines, a double-height window wall) with Stark tech woven in (the Reactor, holo panels, blue light).
// Real CC0 assets from Poly Haven live in assets/hq/: PBR textures, glTF furniture, an HDRI for light and the view.
// This file only builds the room and its things. People, dogs and their animation live in bunker.html.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

export function buildHQ(C) {
  const DY = (C.DESK_Y ?? 1.01) - 1.01;   // office desks sit lower than this file was laid out for; desk-top things follow
  const { scene, renderer, mat, box, cyl, lamp, M, OFFICES, CREW, OW, OD, W, D, BR, K, L, Q, deferred, bookshelf, art, sun, roomLabel, H, monitors, HOB_AT, camera } = C;
  // shared hobby spots, placed to fit this layout: the zen garden in the quiet west corner by the brick wall,
  // the smoke-break patio in the open front corner of the east wing
  // the den: the dogs' own corner by the brick and stone walls; the games room fills the open east floor and the corner by the bar
  // office layout around the pod ring: boardroom in the back left glass corner with zen beside it (the quiet side),
  // reception, lifts and the dogs' den front left, kitchen, lounge pit and bar on the east side by the terrace
  if (HOB_AT) { HOB_AT.zen = [-9.6, -13.3]; HOB_AT.zenRot = Math.PI; HOB_AT.patio = [17.5, 19.2]; HOB_AT.den = [-21.5, 13.6]; HOB_AT.door = [10.45, 12.75]; }
  const A = 'assets/hq/';
  const HI = Q !== 'low';
  const updates = [];

  // ---------- light: dusk HDRI for reflections and the view, a low warm sun through the window wall ----------
  // the HDRI is only for reflections: fetch it after the first frame so the office shows first
  let started = false; const afterFirst = [];
  afterFirst.push(() => new RGBELoader().load(A + 'qwantani_dusk_2_1k.hdr', (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
  }));
  const view = new THREE.TextureLoader().load(A + 'view_dusk.webp');
  view.mapping = THREE.EquirectangularReflectionMapping; view.colorSpace = THREE.SRGBColorSpace;
  scene.background = view;
  scene.environmentIntensity = 0.5;
  scene.backgroundRotation = new THREE.Euler(0, -1.1, 0);
  scene.environmentRotation = new THREE.Euler(0, -1.1, 0);
  scene.fog = null;
  if (sun) { sun.shadow.mapSize.set(HI ? 2048 : 1024, HI ? 2048 : 1024); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0002; Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 26, bottom: -26, near: 1, far: 120 }); sun.shadow.camera.updateProjectionMatrix(); }

  // ---------- real materials ----------
  const texL = new THREE.TextureLoader();
  const aniso = renderer.capabilities.getMaxAnisotropy();   // full anisotropic filtering: brick and stone stay crisp (no shimmer) at grazing angles
  const texCache = {};
  function tex(name, s, srgb) {
    const k = name + s;
    if (!texCache[k]) { const t = texL.load(`${A}tex/${name}_${s}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; texCache[k] = t; }
    return texCache[k];
  }
  // skin(material, texture name, repeat x, repeat y): the same photo-scanned surface, tiled to the piece's real size
  function skin(m, name, rx = 1, ry = rx, o = {}) {
    const rep = (t) => { const c = t.clone(); c.repeat.set(rx, ry); return c; };
    m.map = rep(tex(name, 'diff', true)); m.normalMap = rep(tex(name, 'nor')); m.roughnessMap = rep(tex(name, 'rough'));
    m.color = new THREE.Color(o.tint || '#ffffff'); m.roughness = o.rough ?? 1; m.metalness = o.metal ?? 0;
    m.normalScale = new THREE.Vector2(o.ns ?? 1, o.ns ?? 1); m.emissive?.set('#000000'); m.envMapIntensity = o.env ?? 1;
    if (o.sat !== undefined) { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), diffuseColor.rgb, ${o.sat.toFixed(2)});`); }; m.customProgramCacheKey = () => 'sat' + o.sat; }
    m.needsUpdate = true; return m;
  }
  const S = (name, rx, ry, o) => skin(new THREE.MeshStandardMaterial(), name, rx, ry, o);
  // Palette: dark oiled walnut, warm limestone, board-formed concrete, aged brass, bronze. Tints keep the photo
  // textures in that range so nothing reads salmon or orange under the warm dusk light.
  skin(mat.floor, 'dark_wooden_planks', 30, 20, { tint: '#ecd0aa', sat: 0.7, rough: 0.85, env: 0.5 });
  skin(mat.atrium, 'large_floor_tiles_02', 7, 7, { tint: '#e2dbd0', rough: 0.8, sat: 0.5 });
  skin(mat.carpet, 'velour_velvet', 4, 4, { tint: '#6f675f', sat: 0.15 });
  skin(mat.panel, 'black_walnut_veneer_01', 3, 1.6, { tint: '#6a5546', sat: 0.7, rough: 0.85, env: 0.3 });
  skin(mat.wood, 'black_walnut_veneer_01', 1.6, 1, { tint: '#6d5848', sat: 0.7, rough: 0.75, env: 0.35 });
  skin(mat.woodLight, 'black_walnut_veneer_01', 1, 1, { tint: '#c9b29a', sat: 0.8 });
  skin(mat.counter, 'black_walnut_veneer_01', 2, 1, { tint: '#62503f', rough: 0.75, sat: 0.7, env: 0.35 });
  skin(mat.leather, 'brown_leather', 1, 1, { rough: 0.9 });
  skin(mat.fabric, 'velour_velvet', 2, 2, { tint: '#b7a48f', sat: 0.4 });
  skin(mat.fabric2, 'velour_velvet', 2, 2, { tint: '#7d5e4c', sat: 0.6 });
  skin(mat.marble, 'marble_01', 1, 1, { rough: 0.35, tint: '#f2eee8' });
  Object.assign(mat.trim, { color: new THREE.Color('#a8844f'), roughness: 0.38, metalness: 1 }); // aged brass
  Object.assign(mat.steel, { color: new THREE.Color('#c9c4bb'), roughness: 0.28, metalness: 1 });
  Object.assign(mat.pot, { color: new THREE.Color('#cfc5b6'), roughness: 0.6, metalness: 0 });
  Object.assign(mat.glass, { color: new THREE.Color('#e8f1ff'), opacity: 0.12, roughness: 0.02, transmission: 0, depthWrite: false });
  // board-formed concrete for the lily-pad columns and the plaster ceiling: soft, slightly mottled, never flat white
  const concrete = (rx, ry) => S('smooth_concrete_floor', rx, ry, { tint: '#c9c2b7', rough: 0.95, sat: 0.35, ns: 0.6, env: 0.35 });
  const brass = mat.trim, darkBronze = M('#2f251d', 0.4, 1), plaster = concrete(0.3, 0.3), colConcrete = concrete(1, 4.5), padConcrete = concrete(0.6, 0.6);
  const glassWall = new THREE.MeshPhysicalMaterial({ color: '#dfe9f2', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 1.4, side: THREE.DoubleSide });
  // repeats are in tiles; one veneer tile reads about a metre wide, so callers pass size in metres / ~1.1
  const walnut = (rx, ry) => S('black_walnut_veneer_01', rx, ry, { tint: '#5e4a3b', sat: 0.7, rough: 0.82, env: 0.28, ns: 1.2 });
  const stone = (rx, ry) => S('stacked_stone_wall', rx, ry, { tint: '#d9d0c3', ns: 0.55, sat: 0.35, env: 0.3 });

  // ---------- the envelope ----------
  const T2 = 4.4, TALL = 6.8, XW = 13.5;   // ceiling heights: main, the double-height east wing; where the wing starts
  // back wall: stacked ledgestone (Fallingwater), rising to double height over the east wing
  // back: floor-to-ceiling glass over the city (the penthouse view), slim bronze mullions, a stone sill; the
  // double-height east wing's glass rises to its taller ceiling
  { const bp = (x0, x1, y1) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1), glassWall); g.position.set((x0 + x1) / 2, y1 / 2, -D / 2); scene.add(g); };
    bp(-W / 2, XW, T2); bp(XW, W / 2, TALL);
    for (let x = -W / 2; x <= W / 2 + 0.01; x += 2.4) box(0.1, x > XW ? TALL : T2, 0.1, darkBronze, x, (x > XW ? TALL : T2) / 2, -D / 2);
    for (const y of [0.04, 3.2]) box(W, 0.1, 0.14, darkBronze, 0, y, -D / 2, scene, false);
    box(W, 0.18, 0.5, stone(W / 2, 0.2), 0, 0.09, -D / 2 + 0.1); box(W / 2 - XW, 0.12, 0.16, darkBronze, (XW + W / 2) / 2, TALL, -D / 2, scene, false); }
  // west wall: warm brick (Johnson Wax), walnut band on top
  box(0.3, T2, D, S('red_brick', D / 2.4, T2 / 2.4, { tint: '#f2dccb', ns: 0.5, env: 0.25 }), -W / 2, T2 / 2, 0);
  // the walnut band sits proud of the brick on every face (no coplanar faces, so no z-fighting shimmer on top of the wall)
  box(0.36, 0.31, D - 0.04, walnut(8, 0.2), -W / 2 + 0.05, T2 - 0.145, 0, scene, false);
  // east: the double-height glass wall with slim bronze mullions and a stone sill, a cantilevered terrace beyond
  // a glass door between two mullions opens onto the terrace (Volt's smoke patio is out there)
  const DZ0 = 10.45, DZ1 = 12.75, DH = 2.6;
  const pane = (z0, z1, y0, y1) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0), glassWall); g.position.set(W / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.rotation.y = -Math.PI / 2; scene.add(g); };
  pane(-D / 2, DZ0, 0, TALL); pane(DZ1, D / 2, 0, TALL); pane(DZ0, DZ1, DH, TALL);
  box(0.12, 0.08, DZ1 - DZ0, darkBronze, W / 2, DH, (DZ0 + DZ1) / 2, scene, false);
  { // the door leaf swings on its hinge: open while someone's near the doorway, drifting nearly shut when nobody is
      const hinge = new THREE.Group(); hinge.position.set(W / 2 + 0.03, 0, DZ1 - 0.04); hinge.userData.live = true; scene.add(hinge);
      const dg = new THREE.Mesh(new THREE.PlaneGeometry(1.05, DH - 0.06), glassWall); dg.position.set(0.53, DH / 2, 0); hinge.add(dg); box(1.05, 0.04, 0.05, darkBronze, 0.53, DH - 0.05, 0, hinge, false); box(0.04, 0.5, 0.05, brass, 0.92, 1.05, 0.02, hinge, false);
      if (HOB_AT) HOB_AT.terraceDoor = { hinge, at: [W / 2, (DZ0 + DZ1) / 2], open: 0, ang: 0 }; }
  roomLabel('Terrace', W / 2 + 3.4, 9.0);
  for (let z = -D / 2; z <= D / 2 + 0.01; z += 2.4) box(0.1, TALL, 0.1, darkBronze, W / 2, TALL / 2, z);
  for (const y of [0.04, 3.2, TALL]) box(0.14, 0.1, D, darkBronze, W / 2, y, 0, scene, false);
  box(0.6, 0.18, D, stone(D / 2, 0.2), W / 2 - 0.1, 0.09, 0);
  box(7, 0.32, D + 4, S('large_floor_tiles_02', 3, 8, { tint: '#d8cfc2' }), W / 2 + 3.6, -0.16, 0);
  box(7.2, 0.5, D + 4.2, stone(4, 0.3), W / 2 + 3.6, -0.55, 0, scene, false);
  { const rail = new THREE.Mesh(new THREE.PlaneGeometry(D + 4, 1.05), glassWall); rail.position.set(W / 2 + 7.05, 0.52, 0); rail.rotation.y = Math.PI / 2; scene.add(rail); box(0.08, 0.06, D + 4, brass, W / 2 + 7.05, 1.06, 0, scene, false); }
  // front: a long low stone planter wall, so the view in stays open
  // front: the glass wall folds right back (its panels stacked at both ends), so the office opens straight onto a
  // wraparound terrace that joins the east one: deck, glass balustrade over the city, the smoke-break lounge in its corner
  { const FT = 6;   // terrace depth
    const tiles = S('large_floor_tiles_02', 8, 2, { tint: '#d8cfc2' });
    box(W, 0.32, FT, tiles, 0, -0.16, D / 2 + FT / 2); box(7, 0.32, FT - 2, S('large_floor_tiles_02', 3, 2, { tint: '#d8cfc2' }), W / 2 + 3.6, -0.16, D / 2 + 2 + (FT - 2) / 2);
    box(W + 7.2, 0.5, FT + 0.2, stone(8, 0.3), 3.6, -0.55, D / 2 + FT / 2, scene, false);
    box(W, 0.06, 0.3, darkBronze, 0, 0.0, D / 2, scene, false);                        // the threshold track
    box(W, 0.3, 0.3, darkBronze, 0, T2 - 0.15, D / 2, scene, false);                  // the header the panels hang from
    for (const sd of [1]) for (let k = 0; k < 4; k++) { const g = new THREE.Mesh(new THREE.PlaneGeometry(1.2, T2 - 0.3), glassWall); g.position.set(sd * (W / 2 - 0.8 - k * 0.12), (T2 - 0.3) / 2, D / 2 - 0.1 - k * 0.07); g.userData.cutaway = true; scene.add(g); }
    const railM = brass, edge = D / 2 + FT - 0.05;
    const rail = (len, x, z, ry) => { const r = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.05), glassWall); r.position.set(x, 0.52, z); r.rotation.y = ry; scene.add(r); box(ry ? 0.08 : len, 0.06, ry ? len : 0.08, railM, x, 1.06, z, scene, false); };
    rail(W + 7.1, 3.55, edge, 0); rail(FT, -W / 2 + 0.05, D / 2 + FT / 2, Math.PI / 2); rail(FT - 2, W / 2 + 7.05, D / 2 + 2 + (FT - 2) / 2, Math.PI / 2);
    // the den's corner stays glazed (keeps the dogs in) with a dog flap at floor level; their own patch of grass is right outside
    { const FXc = -18.45, FX0 = FXc - 0.5, FX1 = FXc + 0.5, GE = -17.3, gz = D / 2 - 0.05, GH = T2 - 0.3;
      const pn = (x0, x1, y0, y1, nc) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), glassWall); g.position.set((x0 + x1) / 2, (y0 + y1) / 2, gz); if (nc) g.userData.noCollide = g.userData.live = true; scene.add(g); };
      pn(-W / 2 + 0.15, FX0, 0, GH); pn(FX1, GE, 0, GH); pn(FX0, FX1, 0.66, GH, true);
      for (const m of [box(0.13, 0.66, 0.08, darkBronze, FX0 + 0.06, 0.33, gz), box(0.13, 0.66, 0.08, darkBronze, FX1 - 0.06, 0.33, gz), box(1.0, 0.05, 0.08, darkBronze, FXc, 0.66, gz, scene, false)]) { m.userData.noCollide = true; m.userData.live = true; } box(0.08, GH, 0.08, darkBronze, GE, GH / 2, gz);
      const hinge = new THREE.Group(); hinge.position.set(FXc, 0.63, gz); hinge.userData.live = true; hinge.userData.noCollide = true; scene.add(hinge);
      const flap = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.58), new THREE.MeshStandardMaterial({ color: '#3a3f44', roughness: 0.3, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); flap.position.y = -0.29; hinge.add(flap);
      if (HOB_AT) HOB_AT.dogFlap = { hinge, at: [FXc, gz] };
      // the grass: a raised turf bed with a timber edge, a water bowl, a hydrant and a little tree for shade
      const gx0 = -W / 2 + 0.5, gx1 = -18.0, gz0 = D / 2 + 0.7, gz1 = D / 2 + 4.6, gcx = (gx0 + gx1) / 2, gcz = (gz0 + gz1) / 2;
      const turf = canvas(256, 256, (c, w, h) => { c.fillStyle = '#4f7a34'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.fillStyle = ['#5e8c3c', '#44692c', '#6b9a45', '#3d5f27'][i % 4]; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 3 + Math.random() * 3); } });
      turf.wrapS = turf.wrapT = THREE.RepeatWrapping; turf.repeat.set(3, 2.4);
      const tm = new THREE.Mesh(new THREE.BoxGeometry(gx1 - gx0, 0.07, gz1 - gz0), new THREE.MeshStandardMaterial({ map: turf, roughness: 1, envMapIntensity: 0.1 })); tm.position.set(gcx, 0.035, gcz); tm.receiveShadow = true; scene.add(tm);
      const ed = walnut(2, 0.5);
      box(gx1 - gx0 + 0.16, 0.12, 0.08, ed, gcx, 0.06, gz0 - 0.04, scene, false); box(gx1 - gx0 + 0.16, 0.12, 0.08, ed, gcx, 0.06, gz1 + 0.04, scene, false);
      box(0.08, 0.12, gz1 - gz0, ed, gx0 - 0.04, 0.06, gcz, scene, false); box(0.08, 0.12, gz1 - gz0, ed, gx1 + 0.04, 0.06, gcz, scene, false);
      cyl(0.17, 0.07, M('#c9ccd2', 0.25, 0.9), gx1 - 0.5, 0.105, gz0 + 0.45, scene, 24); const wtr = cyl(0.14, 0.01, M('#5d8fae', 0.05, 0.2), gx1 - 0.5, 0.14, gz0 + 0.45, scene, 24); wtr.castShadow = false;
      const red = M('#b8322a', 0.45, 0.2); cyl(0.1, 0.5, red, gx1 - 0.6, 0.32, gz1 - 0.6, scene, 16); cyl(0.12, 0.06, red, gx1 - 0.6, 0.6, gz1 - 0.6, scene, 16); cyl(0.07, 0.08, red, gx1 - 0.6, 0.67, gz1 - 0.6, scene, 16);
      for (const sd of [-1, 1]) cyl(0.04, 0.12, red, gx1 - 0.6 + sd * 0.12, 0.4, gz1 - 0.6, scene, 10).rotation.z = Math.PI / 2;
      cyl(0.4, 0.5, stone(1, 0.3), gx0 + 0.55, 0.25, gz1 - 0.55, scene, 28, 0.34);
      if (HOB_AT) HOB_AT.dogGrass = [gx0 + 0.4, gx1 - 1.0, gz0 + 0.4, gz1 - 0.4]; }
    roomLabel('Terrace', 6, D / 2 + 3.6); }

  // ceilings: one-sided, facing down, so the overview from above still sees in; from inside they close the room
  function ceiling(shape, y, m) { const c = new THREE.Mesh(new THREE.ShapeGeometry(shape, 48), m); c.rotation.x = Math.PI / 2; c.position.y = y; scene.add(c); return c; }
  { const sh = new THREE.Shape([new THREE.Vector2(-W / 2, -D / 2), new THREE.Vector2(XW, -D / 2), new THREE.Vector2(XW, D / 2), new THREE.Vector2(-W / 2, D / 2)]);
    const hole = new THREE.Path(); hole.absarc(0, 0, 8, 0, Math.PI * 2, true); sh.holes.push(hole); ceiling(sh, T2, plaster); }
  { const wm = walnut(0.9, 0.9); ceiling(new THREE.Shape([new THREE.Vector2(XW, -D / 2), new THREE.Vector2(W / 2, -D / 2), new THREE.Vector2(W / 2, D / 2), new THREE.Vector2(XW, D / 2)]), TALL, wm); }
  { const dl = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1dc').multiplyScalar(1.3) }); const dg = new THREE.CircleGeometry(0.09, 20);
    for (let x = -21; x < XW; x += 3) for (let z = -14; z <= 14; z += 3) { if (Math.hypot(x, z) < 9) continue; if (OFFICES.some((o) => Math.abs(x - o.x) < o.w / 2 + 0.2 && Math.abs(z - o.z) < OD / 2 + 0.2)) continue; const d = new THREE.Mesh(dg, dl); d.rotation.x = Math.PI / 2; d.position.set(x, T2 - 0.01, z); scene.add(d); } }
  // walnut beams under the main ceiling: Wright's long horizontal lines
  for (let z = -12; z <= 12; z += 4) if (Math.abs(z) > 8.5) { const b = new THREE.Mesh(new THREE.PlaneGeometry(XW + W / 2, 0.45), walnut(10, 0.2)); b.rotation.x = Math.PI / 2; b.position.set((XW - W / 2) / 2, T2 - 0.02, z); scene.add(b); }
  for (const z of [-11, -3, 5, 13]) { const u = new THREE.SpotLight('#ffd2a0', HI ? 22 : 12, 9, 1.1, 0.9, 1.4); u.visible = false; u.position.set(XW + 0.5, 3.6, z); u.target.position.set(W / 2 - 3, TALL, z); scene.add(u, u.target); }
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(D, TALL - T2), stone(D / 2.2, 1)); f.position.set(XW, (T2 + TALL) / 2, 0); f.rotation.y = Math.PI / 2; scene.add(f); }
  // the atrium: a drum of walnut rising to a round skylight, a blue light line at its rim
  { const drum = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 3.1, 96, 1, true), S('black_walnut_veneer_01', 30, 2.2, { tint: '#4a392c', sat: 0.7, rough: 0.85, env: 0.2, ns: 1.4 })); drum.material.side = THREE.BackSide; drum.position.set(0, T2 + 1.55, 0); drum.userData.cutaway = true; scene.add(drum);
    const sky = new THREE.Mesh(new THREE.CircleGeometry(8, 96), new THREE.MeshBasicMaterial({ color: '#9fb2cf' })); sky.rotation.x = Math.PI / 2; sky.position.y = T2 + 3.1; sky.userData.cutaway = true; scene.add(sky);
    for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.22), walnut(14, 0.2)); b.rotation.x = Math.PI / 2; b.rotation.order = 'YXZ'; b.rotation.y = i / 12 * Math.PI; b.position.y = T2 + 3.05; b.userData.cutaway = true; scene.add(b); }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(7.95, 0.025, 6, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fd6ff').multiplyScalar(1.5) })); rim.rotation.x = Math.PI / 2; rim.position.y = T2 + 0.02; rim.userData.cutaway = true; scene.add(rim); }
  // Johnson Wax "lily pad" columns around the atrium
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2, x = Math.cos(a) * 8.4, z = Math.sin(a) * 8.4;
    cyl(0.11, T2 - 0.1, colConcrete, x, (T2 - 0.1) / 2, z, scene, 32, 0.24); for (const c of [cyl(0.95, 0.1, padConcrete, x, T2 - 0.08, z, scene, 48, 0.9), cyl(0.3, 0.35, colConcrete, x, T2 - 0.3, z, scene, 32, 0.12)]) if (c) c.userData.cutaway = true;
    box(0.4, 0.02, 0.4, brass, x, 0.01, z, scene, false);
    const up = new THREE.SpotLight('#ffcf9a', HI ? 10 : 6, 7, 0.9, 0.8, 1.6); up.visible = false; up.position.set(x, 0.3, z); up.target.position.set(x, T2, z); scene.add(up, up.target); }
  // brass ring inlaid where the stone atrium meets the walnut floor
  { const r = new THREE.Mesh(new THREE.RingGeometry(7.45, 7.55, 128), brass); r.rotation.x = -Math.PI / 2; r.position.y = 0.025; scene.add(r); }

  // ---------- the Reactor court: a reflecting pool, thin holo rings ----------
  { const water = new THREE.MeshPhysicalMaterial({ color: '#1a2c36', roughness: 0.03, metalness: 0.85, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 });
    const pool = new THREE.Mesh(new THREE.RingGeometry(3.3, 6.3, 96), water); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.035, -0.3); pool.receiveShadow = true; scene.add(pool);
    const rimS = S('large_floor_tiles_02', 6, 0.3, { tint: '#e6dccd' });
    for (const r of [3.3, 6.3]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.13, 8, 128), rimS); t.rotation.x = -Math.PI / 2; t.scale.z = 0.5; t.position.set(0, 0.07, -0.3); t.receiveShadow = true; scene.add(t); }
    const line = new THREE.MeshBasicMaterial({ color: new THREE.Color('#8fe0ff').multiplyScalar(1.1), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const r of [4.3, 5.3]) { const l = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 4, 160), line); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.05, -0.3); scene.add(l); }
    lamp(0, -0.3, '#ffcf9a', 3, 12, 3.6); }

  // ---------- canvas pictures: screens, signs, boards ----------
  function canvas(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
  function picture(t, w, h, x, y, z, ry, kind = 'paper', frame = mat.black) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
    if (frame) box(w + 0.06, h + 0.06, 0.03, frame, 0, 0, -0.005, g, false);
    const m = kind === 'screen' ? new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.1, roughness: 0.25 })
      : kind === 'glow' ? new THREE.MeshBasicMaterial({ map: t, transparent: true, color: new THREE.Color(3, 3, 3), blending: THREE.AdditiveBlending, depthWrite: false })
      : kind === 'holo' ? new THREE.MeshBasicMaterial({ map: t, transparent: true, color: new THREE.Color(1.15, 1.15, 1.15), opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.z = 0.012; g.add(p); return g;
  }
  let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const ticker = (up) => canvas(512, 320, (g, w, h) => { g.fillStyle = '#05100b'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(127,209,163,.15)'; for (let y = 20; y < h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    let p = 190; for (let i = 0; i < 26; i++) { const o = p, c = p + (rnd() - (up ? 0.6 : 0.45)) * 40; const hi = Math.min(o, c) - rnd() * 14, lo = Math.max(o, c) + rnd() * 14; g.fillStyle = g.strokeStyle = c < o ? '#5fe39a' : '#ef6f6f'; g.beginPath(); g.moveTo(14 + i * 19, hi); g.lineTo(14 + i * 19, lo); g.stroke(); g.fillRect(9 + i * 19, Math.min(o, c), 10, Math.max(3, Math.abs(c - o))); p = c; }
    g.fillStyle = '#7fd1a3'; g.font = 'bold 28px Helvetica'; g.fillText(up ? 'CASH FLOW  +4.2%' : 'RUNWAY  91d', 14, 36); });
  const diploma = (line) => canvas(320, 240, (g, w, h) => { g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6a3a'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#3a2a1a'; g.textAlign = 'center'; g.font = 'italic 22px Georgia'; g.fillText('Certificate', w / 2, 70); g.font = '15px Georgia'; g.fillText(line, w / 2, 110); for (let i = 0; i < 3; i++) g.fillRect(70, 140 + i * 16, w - 140, 2); g.fillStyle = '#b8925a'; g.beginPath(); g.arc(w - 70, h - 60, 18, 0, 7); g.fill(); });
  const neon = (txt, col) => canvas(1024, 256, (g, w, h) => { g.font = 'italic 700 150px "Brush Script MT", "Snell Roundhand", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; for (const b of [40, 20, 8]) { g.shadowBlur = b; g.strokeStyle = col; g.lineWidth = 10; g.strokeText(txt, w / 2, h / 2); } g.shadowBlur = 0; g.fillStyle = '#fff4fb'; g.fillText(txt, w / 2, h / 2); });
  const moodboard = () => canvas(512, 360, (g, w, h) => { g.fillStyle = '#b48a5f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(80,50,20,${rnd() * 0.25})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    const cols = ['#ff9bd2', '#ffd166', '#7fd6ff', '#f2efe9', '#2b2b30', '#ef8a80', '#a6e3a1']; for (let i = 0; i < 11; i++) { g.save(); g.translate(40 + rnd() * (w - 80), 40 + rnd() * (h - 80)); g.rotate((rnd() - 0.5) * 0.3); g.fillStyle = '#fff'; g.fillRect(-52, -40, 104, 80); g.fillStyle = cols[i % cols.length]; g.fillRect(-46, -34, 92, 56); g.fillStyle = '#d33'; g.beginPath(); g.arc(0, -36, 4, 0, 7); g.fill(); g.restore(); } });
  const blueprint = () => canvas(640, 440, (g, w, h) => { g.fillStyle = '#1b3f73'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < w; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = '#eaf2ff'; g.lineWidth = 4; g.strokeRect(80, 80, 480, 280); g.lineWidth = 2; g.beginPath(); g.moveTo(300, 80); g.lineTo(300, 240); g.moveTo(80, 240); g.lineTo(420, 240); g.moveTo(420, 240); g.lineTo(420, 360); g.stroke(); g.beginPath(); g.arc(300, 240, 40, Math.PI, Math.PI * 1.5); g.stroke(); g.font = '18px Courier'; g.fillStyle = '#eaf2ff'; g.fillText('KITCHEN 4.2 x 3.6', 110, 170); g.fillText('SUITE', 330, 170); g.fillText('A-101  RIDGE / RENO', 360, 420); });
  const cctv = (i) => canvas(320, 200, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a3530'); gr.addColorStop(1, '#101512'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(180,220,190,.35)'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.35, h * 0.45); g.lineTo(w * 0.65, h * 0.45); g.lineTo(w, h); g.fill(); g.fillStyle = 'rgba(200,230,210,.5)'; g.fillRect(w * 0.2 + i * 17 % 120, h * 0.55, 18, 40); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.08})`; g.fillRect(rnd() * w, rnd() * h, 1, 1); } g.fillStyle = '#e44'; g.beginPath(); g.arc(18, 18, 6, 0, 7); g.fill(); g.fillStyle = '#cfe'; g.font = '14px Courier'; g.fillText('CAM 0' + (i + 1) + '  ' + ['FRONT', 'GARAGE', 'YARD', 'SHERWOOD', 'ARDROSSAN', 'STUDIO'][i], 32, 23); });
  // holo panels: thin cyan line work on a faint tinted glass, scanlines, corner ticks; crisp, never a white wash
  const holoUI = (k) => canvas(768, 480, (g, w, h) => {
    const C = '#7fd6ff';
    g.fillStyle = 'rgba(40,120,170,0.10)'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(127,214,255,0.05)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.strokeStyle = C; g.lineWidth = 1.5; g.globalAlpha = 0.9; g.strokeRect(8, 8, w - 16, h - 16);
    g.lineWidth = 4; for (const [x, y, dx, dy] of [[8, 8, 1, 1], [w - 8, 8, -1, 1], [8, h - 8, 1, -1], [w - 8, h - 8, -1, -1]]) { g.beginPath(); g.moveTo(x, y + dy * 28); g.lineTo(x, y); g.lineTo(x + dx * 28, y); g.stroke(); }
    g.fillStyle = C; g.font = '500 24px "Helvetica Neue", Helvetica'; g.letterSpacing = '4px'; g.fillText(['CREW STATUS', 'INBOX FLOW', 'SYSTEMS'][k % 3], 32, 52);
    g.globalAlpha = 0.45; g.font = '16px Menlo, monospace'; g.letterSpacing = '0px'; g.fillText('ARC / LIVE  ' + ['12 AGENTS', 'ECHO', 'ARC REACTOR'][k % 3], 32, 78);
    for (let i = 0; i < 7; i++) { const y = 108 + i * 44; g.globalAlpha = 0.18; g.fillRect(32, y, w * 0.48, 3); g.globalAlpha = 0.85; g.fillRect(32, y, w * 0.48 * (0.2 + rnd() * 0.8), 3); g.globalAlpha = 0.5; g.font = '15px Menlo, monospace'; g.fillText(['MIRA', 'DOC', 'ACE', 'VALK', 'CASTLE', 'ELA', 'DOKI'][i] + '  ' + (rnd() * 100 | 0) + '%', 32, y - 8); }
    g.globalAlpha = 0.9; g.lineWidth = 3; g.beginPath(); g.arc(w * 0.78, h * 0.52, 92, -1.57, -1.57 + 6.28 * (0.3 + rnd() * 0.6)); g.stroke();
    g.lineWidth = 1; g.globalAlpha = 0.5; for (const r of [70, 112, 126]) { g.beginPath(); g.arc(w * 0.78, h * 0.52, r, 0, 7); g.stroke(); }
    for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; g.globalAlpha = i % 4 ? 0.3 : 0.8; g.beginPath(); g.moveTo(w * 0.78 + Math.cos(a) * 126, h * 0.52 + Math.sin(a) * 126); g.lineTo(w * 0.78 + Math.cos(a) * (i % 4 ? 132 : 140), h * 0.52 + Math.sin(a) * (i % 4 ? 132 : 140)); g.stroke(); }
    g.globalAlpha = 1; g.font = '600 40px "Helvetica Neue", Helvetica'; g.textAlign = 'center'; g.fillText((60 + rnd() * 39 | 0) + '%', w * 0.78, h * 0.52 + 14); g.textAlign = 'left';
  });
  const photo = (k) => canvas(200, 150, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, ['#f6c98a', '#9cc7e6', '#f2a6a0'][k % 3]); gr.addColorStop(1, ['#a8643a', '#4a7aa0', '#b0605a'][k % 3]); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,25,15,.75)'; for (let i = 0; i < 3 + k % 2; i++) { const x = 40 + i * 42, s = i === 0 ? 1.15 : 0.8 + rnd() * 0.3; g.beginPath(); g.arc(x, 64 - 14 * s, 13 * s, 0, 7); g.fill(); g.fillRect(x - 14 * s, 64, 28 * s, 60 * s); } g.beginPath(); g.ellipse(160, 128, 22, 12, 0, 0, 7); g.fill(); });
  const golfArt = () => canvas(400, 300, (g, w, h) => { const sk = g.createLinearGradient(0, 0, 0, h * 0.55); sk.addColorStop(0, '#f2c894'); sk.addColorStop(1, '#f6e2c0'); g.fillStyle = sk; g.fillRect(0, 0, w, h); g.fillStyle = '#4c7a3e'; g.beginPath(); g.moveTo(0, h * 0.6); g.bezierCurveTo(w * 0.3, h * 0.5, w * 0.7, h * 0.7, w, h * 0.55); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#7fb05c'; g.beginPath(); g.ellipse(w * 0.62, h * 0.72, 70, 18, 0, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillRect(w * 0.62, h * 0.48, 2, 50); g.fillStyle = '#e44'; g.beginPath(); g.moveTo(w * 0.62 + 2, h * 0.48); g.lineTo(w * 0.62 + 26, h * 0.52); g.lineTo(w * 0.62 + 2, h * 0.56); g.fill(); });

  // ---------- real furniture (Poly Haven glTF) ----------
  // Furniture streams in after the first frame, nearest to the camera first, three files at a time. Each model is one
  // meshopt-compressed GLB with WebP textures (assets/hq/m/), loaded once and cloned for every placement.
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const mcache = {}; const wants = []; let inflight = 0;
  function pump() {
    if (!started) return;
    while (inflight < 3 && wants.length) {
      const cp = camera.position; wants.sort((a, b) => Math.hypot(b.x - cp.x, b.z - cp.z) - Math.hypot(a.x - cp.x, a.z - cp.z));
      const w = wants.pop(); inflight++;
      gl.load(`${A}m/${w.name}.glb`, (g) => { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; for (const m of [].concat(o.material)) if (m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity, 0.35); m.depthWrite = false; } } }); if (CROP[w.name]) crop(g.scene, ...CROP[w.name]); g.scene.userData.bb = new THREE.Box3().setFromObject(g.scene); w.res(g.scene); inflight--; shadowDirty(); pump(); settle(); }, undefined, () => { w.res(null); inflight--; pump(); settle(); });
    }
  }
  // some Poly Haven files hold several variants side by side: keep one (triangles whose centre x is in [lo, hi]) and centre it
  const CROP = { pachira_aquatica_01: [-3.0, -1.3, 2.15] };
  function crop(root, lo, hi, dx) {
    root.updateMatrixWorld(true); const ms = []; root.traverse((o) => { if (o.isMesh) ms.push(o); });
    for (const o of ms) {
      const src = o.geometry, g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'uv']) { const at = src.attributes[k]; if (!at) continue; const f = new Float32Array(at.count * at.itemSize); for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) f[i * at.itemSize + c] = at.getComponent(i, c); g.setAttribute(k, new THREE.BufferAttribute(f, at.itemSize)); }
      g.applyMatrix4(o.matrixWorld); const P = g.attributes.position, idx = src.index, n = idx ? idx.count : P.count, keep = [];
      for (let t = 0; t < n; t += 3) { const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2; const cx = (P.getX(a) + P.getX(b) + P.getX(c)) / 3; if (cx > lo && cx < hi) keep.push(a, b, c); }
      g.setIndex(keep); g.translate(dx, 0, 0); g.computeBoundingBox(); g.computeBoundingSphere();
      o.geometry = g; root.add(o); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
    }
  }
  function model(name, x = 0, z = 0) {
    if (mcache[name]) { const q = wants.find((w) => w.name === name); if (q && Math.hypot(x - camera.position.x, z - camera.position.z) < Math.hypot(q.x - camera.position.x, q.z - camera.position.z)) { q.x = x; q.z = z; } return mcache[name]; }
    return (mcache[name] = new Promise((res) => { wants.push({ name, x, z, res }); pump(); }));
  }
  let shadowT = 0; const shadowDirty = () => { shadowT = 1; };
  // once every piece has arrived (and been placed), merge the furniture too: one draw per material instead of one per part
  let settleT = null; const settle = () => { clearTimeout(settleT); settleT = setTimeout(() => { if (inflight || wants.length || location.hash.includes('nofreeze')) return; const r = tick.freeze([], true); if (window.__B) window.__B.frozen2 = r; }, 600); };
  // put(name, x, y, z, rotY, size): size scales the model so its height is that many metres (0 = as modelled)
  function put(name, x, y, z, ry = 0, size = 0, parent = scene) {
    const wp = parent === scene ? { x, z } : parent.getWorldPosition(new THREE.Vector3());
    return model(name, wp.x, wp.z).then((src) => { if (!src) return null; const m = src.clone(); m.userData.furniture = true; const bb = src.userData.bb; const s = size ? size / (bb.max.y - bb.min.y) : 1; m.scale.setScalar(s); m.position.set(x, y - bb.min.y * s, z); m.rotation.y = ry; parent.add(m); return m; });
  }
  const PLANTS = ['potted_plant_01', 'potted_plant_02', 'potted_plant_04'];
  // the room code asked for plants and sofas; here they become real ones
  for (const d of deferred) {
    if (d[0] === 'plant') { const [, x, z, s] = d; if ((x > 14 && z > 10) || (x < -18 && z > 9) || (Math.abs(Math.abs(x) - 6) < 0.1 && Math.abs(z - 6.5) < 0.1)) continue; put(PLANTS[Math.abs(Math.round(x * 7 + z * 3)) % 3], x, 0, z, x + z, 1.1 * s); }
    if (d[0] === 'sofa') { const g = d[1]; const small = g.scale.x < 1; g.scale.set(1, 1, 1); g.updateMatrixWorld(); put(small ? 'mid_century_lounge_chair' : 'sofa_03', 0, 0, small ? 0.1 : 0, 0, small ? 0 : 0, g); }
  }

  // ---------- lounge: a sunken conversation pit. A curved sofa wraps a round fire table, open toward the bar ----------
  { const cx = L.x, cz = L.z + 0.6, A0 = Math.PI * 0.78, A1 = Math.PI * 2.22;   // world angle phi: x = cos phi, z = sin phi; the gap faces +z (the bar)
    const ring = (r0, r1, a0, a1, y0, h, m, n = 40) => { const sh = new THREE.Shape();
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; const x = Math.cos(a) * r1, y = -Math.sin(a) * r1; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
      for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; sh.lineTo(Math.cos(a) * r0, -Math.sin(a) * r0); }
      const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 1 }); g.rotateX(-Math.PI / 2);
      const m2 = new THREE.Mesh(g, m); m2.position.set(cx, y0, cz); m2.castShadow = m2.receiveShadow = true; scene.add(m2); return m2; };
    const disc = (r, y, m) => { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 64), m); d.rotation.x = -Math.PI / 2; d.position.set(cx, y, cz); d.receiveShadow = true; scene.add(d); return d; };
    disc(3.05, 0.012, new THREE.MeshStandardMaterial({ color: '#2b2420', roughness: 0.95, envMapIntensity: 0.2 }));        // the pit floor, a shade darker than the boards
    disc(1.55, 0.018, new THREE.MeshStandardMaterial({ color: '#6b5a4c', roughness: 1, envMapIntensity: 0.15 }));          // a round wool rug under the fire table
    ring(3.05, 3.3, 0, Math.PI * 2, 0, 0.1, stone(2, 0.4), 72);                                                           // stone lip round the edge
    const fab = new THREE.MeshStandardMaterial({ color: '#c9b9a0', roughness: 0.92, envMapIntensity: 0.25 });
    const fab2 = new THREE.MeshStandardMaterial({ color: '#b5a48a', roughness: 0.95, envMapIntensity: 0.2 });
    ring(1.8, 2.5, A0, A1, 0.0, 0.3, walnut(3, 0.4));          // plinth
    ring(1.82, 2.48, A0, A1, 0.3, 0.13, fab);                   // seat cushion, top at 0.43
    ring(2.36, 2.62, A0, A1, 0.0, 0.86, fab2);                  // back
    ring(2.36, 2.66, A0, A1, 0.86, 0.04, walnut(3, 0.3));       // walnut cap on the back
    for (const a of [A0, A1]) { const x = cx + Math.cos(a) * 2.2, z = cz + Math.sin(a) * 2.2, arm = box(0.2, 0.62, 0.78, fab2, x, 0.31, z); arm.rotation.y = Math.PI / 2 - a; }
    // the fire table: low round stone drum, black firebox, glass guard, a ring of flame
    cyl(0.78, 0.36, stone(1.5, 0.5), cx, 0.18, cz, scene, 48); cyl(0.6, 0.03, M('#0d0b0a', 0.9), cx, 0.37, cz, scene, 40);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.22, 48, 1, true), M('#d9e4ea', 0.05, 0, { transparent: true, opacity: 0.16, side: THREE.DoubleSide })); guard.position.set(cx, 0.47, cz); scene.add(guard);
    const fire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff8a3a').multiplyScalar(3) })); fire.rotation.x = -Math.PI / 2; fire.position.set(cx, 0.4, cz); fire.userData.live = true; scene.add(fire);
    const tongues = []; for (let i = 0; i < 2; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffae5a').multiplyScalar(2.4), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); f.position.set(cx, 0.5, cz); f.rotation.y = i * Math.PI / 2; f.userData.live = true; scene.add(f); tongues.push(f); }
    const fl = lamp(cx, cz, '#ff9a4a', 5, 6, 0.9);
    updates.push((now) => { fl.intensity = 4.5 + Math.sin(now / 90) * 0.8 + Math.sin(now / 37) * 0.6; fire.material.color.setRGB(3 + Math.sin(now / 70) * 0.35, 1.4, 0.4); tongues.forEach((f, i) => { f.scale.y = 0.8 + Math.sin(now / (60 + i * 17)) * 0.25; f.position.y = 0.48 + f.scale.y * 0.06; }); });
    // a pair of brass side tables at the ends of the curve
    for (const a of [A0 - 0.18, A1 + 0.18]) { const x = cx + Math.cos(a) * 2.25, z = cz + Math.sin(a) * 2.25; cyl(0.24, 0.03, brass, x, 0.5, z, scene, 24); cyl(0.02, 0.5, brass, x, 0.25, z, scene, 8); }
    put('Chandelier_02', cx, 4.2, cz, 0, 1.2).then((m) => { if (m) { cyl(0.01, TALL - 5.4, darkBronze, cx, (TALL + 5.4) / 2, cz, scene, 6); lamp(cx, cz, '#ffd9a8', 6, 10, 4.6); } });
  }

  // ---------- the lift lobby and reception, front left: two lifts in the brick wall, a stone and walnut desk facing them ----------
  { const steel = new THREE.MeshStandardMaterial({ color: '#b9bcc2', roughness: 0.28, metalness: 0.95, envMapIntensity: 1.2 });
    const wx = -W / 2 + 0.16;
    for (const z of [0.2, 3.0]) {
      box(0.08, 2.55, 1.65, darkBronze, wx + 0.02, 1.275, z);
      for (const s of [-1, 1]) box(0.04, 2.3, 0.64, steel, wx + 0.07, 1.15, z + s * 0.325);
      box(0.045, 2.3, 0.012, M('#1a1a1c', 0.5), wx + 0.075, 1.15, z, scene, false);
      const ind = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a').multiplyScalar(1.6) })); ind.position.set(wx + 0.07, 2.42, z); ind.rotation.y = Math.PI / 2; scene.add(ind);
    }
    box(0.04, 0.28, 0.12, darkBronze, wx + 0.06, 1.15, 1.6);
    // the desk: long side along z, its front to the lifts
    const dx = -18.6, dz = 4.6;
    box(0.75, 1.02, 3.2, stone(2, 0.6), dx, 0.51, dz); box(1.05, 0.05, 3.4, walnut(3, 0.4), dx - 0.1, 1.06, dz);
    box(0.62, 0.04, 3.0, walnut(3, 0.3), dx + 0.55, 0.74, dz, scene, false);
    box(0.02, 0.03, 3.1, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a').multiplyScalar(1.5) }), dx - 0.39, 0.06, dz, scene, false);
    const scr = box(0.03, 0.34, 0.56, mat.screen, dx + 0.42, 1.0, dz - 0.6); scr.rotation.y = 0.15;
    put('brass_vase_01', dx - 0.15, 1.085, dz + 1.2, 0, 0.3);
    lamp(dx, dz, '#ffe2c0', 3, 7, 2.8);
    roomLabel('Reception', -20.6, 6.6);
  }

  // ---------- the bar: walnut and brass, a backlit stone wall of bottles ----------
  { const bx = 19, bz = 13.4;
    box(6.4, 1.04, 0.7, walnut(3, 0.6), bx, 0.52, bz); box(6.6, 0.05, 0.85, mat.marble, bx, 1.065, bz);
    box(6.4, 0.04, 0.04, brass, bx, 0.22, bz - 0.45, scene, false);
    for (let i = 0; i < 4; i++) put('bar_chair_round_01', bx - 2.4 + i * 1.6, 0, bz - 0.95, Math.PI + (i - 1.5) * 0.12).then((m) => m && C.loose && C.loose(m, { kind: 'stool', den: 160, fr: 0.35, tidy: 20, upright: true, ld: 2.5 }));
    // the back bar is LOW (counter height), so the glass and the terrace beyond stay open: bottles stand on it in a lit row
    box(6.6, 1.0, 0.55, walnut(3, 0.5), bx, 0.5, 15.2); box(6.7, 0.04, 0.62, mat.marble, bx, 1.02, 15.2, scene, false);
    // out on the terrace, a standing ledge right outside the glass with stools: the bar spills outside
    box(6.2, 1.06, 0.12, stone(3, 0.4), bx, 0.53, D / 2 + 0.55); box(6.4, 0.05, 0.5, walnut(3, 0.3), bx, 1.08, D / 2 + 0.62, scene, false);
    for (let i = 0; i < 4; i++) put('bar_chair_round_01', bx - 2.4 + i * 1.6, 0, D / 2 + 1.35, (i - 1.5) * 0.12);
    const glowS = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a').multiplyScalar(1.4) });
    const cols = ['#5a2e1a', '#c9b37a', '#2e4a2a', '#d8e6ee', '#7a2a2a', '#b0702a'];
    const bm = {}; const bottleMat = (c) => bm[c] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.6 });
    box(6.2, 0.012, 0.04, glowS, bx, 1.045, 15.42, scene, false);
    for (let k = 0; k < 22; k++) { const c = cols[k % cols.length]; const b = cyl(0.04, 0.3 + (k % 3) * 0.04, bottleMat(c), bx - 2.9 + k * 0.27, 1.2 + (k % 3) * 0.02, 15.25 + (k % 2) * 0.12, scene, 12); b.castShadow = false; }
    for (let i = 0; i < 3; i++) { cyl(0.006, 2.2, mat.black, bx - 2 + i * 2, 5.7, bz, scene, 6); const s = cyl(0.12, 0.22, brass, bx - 2 + i * 2, 4.5, bz, scene, 24, 0.18); s.castShadow = false; lamp(bx - 2 + i * 2, bz, '#ffd29a', 3, 5, 4.2); }
  }

  // ---------- trees and plants in the commons ----------
  for (let x = -21; x <= 27; x += 6) put('potted_plant_01', x, 0, D / 2 + 5.45, x, 1.3);   // along the terrace rail
  put('pachira_aquatica_01', -W / 2 + 1.05, 0.5, D / 2 + 4.05, 1, 2.2);   // shade over the dogs' grass
  for (const [x, z, h] of [[-13.0, 6.6, 2.6], [13.3, 3.2, 2.4], [-12.6, -7.0, 2.4], [-12.6, 7.4, 2.5]]) { cyl(0.45, 0.6, stone(1, 0.3), x, 0.3, z, scene, 32, 0.38); put('pachira_aquatica_01', x, 0.55, z, x, h); }
  for (const z of [-12, -4, 4, 12]) put('potted_plant_01', W / 2 + 5.8, 0, z, z, 1.4);

  // ---------- boardroom: walnut, a brick wall, lamps over the table ----------
  { const rug = new THREE.Mesh(new THREE.PlaneGeometry(5, 8), S('velour_velvet', 3, 5, { tint: '#7d6a5c', sat: 0.25 })); rug.rotation.x = -Math.PI / 2; rug.position.set(BR.x, 0.025, BR.z); rug.receiveShadow = true; scene.add(rug);
    put('modern_ceiling_lamp_01', BR.x, 2.2, BR.z - 1.5, 0, 0.5); put('modern_ceiling_lamp_01', BR.x, 2.2, BR.z + 1.5, 0, 0.5);
    put('marble_bust_01', BR.x - 3.6, 1.0, BR.z - 3.6, 0.8, 0.5); box(0.6, 1.0, 0.6, mat.marble, BR.x - 3.6, 0.5, BR.z - 3.6); }

  // ---------- each office, done up for its owner ----------
  // things set against a side wall (|lx| past 1.5) move out with the wall now that offices are wider than OW
  const LX = (o, lx) => o.x + lx + (Math.abs(lx) > 1.5 ? Math.sign(lx) * (o.w - OW) / 2 : 0), LZ = (o, lz) => o.z + o.front * lz, IN = (o) => (o.front > 0 ? 0 : Math.PI);
  const RIGHT = -Math.PI / 2, LEFT = Math.PI / 2; let FROST = null;
  for (const o of OFFICES) {
    if (o.ring) continue;   // the HQ's pods are built whole in bunker.html
    const fz = o.z + o.front * OD / 2, dz = o.z - o.front * 0.6, col = CREW[o.id].color;
    // a walnut ceiling and soffit, brass edges on the glass
    { const c = new THREE.Mesh(new THREE.PlaneGeometry(o.w, OD), walnut(3, 3)); c.rotation.x = Math.PI / 2; c.position.set(o.x, 3.2, o.z); scene.add(c); }
    box(o.w, T2 - 3.2, 0.14, walnut(3, 0.7), o.x, (T2 + 3.2) / 2, fz, scene, false);
    for (const s of [-1, 1]) if (s < 0 || o.last) box(0.14, T2 - 3.2, OD, walnut(3, 0.7), o.x + s * o.w / 2, (T2 + 3.2) / 2, o.z, scene, false);
    box(o.w - 1.3, 0.03, 0.07, brass, o.x - 0.6, 0.02, fz, scene, false);
    // front-row offices back onto the open front of the building: give them a real back. A walnut credenza wall,
    // frosted glass above it to the ceiling (the overview still reads through it), and a walnut panel the wall screen hangs on.
    if (o.front < 0) {
      const bz = o.z + OD / 2 - 0.06;
      box(o.w, 0.95, 0.42, walnut(4, 0.9), o.x, 0.475, bz - 0.15);
      box(o.w, 0.03, 0.46, mat.marble, o.x, 0.965, bz - 0.15, scene, false);
      box(o.w, 0.025, 0.02, brass, o.x, 0.06, bz - 0.37, scene, false);
      const frost = FROST ||= new THREE.MeshStandardMaterial({ color: '#cfc7ba', roughness: 0.6, metalness: 0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
      const fg = new THREE.Mesh(new THREE.PlaneGeometry(o.w, 3.2 - 0.98), frost); fg.position.set(o.x, 0.98 + (3.2 - 0.98) / 2, bz + 0.05); fg.userData.cutaway = true; scene.add(fg);
      for (let k = 0; k <= 4; k++) box(0.04, 3.2 - 0.98, 0.05, darkBronze, o.x - o.w / 2 + k * o.w / 4, 0.98 + (3.2 - 0.98) / 2, bz + 0.05, scene, false);
      box(2.95, 1.6, 0.03, walnut(2.6, 1.4), o.x, 1.9, bz + 0.025);
      box(2.75, 0.02, 0.03, brass, o.x, 1.16, bz - 0.01, scene, false);
    }
    // art-glass band across the top of the glass, in the owner's colour (Wright's light screens)
    { const ag = canvas(512, 64, (g, w, h) => { g.fillStyle = 'rgba(255,240,220,.22)'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a2a1e'; g.lineWidth = 4; for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.strokeRect(2, 2, w - 4, h - 4); g.fillStyle = col; for (let x = 24; x < w; x += 128) g.fillRect(x, 20, 16, 24); g.fillStyle = '#e8c48a'; for (let x = 88; x < w; x += 128) g.fillRect(x, 26, 12, 12); });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 1.3, 0.38), new THREE.MeshStandardMaterial({ map: ag, transparent: true, emissive: '#ffffff', emissiveMap: ag, emissiveIntensity: 0.25, side: THREE.DoubleSide })); p.position.set(o.x - 0.6, 2.88, fz + o.front * 0.035); scene.add(p); }
    // warm light at the desk
    lamp(LX(o, -0.8), dz, '#ffd9a8', 1.6, 3.5, 1.5 + DY); lamp(o.x, o.z, '#ffe6c8', 4, 7, 3.0);
    // personal things
    const id = o.id;
    if (id === 'money') {          // Mint: market screens, a safe, gold
      picture(ticker(true), 1.1, 0.68, LX(o, 2.5), 1.75, LZ(o, -1.7), RIGHT, 'screen'); picture(ticker(false), 1.1, 0.68, LX(o, 2.5), 1.75, LZ(o, -0.45), RIGHT, 'screen');
      const sx = LX(o, 1.95), sz = LZ(o, -2.3); box(0.75, 0.95, 0.65, M('#26292e', 0.35, 0.9), sx, 0.475, sz);
      const dial = cyl(0.11, 0.04, brass, sx - 0.39, 0.6, sz, scene, 32); dial.rotation.z = Math.PI / 2; box(0.02, 0.05, 0.22, brass, sx - 0.39, 0.4, sz, scene, false);
      for (let i = 0; i < 6; i++) box(0.22, 0.07, 0.1, M('#d9b158', 0.25, 1, { emissive: '#4a3510', emissiveIntensity: 0.4 }), sx - 0.12 + (i % 3) * 0.12, 0.99 + Math.floor(i / 3) * 0.07, sz + (i % 2) * 0.12 - 0.06, scene, true);
    } else if (id === 'nakh') {    // Dean: diplomas, more books, a chess game in progress
      for (let i = 0; i < 3; i++) picture(diploma(['Health Sciences', 'Massage Therapy', 'Education'][i]), 0.46, 0.35, LX(o, 2.52), 1.45 + (i % 2) * 0.45, LZ(o, -2.1 + i * 0.6), RIGHT, 'paper', brass);
      bookshelf(LX(o, 2.1), LZ(o, -2.55), IN(o));
      put('book_encyclopedia_set_01', LX(o, 0.55), 1.01 + DY, dz, IN(o), 0.28);
      box(0.6, 0.62, 0.6, mat.wood, LX(o, -1.9), 0.31, LZ(o, 1.0)); put('chess_set', LX(o, -1.9), 0.62, LZ(o, 1.0), 0.3, 0.12);
    } else if (id === 'growth') {  // Reach: a neon sign and a moodboard
      picture(neon('reach out', '#ff5fb8'), 2.0, 0.5, LX(o, 2.5), 2.35, LZ(o, -1.2), RIGHT, 'glow', null);
      picture(moodboard(), 1.4, 0.98, LX(o, 2.5), 1.35, LZ(o, -1.3), RIGHT, 'paper', walnut(1, 1));
      lamp(LX(o, 2.1), LZ(o, -1.2), '#ff6fc0', 2.5, 3.5, 2.3);
    } else if (id === 'kay') {     // Stark: sleek consultant office, marble and brass
      box(2.24, 0.012, 0.94, mat.marble, o.x, 1.016 + DY, dz, scene, false);
      box(0.5, 1.05, 0.5, mat.marble, LX(o, 2.0), 0.525, LZ(o, -2.3)); put('marble_bust_01', LX(o, 2.0), 1.05, LZ(o, -2.3), IN(o) + 0.6, 0.55);
      put('brass_vase_01', LX(o, 0.8), 1.02 + DY, dz, 0, 0.32);
      // KAY consulting: a brass KAY nameplate on the glass, client-work screens (network map, uptime dashboard), a framed city map
      const plate = canvas(512, 128, (g, w, h) => { g.fillStyle = '#1a1612'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a26a'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#e7c98f'; g.font = '600 64px "Futura", "Avenir Next", Helvetica'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '22px'; g.fillText('KAY', w / 2 + 11, h / 2 + 3); });
      picture(plate, 0.62, 0.155, o.x + 1.2, 2.05, fz + o.front * 0.04, IN(o), 'paper', brass);
      const net = canvas(640, 400, (g, w, h) => { g.fillStyle = '#071019'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a4ff'; g.font = '500 22px Helvetica'; g.fillText('CLIENT NETWORK  ·  SAMSON', 22, 36); const nodes = [[320, 200], [140, 110], [500, 110], [120, 300], [520, 300], [320, 340], [320, 80]]; g.strokeStyle = 'rgba(201,164,255,.55)'; g.lineWidth = 2; for (let i = 1; i < nodes.length; i++) { g.beginPath(); g.moveTo(...nodes[0]); g.lineTo(...nodes[i]); g.stroke(); } nodes.forEach(([x, y], i) => { g.fillStyle = i ? '#7fd6ff' : '#c9a4ff'; g.beginPath(); g.arc(x, y, i ? 12 : 20, 0, 7); g.fill(); }); g.fillStyle = '#7fd1a3'; g.font = '16px Menlo, monospace'; g.fillText('all links up  ·  latency 12 ms', 22, h - 20); });
      const dash = canvas(640, 400, (g, w, h) => { g.fillStyle = '#0a0d14'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a4ff'; g.font = '500 22px Helvetica'; g.fillText('UPTIME  ·  TICKETS  ·  RENEWALS', 22, 36); for (let i = 0; i < 4; i++) { const x = 22 + i * 152; g.fillStyle = 'rgba(201,164,255,.12)'; g.fillRect(x, 60, 136, 90); g.fillStyle = '#e8e2ff'; g.font = 'bold 34px Helvetica'; g.fillText(['99.98', '4', '2', '7'][i], x + 12, 112); g.font = '13px Helvetica'; g.globalAlpha = 0.6; g.fillText(['UPTIME %', 'OPEN', 'DUE', 'CLIENTS'][i], x + 12, 138); g.globalAlpha = 1; } g.strokeStyle = '#7fd6ff'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 24; i++) g.lineTo(22 + i * 24, 330 - Math.sin(i * 0.7) * 30 - rnd() * 30); g.stroke(); });
      picture(net, 1.15, 0.72, LX(o, 2.5), 1.75, LZ(o, -1.5), RIGHT, 'screen'); picture(dash, 1.15, 0.72, LX(o, 2.5), 1.75, LZ(o, -0.2), RIGHT, 'screen');
      const map = canvas(512, 384, (g, w, h) => { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b9ab8e'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(0, i * 16 + rnd() * 8); g.lineTo(w, i * 15 + rnd() * 20); g.stroke(); g.beginPath(); g.moveTo(i * 22 + rnd() * 8, 0); g.lineTo(i * 20 + rnd() * 20, h); g.stroke(); } g.strokeStyle = '#7a9bbf'; g.lineWidth = 14; g.beginPath(); g.moveTo(0, 120); g.bezierCurveTo(160, 180, 260, 60, w, 220); g.stroke(); g.fillStyle = '#3a3226'; g.font = 'italic 26px Georgia'; g.fillText('City Plan', 24, h - 24); });
      picture(map, 1.0, 0.75, LX(o, -2.5), 1.6, LZ(o, -1.4), LEFT, 'paper', walnut(1, 1));
    } else if (id === 'ssk') {     // Sage: calm, green, a zen garden
      put('potted_plant_02', LX(o, 2.0), 0, LZ(o, -2.2), 0.4, 1.3); put('pachira_aquatica_01', LX(o, -1.9), 0, LZ(o, -2.3), 1, 1.8);
      const sand = canvas(512, 256, (g, w, h) => { g.fillStyle = '#e6dcc6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,130,100,.5)'; g.lineWidth = 2; for (let y = 8; y < h; y += 10) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 40) * 3); g.stroke(); } for (const [x, y, r] of [[150, 120, 34], [360, 90, 22]]) for (let k = r + 8; k < r + 60; k += 10) { g.beginPath(); g.arc(x, y, k, 0, 7); g.stroke(); } });
      box(1.6, 0.12, 0.8, walnut(1, 0.2), LX(o, -0.9), 0.06, LZ(o, 1.4)); const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.7), new THREE.MeshStandardMaterial({ map: sand, roughness: 1 })); sp.rotation.x = -Math.PI / 2; sp.position.set(LX(o, -0.9), 0.125, LZ(o, 1.4)); scene.add(sp);
      for (const [x, z, s] of [[-1.35, 1.35, 0.12], [-0.5, 1.5, 0.08]]) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), M('#5d5a55', 0.9)); r.scale.y = 0.6; r.position.set(LX(o, x), 0.15, LZ(o, z)); r.castShadow = true; scene.add(r); }
      put('ceramic_vase_01', LX(o, 0.7), 1.02 + DY, dz, 0, 0.25);
    } else if (id === 'properties') { // Ridge: blueprints and a workbench, the general contractor
      picture(blueprint(), 1.5, 1.03, LX(o, 2.5), 1.6, LZ(o, -1.3), RIGHT, 'paper', null);
      const bx2 = LX(o, 1.9), bz2 = LZ(o, -2.35); box(1.0, 0.06, 0.6, M('#a8835a', 0.8), bx2, 0.9, bz2); for (const s of [-1, 1]) for (const t of [-1, 1]) box(0.05, 0.88, 0.05, M('#8a6a45', 0.8), bx2 + s * 0.42, 0.44, bz2 + t * 0.24);
      box(0.4, 0.2, 0.2, M('#c0392b', 0.5, 0.3), bx2 - 0.2, 1.03, bz2); const hat = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 10, 0, 6.29, 0, 1.57), M('#f2c200', 0.4)); hat.position.set(bx2 + 0.25, 0.93, bz2); hat.castShadow = true; scene.add(hat);
      put('drawer_cabinet', LX(o, -1.9), 0, LZ(o, -2.3), IN(o), 0.9);
      for (let i = 0; i < 3; i++) { const r = cyl(0.05, 0.9, M(['#2f5d8a', '#e6e2d8', '#2f5d8a'][i], 0.9), LX(o, -2.2 + i * 0.12), 0.45, LZ(o, 1.6), scene, 12); r.rotation.x = 0.15; }
    } else if (id === 'home') {     // Alfred: cosy, family photos, a reading chair
      put('ArmChair_01', LX(o, 1.9), 0, LZ(o, -2.1), IN(o) - 0.7);
      for (let i = 0; i < 3; i++) { const f = picture(photo(i), 0.2, 0.15, LX(o, 0.35 + i * 0.25), 1.1 + DY, dz + o.front * 0.25 * (i === 1 ? -1 : 1) * 0.3, IN(o) + (i - 1) * 0.3, 'paper', brass); f.rotation.x = -0.15 * o.front; }
      for (let i = 0; i < 4; i++) picture(photo(i + 1), 0.42, 0.32, LX(o, 2.52), 1.3 + (i % 2) * 0.42, LZ(o, -2.2 + Math.floor(i / 2) * 0.55), RIGHT, 'paper', walnut(1, 1));
      cyl(0.16, 0.03, brass, LX(o, 2.3), 0.015, LZ(o, -1.4), scene, 20); cyl(0.012, 1.45, brass, LX(o, 2.3), 0.74, LZ(o, -1.4), scene, 8); cyl(0.18, 0.26, M('#f3e6cf', 0.9, 0, { emissive: '#ffcf8a', emissiveIntensity: 0.6 }), LX(o, 2.3), 1.52, LZ(o, -1.4), scene, 24, 0.24);
      lamp(LX(o, 2.2), LZ(o, -1.4), '#ffc27a', 3, 4, 1.4);
      put('throw_pillows_01', LX(o, 1.8), 0.4, LZ(o, 1.2), IN(o) + LEFT * o.front, 0);
    } else if (id === 'coach') {    // Caddie: a putting green and golf art
      const green = canvas(512, 160, (g, w, h) => { g.fillStyle = '#3f7f3a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${90 + rnd() * 60},${150 + rnd() * 60},80,.35)`; g.fillRect(rnd() * w, rnd() * h, 1, 3); } g.fillStyle = '#111'; g.beginPath(); g.arc(w - 50, h / 2, 9, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(60, h / 2, 6, 0, 7); g.stroke(); });
      const gp = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.8), new THREE.MeshStandardMaterial({ map: green, roughness: 1 })); gp.rotation.x = -Math.PI / 2; gp.position.set(LX(o, -0.7), 0.03, LZ(o, 1.75)); gp.receiveShadow = true; scene.add(gp);
      cyl(0.006, 0.9, M('#ddd', 0.4), LX(o, 0.65), 0.48, LZ(o, 1.75), scene, 6); const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.13), M('#e53935', 0.7, 0, { side: THREE.DoubleSide })); flag.position.set(LX(o, 0.75), 0.86, LZ(o, 1.75)); scene.add(flag);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 10), M('#fff', 0.3)); ball.position.set(LX(o, -1.8), 0.05, LZ(o, 1.75)); scene.add(ball);
      picture(golfArt(), 1.0, 0.75, LX(o, 2.5), 1.6, LZ(o, -1.5), RIGHT, 'paper', walnut(1, 1));
      const bag = cyl(0.14, 0.85, M('#1f3b2c', 0.7), LX(o, 2.1), 0.45, LZ(o, -2.4), scene, 20); bag.rotation.z = 0.1; for (let i = 0; i < 5; i++) { const c = cyl(0.008, 0.5, mat.steel, LX(o, 2.07 + (i % 3) * 0.04), 1.1, LZ(o, -2.43 + (i % 2) * 0.05), scene, 6); c.rotation.z = 0.12; }
    } else if (id === 'systems') {  // Volt: a server rack, cables everywhere, more monitors
      const rx = LX(o, 2.15), rz = LZ(o, -2.25); box(0.6, 2.05, 0.8, M('#16181c', 0.4, 0.6), rx, 1.025, rz);
      // 132 rack lights as one instanced mesh; a light blinks off by scaling to zero
      const leds = [], ledIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.012, 0.02), new THREE.MeshBasicMaterial(), 132), lm = new THREE.Matrix4(), lc = new THREE.Color(), zero = new THREE.Vector3(0, 0, 0);
      for (let u = 0; u < 22; u++) for (let k = 0; k < 6; k++) { const i = leds.length; leds.push({ p: [rx - 0.305, 0.15 + u * 0.085, rz - 0.3 + k * 0.05 + (u % 2) * 0.02], on: true }); lm.makeTranslation(...leds[i].p); ledIM.setMatrixAt(i, lm); ledIM.setColorAt(i, lc.set(k % 3 ? '#4cff9a' : '#5fb8ff').multiplyScalar(2)); }
      ledIM.userData.live = true; scene.add(ledIM);
      updates.push(() => { for (let n = 0; n < 6; n++) { const i = (Math.random() * leds.length) | 0, l = leds[i]; l.on = !l.on; lm.makeTranslation(...l.p); if (!l.on) lm.scale(zero); ledIM.setMatrixAt(i, lm); } ledIM.instanceMatrix.needsUpdate = true; });
      for (let i = 0; i < 5; i++) { const pts = [new THREE.Vector3(rx - 0.3, 0.3 + i * 0.25, rz + (i - 2) * 0.1), new THREE.Vector3(rx - 0.8, 0.03, rz + 0.3 + i * 0.1), new THREE.Vector3(LX(o, 0.4), 0.03, LZ(o, -1.0) + i * 0.05 * o.front), new THREE.Vector3(o.x + 0.2 * i - 0.4, 0.6, dz)];
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.012, 6), M(['#111', '#1d4ed8', '#111', '#eab308', '#111'][i], 0.6)); tube.castShadow = true; scene.add(tube); }
      for (const s of [-1, 1]) picture(holoUI(2), 0.62, 0.38, o.x + s * 0.55, 1.72, dz - o.front * 0.05, IN(o), 'screen');
    } else if (id === 'mail') {     // Hermes: brass pigeonholes, a vintage letter scale, an inbox counter
      const px = LX(o, 2.42), pz = LZ(o, -1.3); box(0.32, 1.5, 2.1, walnut(1, 1), px + 0.02, 1.45, pz);
      const env = M('#f1e9da', 0.9);
      for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { const y = 0.82 + r * 0.29, z = pz - 0.9 + c * 0.3;
        box(0.3, 0.012, 0.28, brass, px - 0.01, y - 0.13, z, scene, false); box(0.3, 0.27, 0.012, brass, px - 0.01, y, z - 0.14, scene, false);
        if ((r * 7 + c) % 3) box(0.2, 0.12 + ((r + c) % 3) * 0.04, 0.2, env, px + 0.02, y - 0.06, z, scene, false); }
      const sx = LX(o, 0.75); cyl(0.09, 0.03, brass, sx, 1.025 + DY, dz, scene, 24); cyl(0.012, 0.16, brass, sx, 1.11 + DY, dz, scene, 8); cyl(0.07, 0.012, brass, sx, 1.2 + DY, dz, scene, 24);
      const dial = cyl(0.055, 0.015, M('#f3ecdc', 0.6), sx, 1.11 + DY, dz + 0.02 * o.front, scene, 24); dial.rotation.x = Math.PI / 2;
      box(0.12, 0.004, 0.08, env, sx, 1.21 + DY, dz, scene, false);
      const inbox = canvas(512, 288, (g, w, h) => { g.fillStyle = '#070b14'; g.fillRect(0, 0, w, h); g.fillStyle = '#7FB3FF'; g.font = '22px Helvetica'; g.fillText('INBOX', 28, 44); g.font = 'bold 120px Helvetica'; g.fillText('0', 28, 180); g.font = '20px Helvetica'; g.globalAlpha = 0.7; g.fillText('sorted today: 148   drafts: 6', 28, 230); g.globalAlpha = 0.9; for (let i = 0; i < 5; i++) { g.globalAlpha = 0.25; g.fillRect(260, 70 + i * 34, 220, 20); g.globalAlpha = 0.9; g.fillRect(260, 70 + i * 34, 220 * (0.3 + rnd() * 0.7), 20); } });
      picture(inbox, 0.9, 0.5, LX(o, -2.52), 1.7, LZ(o, -2.0), LEFT, 'screen');
    } else if (id === 'guardian') { // Ward: a wall of security cameras
      for (let i = 0; i < 6; i++) picture(cctv(i), 0.66, 0.42, LX(o, 2.52), 1.35 + Math.floor(i / 3) * 0.48, LZ(o, -2.2 + (i % 3) * 0.72), RIGHT, 'screen');
      lamp(LX(o, 2.0), LZ(o, -1.5), '#9fe8c0', 1.5, 3, 1.6);
    }
  }


  // ---------- THE MAILROOM: Hermes' room, west end of the front row, opened up into a wider space ----------
  { const o = OFFICES.find((x) => x.id === 'mail');
    if (o && !o.ring) {
      const x0 = -W / 2 + 0.15, x1 = o.x - o.w / 2, cx = (x0 + x1) / 2, ww = x1 - x0, z0 = o.z - OD / 2, z1 = o.z + OD / 2, cz = o.z;
      // open the office's west wall and move its bookshelf: the office and the annex become one room
      scene.traverse((m) => { if (Math.abs(m.position.x - x1) < 0.02 && Math.abs(m.position.z - o.z) < 0.02 && m.isMesh) m.visible = false; if (m.isGroup && Math.abs(m.position.x - (o.x - o.w / 2 + 0.25)) < 0.02 && Math.abs(m.position.z - (o.z - o.front * 0.4)) < 0.02) m.visible = false; });
      // floor, ceiling, glass front and a soffit, matching the offices
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(ww, OD), S('large_floor_tiles_02', ww / 1.5, OD / 1.5, { tint: '#d9d0c4' })); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0.014, cz); fl.receiveShadow = true; scene.add(fl);
      { const c = new THREE.Mesh(new THREE.PlaneGeometry(ww, OD), walnut(3, 3)); c.rotation.x = Math.PI / 2; c.position.set(cx, 3.2, cz); scene.add(c); }
      box(ww, T2 - 3.2, 0.14, walnut(3, 0.7), cx, (T2 + 3.2) / 2, z0, scene, false);
      box(ww - 1.2, H, 0.05, mat.glass, cx + 0.6, H / 2, z0, scene, false); box(ww, 0.08, 0.1, brass, cx, H - 0.04, z0, scene, false);
      // the sign
      const sign = canvas(1024, 160, (g, w, h) => { g.fillStyle = '#16120e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b8925a'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.font = '600 92px "Futura", "Avenir Next", Helvetica'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#7FB3FF'; g.shadowBlur = 24; g.fillStyle = '#f3dcae'; g.letterSpacing = '18px'; g.fillText('MAILROOM', w / 2 + 9, h / 2 + 4); });
      picture(sign, 2.6, 0.4, cx, 2.85, z0 - 0.09, Math.PI, 'screen', brass);
      roomLabel('Mailroom · Echo', cx, z0 - 0.6);
      // a full wall of brass pigeonholes, letters in most of them
      const env = M('#f1e9da', 0.9), env2 = M('#d8c7a6', 0.9), red = M('#9b2c2c', 0.7);
      const gx = x0 + 0.2; box(0.05, 2.6, OD - 0.6, walnut(1, 2), x0 + 0.03, 1.4, cz);
      // Hermes' off-duty envelope trick uses this wall: the people code reads CREW.mail.wall and builds its own simple
      // sorting wall there; we keep only its flying envelopes (hidden structure below) so they sail into these brass slots.
      CREW.mail.wall = [gx + 0.3, cz, Math.PI / 2];
      let hid = false; updates.push(() => { if (hid) return; for (const g of scene.children) { if (!g.isGroup || Math.abs(g.position.x - (gx + 0.3)) > 0.01 || Math.abs(g.position.z - cz) > 0.01) continue; hid = true;
        g.traverse((m) => { if (!m.isMesh) return; const pr = m.geometry.parameters || {}; if (!(m.geometry.type === 'PlaneGeometry' && Math.abs(pr.width - 0.16) < 0.001)) m.visible = false; }); } });
      for (let r = 0; r < 8; r++) for (let c = 0; c < 15; c++) { const y = 0.3 + r * 0.31, z = cz - (OD - 0.8) / 2 + c * 0.32 + 0.16;
        box(0.34, 0.012, 0.3, brass, gx + 0.03, y, z, scene, false); box(0.34, 0.3, 0.012, brass, gx + 0.03, y + 0.15, z - 0.155, scene, false);
        const k = (r * 15 + c * 7) % 5; if (k) box(0.22, 0.08 + k * 0.035, 0.22, k === 3 ? env2 : env, gx + 0.06, y + 0.01 + (0.08 + k * 0.035) / 2, z, scene, false); if (k === 4) box(0.02, 0.05, 0.05, red, gx + 0.18, y + 0.12, z, scene, false); }
      box(0.4, 0.05, OD - 0.5, brass, gx + 0.02, 2.75, cz, scene, false);
      // sorting tables: walnut and marble, stacks of letters, a lamp over each
      for (const tz of [cz - 1.2, cz + 1.2]) { const tx = cx + 0.45; box(1.6, 0.05, 0.9, mat.marble, tx, 0.92, tz); box(1.5, 0.88, 0.8, walnut(1, 0.6), tx, 0.45, tz);
        for (let i = 0; i < 7; i++) box(0.24, 0.02 + (i % 3) * 0.04, 0.16, i % 2 ? env : env2, tx - 0.6 + i * 0.2, 0.96 + (i % 3) * 0.02, tz + ((i * 37) % 5 - 2) * 0.06, scene, false);
        cyl(0.004, 1.3, mat.black, tx, 2.55, tz, scene, 6); cyl(0.1, 0.18, brass, tx, 1.85, tz, scene, 20, 0.22); lamp(tx, tz, '#ffd9a8', 2.5, 4, 1.7); }
      // parcel shelves along the front edge
      const kraft = M('#b48a5a', 0.95), shelfZ = z1 - 0.35;
      box(ww - 0.6, 2.0, 0.04, walnut(2, 1), cx + 0.1, 1.0, shelfZ + 0.28); for (const s of [-1, 1]) box(0.04, 2.0, 0.5, walnut(1, 1), cx + 0.1 + s * (ww - 0.6) / 2, 1.0, shelfZ + 0.05);
      for (const y of [0.45, 1.05, 1.62]) { box(ww - 0.7, 0.03, 0.46, brass, cx + 0.1, y - 0.2, shelfZ, scene, false);
        for (let i = 0; i < 7; i++) { const bw = 0.28 + ((i * 13) % 4) * 0.06, bh = 0.2 + ((i * 7) % 3) * 0.08; box(bw, bh, 0.34, i % 4 === 2 ? M('#2c2f36', 0.6) : kraft, cx - (ww - 1) / 2 + 0.2 + i * 0.58, y - 0.185 + bh / 2, shelfZ - 0.02); } }
      // big screen: live inbox counters
      const counters = canvas(1024, 448, (g, w, h) => { g.fillStyle = '#060a12'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(127,179,255,.35)'; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#7FB3FF'; g.font = '28px Helvetica'; g.fillText('HERMES  ·  LIVE MAIL', 36, 56);
        const rows = [['Inbox', '0'], ['Sorted today', '148'], ['Drafts waiting', '6'], ['Archived', '93'], ['Junk cleared', '41']];
        rows.forEach(([k, v], i) => { const x = 36 + (i % 3) * 330, y = 120 + Math.floor(i / 3) * 160; g.globalAlpha = 0.6; g.font = '24px Helvetica'; g.fillText(k.toUpperCase(), x, y); g.globalAlpha = 1; g.font = 'bold 96px Helvetica'; g.fillText(v, x, y + 96); }); });
      picture(counters, 2.3, 1.0, cx + 0.1, 2.55, shelfZ - 0.28, Math.PI, 'screen', mat.black);
      // pneumatic tubes: brass and glass, from the tables up into the ceiling, a capsule riding each
      const glassT = new THREE.MeshPhysicalMaterial({ color: '#e6f0ff', roughness: 0.05, transparent: true, opacity: 0.28, clearcoat: 1, envMapIntensity: 1.5, depthWrite: false });
      const caps = [];
      for (const [tx, tz] of [[cx + 1.2, cz - 1.2], [cx + 1.2, cz + 1.2], [x0 + 0.75, cz - 2.2]]) {
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(tx, 1.0, tz), new THREE.Vector3(tx, 2.4, tz), new THREE.Vector3(tx + 0.1, 2.95, tz + 0.15), new THREE.Vector3(tx + 0.6, 3.15, tz + 0.4), new THREE.Vector3(tx + 1.4, 3.18, tz + 0.4)]);
        const t = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.055, 16), glassT); scene.add(t);
        for (const u of [0.02, 0.35, 0.7]) { const p = curve.getPoint(u); const r = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 20), brass); r.position.copy(p); r.lookAt(p.clone().add(curve.getTangent(u))); scene.add(r); }
        const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.1, 6, 12), M('#b8925a', 0.3, 1)); cap.userData.live = true; scene.add(cap); caps.push([cap, curve, Math.random()]);
        cyl(0.09, 0.12, brass, tx, 0.98, tz, scene, 20); }
      updates.push((now, dt) => { for (const c of caps) { c[2] = (c[2] + (dt || 0.016) * 0.35) % 1; c[0].position.copy(c[1].getPoint(c[2])); c[0].lookAt(c[0].position.clone().add(c[1].getTangent(c[2]))); c[0].rotateX(Math.PI / 2); } });
      // mail carts: canvas bins on brass frames, casters
      for (const [mx, mz, ry] of [[x0 + 1.0, z1 - 1.2, 0.3], [x1 - 0.7, z0 + 0.9, -0.2]]) { const g = new THREE.Group(); g.position.set(mx, 0, mz); g.rotation.y = ry; scene.add(g);
        box(0.9, 0.55, 0.55, M('#c9b48c', 0.95), 0, 0.55, 0, g); for (const s of [-1, 1]) for (const t of [-1, 1]) { box(0.025, 0.85, 0.025, brass, s * 0.44, 0.47, t * 0.27, g); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.025, 14), mat.black); w.rotation.x = Math.PI / 2; w.position.set(s * 0.4, 0.04, t * 0.25); g.add(w); }
        for (let i = 0; i < 5; i++) box(0.24, 0.16, 0.03, i % 2 ? env : env2, -0.3 + i * 0.15, 0.85, ((i * 17) % 3 - 1) * 0.1, g, false); }
      // the vintage letter scale, on the first table
      { const sx = cx + 0.1, sz = cz - 1.2; cyl(0.1, 0.03, brass, sx, 0.96, sz, scene, 24); cyl(0.012, 0.18, brass, sx, 1.06, sz, scene, 8); cyl(0.08, 0.012, brass, sx, 1.16, sz, scene, 24); const d = cyl(0.07, 0.015, M('#f3ecdc', 0.6), sx, 1.06, sz - 0.03, scene, 24); d.rotation.x = Math.PI / 2; }
      lamp(cx, cz, '#ffe2bf', 3, 7, 2.9); lamp(cx, cz, '#7FB3FF', 1.2, 5, 2.4);
    }
  }

  // ---------- Arc's command desk: a crafted walnut crescent with a marble top and inset screens, and a round
  // walnut-and-brass holo table with a glass top under the Reactor ----------
  { const CZ = -0.3;
    const sector = (ri, ro, a0, a1, depth, m, y, bevel = 0.012) => {
      const sh = new THREE.Shape(); const N = 64;
      for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N; const p = [ro * Math.cos(a), -ro * Math.sin(a)]; i ? sh.lineTo(...p) : sh.moveTo(...p); }
      for (let i = N; i >= 0; i--) { const a = a0 + (a1 - a0) * i / N; sh.lineTo(ri * Math.cos(a), -ri * Math.sin(a)); }
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 64 });
      g.rotateX(-Math.PI / 2); const m2 = new THREE.Mesh(g, m); m2.position.set(0, y, CZ); m2.castShadow = true; m2.receiveShadow = true; scene.add(m2); return m2; };
    const A0 = 0.32, A1 = Math.PI - 0.32, RI = 2.4, RO = 2.95;
    const deskWood = walnut(0.9, 0.9);
    sector(RI + 0.06, RO - 0.04, A0 + 0.01, A1 - 0.01, 0.06, darkBronze, 0.0, 0);                 // recessed bronze plinth
    sector(RI, RO, A0, A1, 0.86, deskWood, 0.07);                                                  // walnut body
    sector(RO - 0.012, RO + 0.004, A0, A1, 0.03, brass, 0.48, 0);                                  // brass reveal line round the outside
    sector(RI - 0.04, RO + 0.05, A0 - 0.02, A1 + 0.02, 0.045, mat.marble, 0.94, 0.008);           // marble top, a touch proud
    // glass ends with brass caps, so the crescent reads as a piece of furniture
    for (const a of [A0 - 0.02, A1 + 0.02]) { const x = Math.cos(a) * (RI + RO) / 2, z = CZ + Math.sin(a) * (RI + RO) / 2; const e = box(0.62, 0.02, 0.05, brass, x, 0.985, z, scene, false); e.rotation.y = -a + Math.PI / 2; }
    // inset screens along the top, tilted toward the Reactor
    const deskUI = (k) => canvas(512, 256, (g, w, h) => { g.fillStyle = '#060b12'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(127,214,255,.5)'; g.lineWidth = 1; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#7fd6ff'; g.font = '500 18px "Helvetica Neue", Helvetica'; g.fillText(['CALENDAR', 'NEEDS YOU', 'CREW'][k], 20, 34);
      for (let i = 0; i < 5; i++) { g.globalAlpha = 0.2; g.fillRect(20, 58 + i * 36, w - 40, 22); g.globalAlpha = 0.85; g.fillRect(20, 58 + i * 36, 6, 22); g.globalAlpha = 0.6; g.font = '14px Menlo, monospace'; g.fillText(['09:00  Doc / Carly', '10:30  Mira / receipts', '13:00  Ace / Amour', '15:00  Castle / quote', '17:30  Buck / range'][(i + k) % 5], 36, 74 + i * 36); } g.globalAlpha = 1; });
    for (const [a, k] of [[1.05, 0], [Math.PI / 2, 1], [Math.PI - 1.05, 2]]) {
      const r = (RI + RO) / 2 - 0.05, x = Math.cos(a) * r, z = CZ + Math.sin(a) * r;
      const g = new THREE.Group(); g.position.set(x, 0.99, z); g.rotation.y = -a - Math.PI / 2; scene.add(g);
      const sm = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: deskUI(k), emissiveIntensity: 1.0, roughness: 0.15 });
      const back = box(0.66, 0.36, 0.025, darkBronze, 0, 0.17, 0, g); back.rotation.x = -0.35;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.32), sm); scr.position.set(0, 0.17, 0.014); scr.rotation.x = -0.35; scr.position.applyAxisAngle(new THREE.Vector3(1, 0, 0), 0); g.add(scr);
      const st = box(0.06, 0.04, 0.12, brass, 0, 0.02, -0.03, g, false);
    }
    // the holo table: a turned walnut drum with brass bands, a smoked glass top, a live ring display beneath the glass
    const prof = [[0, 0], [0.86, 0], [0.9, 0.05], [0.84, 0.09], [0.9, 0.74], [1.0, 0.8], [1.02, 0.82], [0, 0.82]].map(([r, y]) => new THREE.Vector2(r, y));
    const drum = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), walnut(7, 1)); drum.position.set(0, 0, CZ); drum.castShadow = drum.receiveShadow = true; scene.add(drum);
    for (const [r, y] of [[0.905, 0.07], [1.015, 0.815]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 128), brass); t.rotation.x = Math.PI / 2; t.position.set(0, y, CZ); scene.add(t); }
    const ringUI = canvas(1024, 1024, (g, w, h) => { const c = w / 2; g.translate(c, c); g.strokeStyle = '#7fd6ff'; g.fillStyle = '#7fd6ff';
      for (const [r, lw, al] of [[470, 2, 0.8], [430, 1, 0.4], [300, 1, 0.4], [210, 3, 0.9]]) { g.globalAlpha = al; g.lineWidth = lw; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
      for (let i = 0; i < 120; i++) { const a = i / 120 * 6.283; g.globalAlpha = i % 10 ? 0.35 : 0.9; g.lineWidth = i % 10 ? 1 : 3; g.beginPath(); g.moveTo(Math.cos(a) * 440, Math.sin(a) * 440); g.lineTo(Math.cos(a) * (i % 10 ? 458 : 468), Math.sin(a) * (i % 10 ? 458 : 468)); g.stroke(); }
      const names = ['MIRA', 'DOC', 'VALK', 'ACE', 'ELA', 'CASTLE', 'ROOK', 'BUCK', 'DOKI', 'WARDEN', 'ECHO'];
      g.font = '600 26px "Helvetica Neue", Helvetica'; g.textAlign = 'center';
      names.forEach((n, i) => { const a = i / names.length * 6.283 - 1.57; g.save(); g.rotate(a + 1.57); g.globalAlpha = 0.85; g.fillText(n, 0, -360); g.globalAlpha = 0.5; g.fillRect(-30, -338, 60 * (0.3 + rnd() * 0.7), 4); g.restore(); });
      g.globalAlpha = 0.12; g.beginPath(); g.arc(0, 0, 470, 0, 7); g.fill(); });
    const disp = new THREE.Mesh(new THREE.CircleGeometry(0.96, 96), new THREE.MeshBasicMaterial({ map: ringUI, transparent: true, color: new THREE.Color(1.1, 1.1, 1.1), blending: THREE.AdditiveBlending, depthWrite: false }));
    disp.rotation.x = -Math.PI / 2; disp.position.set(0, 0.826, CZ); disp.userData.live = true; scene.add(disp);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.025, 96), new THREE.MeshPhysicalMaterial({ color: '#1a2228', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.35, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5 }));
    top.position.set(0, 0.845, CZ); scene.add(top);
    updates.push((now) => { disp.rotation.z = now / 30000; });
    // Arc's own monitor: a slim glass screen rising from the table's near edge, facing where he stands
    if (monitors?.chief) { const m = monitors.chief; m.position.set(0, 1.12, CZ + 0.82); m.scale.set(0.62, 0.62, 0.5); m.rotation.set(-0.25, Math.PI, 0); const st = box(0.03, 0.22, 0.03, brass, 0, 0.95, CZ + 0.84, scene, false); }
  }

  // ---------- Arc's command centre: holo panels floating around the desk ----------
  for (const [x, z, k] of [[-1.9, 0.8, 0], [1.9, 0.8, 1], [0, 3.2, 2]]) { const p = picture(holoUI(k), 1.25, 0.78, x, 1.95, z, 0, 'holo', null); p.lookAt(0, 1.95, 1.15); if (k === 2) p.lookAt(0, 1.95, -3); }

  // ---------- walls of art, bookshelves in the commons ----------
  art(-W / 2 + 0.17, 2.0, 5.6, Math.PI / 2, 2.4, 1.6, 4); art(-W / 2 + 0.17, 2.0, 9.4, Math.PI / 2, 1.6, 2.0, 2);
  bookshelf(-W / 2 + 0.35, -9.3, Math.PI / 2);   // the corner beyond it is the dogs' den

  const tick = (now, dt) => {
    if (!started) { started = true; afterFirst.forEach((f) => f()); pump(); }
    if (shadowT) { shadowT = 0; renderer.shadowMap.needsUpdate = true; }
    for (const u of updates) u(now, dt);
  };
  tick.shadowDirty = shadowDirty;

  // ---------- light pool: the building has ~80 practical lamps; a shader that loops over all of them every pixel is
  // what made the Bunker crawl. Every lamp stays in the scene as a "source" (hidden, so it costs nothing), and a fixed
  // pool of 10 point lights and 4 spots is handed each 250 ms to the sources that matter most for the current view.
  const hp = new URLSearchParams(location.hash.slice(1));
  const NP = Number(hp.get('np') || (Q === 'low' ? 4 : 8)), NS = Number(hp.get('ns') || (Q === 'low' ? 1 : 3)), pts = [], spots = [], src = [], sSrc = [];
  for (let i = 0; i < NP; i++) { const l = new THREE.PointLight('#fff', 0, 1, 1.7); l.userData.pool = true; scene.add(l); pts.push({ l, s: null }); }
  for (let i = 0; i < NS; i++) { const l = new THREE.SpotLight('#fff', 0, 1, 1, 0.8, 1.5); l.userData.pool = true; scene.add(l, l.target); spots.push({ l, s: null }); }
  const v = new THREE.Vector3(), focus = new THREE.Vector3(), dir = new THREE.Vector3();
  let scanAt = 0, assignAt = 0;
  function scan() { scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight) && !o.userData.pool && !o.userData.pooled) { o.userData.pooled = true; o.visible = false; (o.isSpotLight ? sSrc : src).push(o); } }); }
  scan();   // lamps made so far, before anything is drawn
  // Each slot keeps its lamp while it still matters (hysteresis) and changes lamp with a quick fade out and in,
  // so walls never flash as the camera pans.
  function assign(list, pool) {
    camera.getWorldDirection(dir); const t = dir.y < -0.05 ? Math.min(30, (camera.position.y - 1) / -dir.y) : 10;
    focus.copy(camera.position).addScaledVector(dir, Math.max(4, t * 0.7));
    const score = new Map(list.map((o) => { o.getWorldPosition(v); const r = Math.max(4, o.distance || 10); const d = Math.min(v.distanceTo(focus), v.distanceTo(camera.position) + 2); return [o, (o.intensity + 0.5) * r * r / (d * d + 6)]; }));
    const held = new Set(pool.map((p) => p.next || p.s).filter(Boolean));
    const cand = [...score.entries()].filter(([o]) => !held.has(o)).sort((a, b) => b[1] - a[1]);
    const weakest = pool.map((p) => [p, p.next || p.s ? score.get(p.next || p.s) || 0 : -1]).sort((a, b) => a[1] - b[1]);
    for (const [p, sc] of weakest) { const c = cand[0]; if (!c) break; if (sc < 0 || c[1] > sc * 1.6 + 0.05) { p.next = c[0]; cand.shift(); } else break; }
  }
  function copy(p, dt) {
    const l = p.l;
    if (p.next && p.next !== p.s) { p.k = Math.max(0, (p.k || 0) - dt * 3.5); if (p.k <= 0) { p.s = p.next; p.next = null; } }
    else { p.next = null; p.k = Math.min(1, (p.k || 0) + dt * 2.5); }
    const o = p.s; if (!o) { l.intensity = 0; return; } o.getWorldPosition(l.position); l.color.copy(o.color); l.intensity = o.intensity * p.k * p.k; l.distance = o.distance; l.decay = o.decay;
    if (l.isSpotLight) { l.angle = o.angle; l.penumbra = o.penumbra; o.target.getWorldPosition(l.target.position); l.target.updateMatrixWorld(); } }
  updates.push((now, dt) => {
    if (now > scanAt) { scanAt = now + 2000; scan(); }
    if (now > assignAt) { assignAt = now + 300; assign(src, pts); assign(sSrc, spots); }
    const d = Math.min(dt || 0.016, 0.1); for (const p of pts) copy(p, d); for (const p of spots) copy(p, d);
  });

  // ---------- merge the static room: thousands of little boxes (pigeonholes, shelves, trims, books, legs) become one
  // mesh per material. Animated, picked, swapped or see-through things are left as they are.
  tick.freeze = (keepList = [], onlyFurniture = false) => {
    const keep = new Set(keepList.filter(Boolean)); scene.updateMatrixWorld(true);
    const mkey = new Map(), canon = new Map();
    const mk = (m) => { if (mkey.has(m)) return mkey.get(m);
      const t = (x) => (x ? x.source.uuid + x.repeat.x.toFixed(3) + x.repeat.y.toFixed(3) + x.offset.x.toFixed(3) : '-');
      const k = [m.type, m.color?.getHexString(), m.emissive?.getHexString(), m.emissiveIntensity, m.roughness, m.metalness, m.side, m.vertexColors, t(m.map), t(m.normalMap), t(m.roughnessMap), t(m.emissiveMap), m.customProgramCacheKey ? m.customProgramCacheKey() : '', m.envMapIntensity, m.clearcoat, m.transmission].join('|');
      mkey.set(m, k); if (!canon.has(k)) canon.set(k, m); return k; };
    const groups = new Map(); let n0 = 0;
    const blocked = (o) => { let fur = false; for (let p = o; p && p !== scene; p = p.parent) { if (!p.visible || keep.has(p) || p.userData.live || p.userData.agent || p.userData.cutaway) return true; if (p.userData.furniture) fur = true; } return onlyFurniture && !fur; };
    scene.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.children.length || Array.isArray(o.material)) return;
      const m = o.material; if (m.transparent || m.isShaderMaterial || m.isMeshBasicMaterial && m.blending !== THREE.NormalBlending) return;
      if (blocked(o)) return;
      const g = o.geometry; if (!g.attributes.position || !g.attributes.normal) return;
      const sig = Object.keys(g.attributes).sort().join(',') + (g.index ? 'i' : 'n') + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
      const key = mk(m) + '#' + sig; (groups.get(key) || groups.set(key, []).get(key)).push(o); n0++;
    });
    let n1 = 0;
    for (const [key, list] of groups) {
      if (list.length < 2) { n1++; continue; }
      // compressed models store positions/normals/uvs as quantized ints (meshopt): expand to plain floats before baking transforms
      const plain = (at) => { const n = at.count, sz = at.itemSize, f = new Float32Array(n * sz); for (let i = 0; i < n; i++) for (let c = 0; c < sz; c++) f[i * sz + c] = at.getComponent ? at.getComponent(i, c) : [at.getX(i), at.getY(i), at.getZ(i), at.getW(i)][c]; return new THREE.BufferAttribute(f, sz); };
      const geos = list.map((o) => { const g0 = o.geometry, g = new THREE.BufferGeometry(); if (g0.index) g.setIndex(Array.from(g0.index.array));
        for (const k of ['position', 'normal', 'uv', 'color']) { const at = g0.attributes[k]; if (at) g.setAttribute(k, plain(at)); }
        g.applyMatrix4(o.matrixWorld); return g; });
      const merged = BufferGeometryUtils.mergeGeometries(geos, false); geos.forEach((g) => g.dispose());
      if (!merged) { n1 += list.length; continue; }
      const mesh = new THREE.Mesh(merged, canon.get(key.split('#')[0])); mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; mesh.matrixAutoUpdate = false; mesh.userData.mergedFrom = list.map((o) => o.uuid); scene.add(mesh); n1++;
      for (const o of list) o.parent.remove(o);
    }
    shadowDirty();
    return { before: n0, after: n1 };
  };
  return tick;
}
