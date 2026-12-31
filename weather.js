// Weather outside the Bunker, from the real weather in Edmonton (Open-Meteo, no key, only the city's coordinates are sent).
// Snow or rain falls past the glass and on the terrace, the sky greys over when it's cloudy, the terrace and the dogs'
// grass turn white while there's snow on the ground, and the dogs stay in when it's bitter or wet.
// #wx=snow | rain | clear | cloud pins it for checking a look; #wx=off turns it off.
import * as THREE from 'three';

const URL_WX = 'https://api.open-meteo.com/v1/forecast?latitude=53.55&longitude=-113.49&current=temperature_2m,weather_code,cloud_cover,snowfall,rain,showers,wind_speed_10m,snow_depth&timezone=America%2FEdmonton';
// WMO weather codes: 71-77, 85-86 snow; 51-67, 80-82 rain or drizzle; 95+ storms
const kindOf = (code) => (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'snow' : (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95 ? 'rain' : 'dry';

export function startWeather({ scene, hash, W, D, city, low }) {
  const pin = hash.get('wx');
  const WX = { kind: 'dry', cloud: 0, temp: 0, snowGround: false, heavy: 0, wind: 0, ready: false };
  if (pin === 'off') return WX;

  // ---------- falling snow and rain: a big box round the building, nothing inside its walls ----------
  const N = low ? 1500 : 4500, X0 = -W / 2 - 28, X1 = W / 2 + 30, Z0 = -D / 2 - 26, Z1 = D / 2 + 32, Y0 = -14, Y1 = 14;
  const inside = (x, z) => x > -W / 2 - 0.3 && x < W / 2 + 0.3 && z > -D / 2 - 0.3 && z < D / 2 + 0.3;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  // flakes are drawn as solid (alpha-tested) points: the window glass uses transmission, which only shows solid things behind it
  // most flakes fall close to the glass, where you can see them; the rest fill the view further out
  const place = (i, top) => { let x, z; do { const r = Math.random() < 0.7 ? Math.pow(Math.random(), 1.6) * 12 : Math.random() * 28, a = Math.random() * 4;
      const sx = W / 2 + 0.4 + r, sz = D / 2 + 0.4 + r; if (a < 1) { x = sx; z = (Math.random() * 2 - 1) * sz; } else if (a < 2) { x = -sx; z = (Math.random() * 2 - 1) * sz; } else if (a < 3) { z = sz; x = (Math.random() * 2 - 1) * sx; } else { z = -sz; x = (Math.random() * 2 - 1) * sx; } } while (inside(x, z));
    pos[i * 3] = x; pos[i * 3 + 1] = top ? Y1 - Math.random() * 2 : Y0 + Math.random() * (Y1 - Y0); pos[i * 3 + 2] = z; seed[i] = Math.random(); };
  for (let i = 0; i < N; i++) place(i, false);
  const flake = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(cv); return t; })();
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const snowM = new THREE.PointsMaterial({ size: 0.2, map: flake, alphaTest: 0.35, transparent: false, color: '#f4f7fb' });
  const snow = new THREE.Points(snowGeo, snowM); snow.frustumCulled = false; snow.renderOrder = 5; snow.visible = false; snow.userData.noCollide = snow.userData.live = true; scene.add(snow);
  // rain: short streaks (two points each), drawn faint
  const rpos = new Float32Array(N * 6), rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
  const rainM = new THREE.LineBasicMaterial({ color: '#9aa6b4' });   // opaque so it shows through the glass (transmission only sees solid things)
  const rain = new THREE.LineSegments(rainGeo, rainM); rain.frustumCulled = false; rain.renderOrder = 5; rain.visible = false; rain.userData.noCollide = rain.userData.live = true; scene.add(rain);

  // ---------- snow on the ground: white over the terrace decks and the dogs' grass ----------
  const coverM = new THREE.MeshStandardMaterial({ color: '#f2f5f8', roughness: 0.92, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const cover = new THREE.Group(); cover.userData.noCollide = cover.userData.live = true; scene.add(cover);
  const pad = (w, d, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), coverM); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; m.userData.noCollide = m.userData.live = true; cover.add(m); };
  const FT = 6; pad(W, FT, 0, 0.012, D / 2 + FT / 2); pad(7, FT - 2, W / 2 + 3.6, 0.012, D / 2 + 2 + (FT - 2) / 2);
  WX.addGrass = (b) => pad(b[1] - b[0] + 1.4, b[3] - b[2] + 0.8, (b[0] + b[1]) / 2 + 0.3, 0.2, (b[2] + b[3]) / 2);
  let coverK = 0;

  function apply(cur) {
    const code = cur.weather_code ?? 0; let kind = kindOf(code);
    WX.temp = cur.temperature_2m ?? 0; WX.cloud = Math.min(1, (cur.cloud_cover ?? 0) / 100); WX.wind = (cur.wind_speed_10m ?? 0) / 3.6;
    WX.heavy = Math.min(1, kind === 'snow' ? (cur.snowfall ?? 0.2) / 1.2 + 0.35 : kind === 'rain' ? ((cur.rain ?? 0) + (cur.showers ?? 0)) / 3 + 0.3 : 0);
    WX.snowGround = (cur.snow_depth ?? 0) > 0.01 || kind === 'snow';
    if (pin === 'snow') { kind = 'snow'; WX.cloud = 0.85; WX.heavy = 0.7; WX.snowGround = true; WX.temp = -12; WX.wind = 3; }
    if (pin === 'rain') { kind = 'rain'; WX.cloud = 0.9; WX.heavy = 0.7; WX.snowGround = false; WX.temp = 8; WX.wind = 2; }
    if (pin === 'clear') { kind = 'dry'; WX.cloud = 0; WX.snowGround = false; WX.temp = 18; }
    if (pin === 'cloud') { kind = 'dry'; WX.cloud = 0.9; WX.snowGround = false; WX.temp = 4; }
    WX.kind = kind; WX.ready = true;
    snow.visible = kind === 'snow'; rain.visible = kind === 'rain';
    snowGeo.setDrawRange(0, Math.round(N * (0.35 + 0.65 * WX.heavy))); rainGeo.setDrawRange(0, Math.round(N * 2 * (0.35 + 0.65 * WX.heavy)));
    if (city && city.setWeather) city.setWeather(WX.cloud, kind === 'dry' ? WX.cloud * 0.15 : 0.35 + 0.45 * WX.heavy);
  }
  async function poll() {
    if (pin && pin !== 'live') { apply({}); return; }
    try { const r = await fetch(URL_WX); if (r.ok) apply((await r.json()).current || {}); } catch { /* keep the last weather */ }
    setTimeout(poll, 15 * 60e3);
  }
  poll();

  WX.step = (dt) => {
    coverK += ((WX.snowGround ? 1 : 0) - coverK) * Math.min(1, dt * 0.5); coverM.opacity = 0.92 * coverK; cover.visible = coverK > 0.01;
    if (snow.visible) { const n = snowGeo.drawRange.count, t = performance.now() / 1000, wx = WX.wind * 0.18;
      for (let i = 0; i < n; i++) { const s = seed[i], j = i * 3;
        pos[j + 1] -= dt * (0.7 + s * 0.6); pos[j] += dt * (wx + Math.sin(t * (0.6 + s) + s * 40) * 0.25); pos[j + 2] += dt * Math.cos(t * 0.5 + s * 30) * 0.15;
        if (pos[j + 1] < Y0 || inside(pos[j], pos[j + 2])) place(i, true); }
      snowGeo.attributes.position.needsUpdate = true; }
    if (rain.visible) { const n = rainGeo.drawRange.count / 2, wx = WX.wind * 0.4;
      for (let i = 0; i < n; i++) { const j = i * 3; pos[j + 1] -= dt * (9 + seed[i] * 3); pos[j] += dt * wx;
        if (pos[j + 1] < Y0 || inside(pos[j], pos[j + 2])) place(i, true);
        const k = i * 6; rpos[k] = pos[j]; rpos[k + 1] = pos[j + 1]; rpos[k + 2] = pos[j + 2]; rpos[k + 3] = pos[j] - wx * 0.05; rpos[k + 4] = pos[j + 1] + 0.35; rpos[k + 5] = pos[j + 2]; }
      rainGeo.attributes.position.needsUpdate = true; }
  };
  // the dogs go out only when it's not bitter, not pouring and not a blizzard
  WX.dogsOut = () => !WX.ready || (WX.temp > -15 && WX.kind !== 'rain' && !(WX.kind === 'snow' && WX.heavy > 0.75));
  return WX;
}
