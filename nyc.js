// The view from the penthouse: a Manhattan skyline round the building, under a sky that follows the real sun over
// Edmonton (Hussain, Dec 30 2026: "follows the real time"). Everything is generated here, nothing is downloaded.
// Towers are one InstancedMesh; their windows are drawn in the shader from world position, so they cost nothing per
// window and light up as the sun goes down. Our floor (y = 0) sits ~220 m up, so most roofs are below the sill and a
// few landmarks rise above it. #tod=HH (0 to 24) pins the hour for checking a look.
import * as THREE from 'three';

const LAT = 53.55, LON = -113.49;   // Edmonton
// the sun's elevation in degrees for a moment, by the usual approximation (good to a degree or so)
export function sunElevation(date = new Date()) {
  const n = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5;
  const decl = -23.44 * Math.cos((2 * Math.PI / 365) * (n + 10)) * Math.PI / 180;
  const solarH = date.getUTCHours() + date.getUTCMinutes() / 60 + LON / 15;   // local solar time, hours
  const ha = (solarH - 12) * 15 * Math.PI / 180, la = LAT * Math.PI / 180;
  return Math.asin(Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos(ha)) * 180 / Math.PI;
}
// a sun elevation for a pinned hour: a mid-winter day shape (sunrise ~8:50, sunset ~16:20), so #tod shows what the
// real clock will
function pinnedElevation(h) { const noon = 12.55, half = 3.75; return h > noon - half - 3 && h < noon + half + 3 ? 14 * Math.cos((h - noon) / half * Math.PI / 2) : -30; }

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mixC = (a, b, t) => a.clone().lerp(b, t);

export function buildCity({ scene, renderer, sun, hemi, hash, W = 48, D = 32 }) {
  const FLOOR = -300;   // street level, metres below our floor
  const rnd = (() => { let s = 20261230; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();

  // ---------- the sky: a big dome, gradient by height, a sun glow, stars at night ----------
  const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0.6, 0.1, -0.8).normalize() }, night: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, mid, hor, glow, sunDir; uniform float night; varying vec3 vD;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
      void main(){ float y = vD.y; vec3 c = y > 0.18 ? mix(mid, top, smoothstep(0.18, 0.75, y)) : mix(hor, mid, smoothstep(-0.05, 0.18, y));
        float s = max(dot(vD, sunDir), 0.0); c += glow * (pow(s, 8.0) * 0.6 + pow(s, 600.0) * 3.0);
        if (night > 0.01 && y > 0.05) { vec3 q = floor(vD * 420.0); float st = step(0.9975, h(q)); c += vec3(st) * night * smoothstep(0.05, 0.3, y) * (0.5 + 0.5 * h(q + 3.1)); }
        gl_FragColor = vec4(c, 1.0); }` }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  scene.background = null;

  // ---------- the towers ----------
  // the city sits all round us except right under the building; denser and taller toward "Midtown" behind the back glass
  const boxes = [];
  const add = (x, z, w, d, h, c) => boxes.push({ x, z, w, d, h, c });
  const clear = (x, z) => Math.abs(x) < W / 2 + 30 && Math.abs(z) < D / 2 + 30;
  for (let i = 0; i < 2600 && boxes.length < 1700; i++) {
    const a = rnd() * Math.PI * 2, r = 130 + Math.pow(rnd(), 0.8) * 1250, x = Math.sin(a) * r, z = -Math.cos(a) * r;
    if (clear(x, z)) continue;
    if (x > 300 && x < 560 && z > -1400 && z < 600) continue;     // the river to the east
    if (x > -420 && x < -260 && z > -1300 && z < -760) continue;  // the park, far back left
    const mid = Math.exp(-((x + 60) ** 2 + (z + 700) ** 2) / (2 * 330 * 330));   // Midtown: a peak well behind us
    const near = Math.min(1, (r - 130) / 500);   // close by, roofs stay well under our floor so we look out over them
    const h = (35 + rnd() * 75) * (0.55 + 0.45 * near) + mid * (40 + rnd() * 175) * near + (rnd() < 0.04 ? 70 * near : 0);
    const w = 14 + rnd() * 26, d = 14 + rnd() * 26;
    const tone = rnd(); const c = tone < 0.3 ? [0.29, 0.27, 0.26] : tone < 0.55 ? [0.17, 0.19, 0.23] : tone < 0.72 ? [0.19, 0.25, 0.32] : tone < 0.88 ? [0.38, 0.33, 0.28] : [0.11, 0.12, 0.15];
    add(x, z, w, d, h, c);
    if (rnd() < 0.35) add(x + (rnd() - 0.5) * w * 0.3, z + (rnd() - 0.5) * d * 0.3, w * 0.6, d * 0.6, h + 8 + rnd() * 30, c);   // a setback on top
  }
  // landmarks: a stepped Art Deco tower with a mast, a crowned one, and a tall tapered one far off
  const deco = [[-110, -620], [210, -820]];
  for (const [x, z] of deco) { add(x, z, 56, 42, 330, [0.46, 0.42, 0.37]); add(x, z, 40, 30, 400, [0.46, 0.42, 0.37]); add(x, z, 26, 20, 450, [0.46, 0.42, 0.37]); add(x, z, 14, 12, 480, [0.5, 0.46, 0.41]); }
  add(-560, -1050, 60, 60, 460, [0.18, 0.22, 0.28]); add(-560, -1050, 40, 40, 600, [0.18, 0.22, 0.28]);

  // our own tower, under the penthouse floor
  add(0, 0, W + 1, D + 1, -FLOOR - 0.25, [0.2, 0.22, 0.25]);
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const night = { value: 0 }, litK = { value: 0.5 }, dayU = { value: 1 };
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0.1, envMapIntensity: 0.12 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = night; sh.uniforms.uLit = litK; sh.uniforms.uDay = dayU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec2 vSeed;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vec4 wpp = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vWP = wpp.xyz; vWN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal); vSeed = instanceMatrix[3].xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; varying vec2 vSeed; uniform float uNight; uniform float uLit; uniform float uDay;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      diffuseColor.rgb *= 0.12 + 0.88 * uDay;
      { vec3 n = normalize(vWN);
        if (abs(n.y) < 0.5) {
          float hc = abs(n.x) > abs(n.z) ? vWP.z : vWP.x;
          vec2 cell = floor(vec2(hc / 2.6, vWP.y / 3.7)); vec2 f = fract(vec2(hc / 2.6, vWP.y / 3.7));
          float win = step(0.16, f.x) * step(f.x, 0.84) * step(0.22, f.y) * step(f.y, 0.82);
          float on = step(1.0 - uLit, hh(cell + vSeed * 0.013));
          float dist = length(vWP - cameraPosition), fade = smoothstep(500.0, 1500.0, dist);
          float lit = mix(win * on, uLit * 0.14, fade);
          vec3 warm = mix(vec3(1.0, 0.78, 0.48), vec3(0.75, 0.85, 1.0), step(0.82, hh(cell * 1.7 + vSeed)));
          totalEmissiveRadiance += warm * lit * uNight * 1.6;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.26, 0.33), mix(win, 0.45, fade) * (1.0 - uNight) * 0.6);
        } else diffuseColor.rgb *= 0.6;
      }`);
  };
  const im = new THREE.InstancedMesh(geo, mat, boxes.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  boxes.forEach((b, i) => { m4.makeScale(b.w, b.h, b.d); m4.setPosition(b.x, FLOOR, b.z); im.setMatrixAt(i, m4); col.setRGB(...b.c); im.setColorAt(i, col); });
  im.frustumCulled = false; scene.add(im);
  // masts and red beacons on the landmarks; streets and the river far below
  const beaconM = new THREE.MeshBasicMaterial({ color: '#ff3a2a', fog: false });
  for (const [x, z] of deco) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 2.5, 60, 8), new THREE.MeshStandardMaterial({ color: '#8a857c', metalness: 0.6, roughness: 0.4 })); m.position.set(x, FLOOR + 510, z); scene.add(m);
    const b = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), beaconM); b.position.set(x, FLOOR + 541, z); scene.add(b); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: '#1c1e22', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = FLOOR; scene.add(ground);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(260, 2400), new THREE.MeshStandardMaterial({ color: '#2a3a4a', roughness: 0.15, metalness: 0.6 }));
  river.rotation.x = -Math.PI / 2; river.position.set(430, FLOOR + 0.5, -400); scene.add(river);
  const park = new THREE.Mesh(new THREE.PlaneGeometry(160, 490), new THREE.MeshStandardMaterial({ color: '#2f4a2c', roughness: 1 }));
  park.rotation.x = -Math.PI / 2; park.position.set(-340, FLOOR + 0.4, -1030); scene.add(park);
  // street glow: a grid of faint warm lines on the ground, only at night
  const streetM = new THREE.MeshBasicMaterial({ color: '#ffb46a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  { const g = new THREE.BufferGeometry(), pts = []; for (let k = -1200; k <= 1200; k += 80) { pts.push(k, 0, -1400, k, 0, 1200); pts.push(-1400, 0, k, 1200, 0, k); } g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const ls = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ffb46a', transparent: true, opacity: 0, fog: true })); ls.position.y = FLOOR + 1; scene.add(ls); streetM.line = ls.material; }

  // ---------- light by the hour ----------
  const fog = new THREE.Fog('#9aa8bc', 300, 2300); scene.fog = fog;
  const C = (h) => new THREE.Color(h);
  const DAY = { top: C('#3d6fb8'), mid: C('#7fa6d8'), hor: C('#c9d6e3'), glow: C('#fff2d6'), fog: C('#b4c2d2') };
  const GOLD = { top: C('#2c3f6e'), mid: C('#c08a76'), hor: C('#f2a25c'), glow: C('#ffb067'), fog: C('#c89a80') };
  const NIGHT = { top: C('#04060d'), mid: C('#0b1224'), hor: C('#1d2640'), glow: C('#334466'), fog: C('#151b2c') };
  const sunBase = sun ? sun.intensity : 2.6, sunCol = sun ? sun.color.clone() : null, hemiBase = hemi ? hemi.intensity : 0.4;
  const pin = hash && hash.get('tod') != null ? parseFloat(hash.get('tod')) : null;
  // weather (app/weather.js): cloud 0..1 greys the sky and dims the sun, haze 0..1 pulls the fog in (snow, rain)
  const WXK = { cloud: 0, haze: 0 }, GREY = { top: C('#6b7480'), mid: C('#8c949e'), hor: C('#aab1b8'), glow: C('#c4c8cc'), fog: C('#9ea5ad') };
  function update() {
    const now = new Date(), e = pin != null ? pinnedElevation(pin) : sunElevation(now);
    const dayK = smooth(-2, 14, e), goldK = 1 - Math.abs(smooth(-8, 10, e) * 2 - 1), nightK = 1 - smooth(-10, 2, e);
    const pick = (k) => mixC(mixC(NIGHT[k], GOLD[k], smooth(-10, 0, e)), DAY[k], dayK);
    const gk = WXK.cloud * 0.75 * (1 - nightK * 0.7), gc = (k) => GREY[k].clone().multiplyScalar(0.25 + 0.75 * dayK);
    for (const k of ['top', 'mid', 'hor', 'glow']) skyU[k].value.copy(pick(k)).lerp(GOLD[k], goldK * 0.5 * (1 - WXK.cloud) * (k === 'hor' || k === 'glow' ? 1 : 0.4)).lerp(gc(k), gk);
    fog.color.copy(pick('fog')).lerp(GOLD.fog, goldK * 0.3 * (1 - WXK.cloud)).lerp(gc('fog'), gk);
    fog.near = 300 - 180 * WXK.haze; fog.far = 2300 - 900 * WXK.haze;
    skyU.sunDir.value.set(0.55, Math.sin(Math.max(e, -6) * Math.PI / 180) + 0.02, -0.83).normalize();
    skyU.night.value = nightK;
    night.value = 0.25 + 0.75 * nightK; dayU.value = 0.25 + 0.75 * smooth(-6, 8, e); litK.value = 0.08 + 0.5 * smooth(-4, 6, -e + 6);
    streetM.line.opacity = 0.35 * nightK;
    if (sun) { sun.intensity = sunBase * (0.15 + 0.85 * smooth(-4, 10, e)) * (1 - 0.65 * WXK.cloud); sun.color.copy(sunCol).lerp(C('#fff3e2'), dayK * 0.85).lerp(C('#8fa6d6'), nightK * 0.8); }
    if (hemi) hemi.intensity = hemiBase * (0.7 + 0.5 * dayK);
    renderer.toneMappingExposure = 1.0 + dayK * 0.05;
  }
  update(); setInterval(update, 60000);
  return { update, sunElevation, setWeather: (cloud, haze) => { WXK.cloud = cloud; WXK.haze = haze; update(); } };
}
