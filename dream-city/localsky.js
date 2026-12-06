/* Dream City local sky: the city matches the player's real clock and weather.
   Time of day comes from the device clock (sunrise/sunset from the weather service when we have them).
   Weather comes from Open-Meteo (free, no key) for the player's rough location (IP-based city level, no prompt).
   Falls back to clock-only + clear skies if anything is blocked. Nothing is stored or sent anywhere except that lookup. */
import { THREE } from '../games/citykit/citykit.js?v=41';
const C = (h) => new THREE.Color(h);
const DAY = { top: C('#4f9ee0'), hor: C('#dff0f8'), fog: C('#cfe6f2') }, DUSK = { top: C('#5a5aa8'), hor: C('#ffb27a'), fog: C('#e7b79a') }, NIGHT = { top: C('#04061a'), hor: C('#151a3d'), fog: C('#0b1030') };
const OVER = { top: C('#8b97a3'), hor: C('#c4ccd2'), fog: C('#b9c1c7') }, STORM = { top: C('#4a5260'), hor: C('#7b838d'), fog: C('#6d757f') };
const mix3 = (a, b, k) => ({ top: a.top.clone().lerp(b.top, k), hor: a.hor.clone().lerp(b.hor, k), fog: a.fog.clone().lerp(b.fog, k) });
const DESC = (c) => c === 0 ? 'clear' : c <= 2 ? 'partly cloudy' : c === 3 ? 'overcast' : c === 45 || c === 48 ? 'foggy' : c >= 51 && c <= 57 ? 'drizzle' : c >= 61 && c <= 67 || c >= 80 && c <= 82 ? 'rain' : c >= 71 && c <= 77 || c === 85 || c === 86 ? 'snow' : c >= 95 ? 'thunderstorms' : 'clear';
export function initLocalSky({ scene, RR, camera, toast }) {
  const sky = scene.children.find((o) => o.isMesh && o.material && o.material.isShaderMaterial && o.material.uniforms && o.material.uniforms.sunDir);
  const hemi = scene.children.find((o) => o.isHemisphereLight), sun = RR.sun;
  const W = { code: 0, cloud: 0, temp: null, wind: 0, rise: 6.5, set: 18.5, got: false, place: '' };
  let nightK = 0, sd = new THREE.Vector3(0.5, 0.75, 0.25), baseFar = 0, lastFar = 0, k = { rain: 0, snow: 0, fog: 0, dark: 0 }, pw = null, tick = 0, announced = false;
  // rain + snow particles that follow the camera
  const N = 900, rg = new THREE.BufferGeometry(), rp = new Float32Array(N * 6); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#cfe0ee', transparent: true, opacity: 0.55, fog: false, depthWrite: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const sg = new THREE.BufferGeometry(), sp = new Float32Array(N * 3); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.13, transparent: true, opacity: 0.9, fog: false, depthWrite: false })); snow.frustumCulled = false; snow.visible = false; scene.add(snow);
  const seed = (a, n, s) => { for (let i = 0; i < n; i++) { a[i * s] = (Math.random() - 0.5) * 50; a[i * s + 1] = Math.random() * 22; a[i * s + 2] = (Math.random() - 0.5) * 50; } };
  for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 50, y = Math.random() * 22, z = (Math.random() - 0.5) * 50; rp.set([x, y, z, x - 0.05, y - 0.7, z], i * 6); } seed(sp, N, 3);
  async function fetchWeather() {
    try {
      let lat, lon;
      try { const g = await (await fetch('https://get.geojs.io/v1/ip/geo.json')).json(); lat = +g.latitude; lon = +g.longitude; W.place = g.city || ''; } catch (e) { }
      if (!isFinite(lat)) return;
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m&daily=sunrise,sunset&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=1`;
      const j = await (await fetch(u)).json(), c = j.current; if (!c) return;
      W.code = c.weather_code; W.cloud = c.cloud_cover; W.temp = c.temperature_2m; W.wind = c.wind_speed_10m; W.got = true;
      const hm = (s) => { const m = /T(\d+):(\d+)/.exec(s || ''); return m ? +m[1] + +m[2] / 60 : null; };
      const r = hm(j.daily && j.daily.sunrise && j.daily.sunrise[0]), s = hm(j.daily && j.daily.sunset && j.daily.sunset[0]); if (r != null && s != null) { W.rise = r; W.set = s; }
    } catch (e) { }
  }
  fetchWeather(); setInterval(fetchWeather, 15 * 60 * 1000);
  /* weather mode: 'live' (your real weather), 'dynamic' (the city cycles clear/cloudy/rain/storm/fog), or fixed */
  let MODE = 'live', dyn = { code: 0, t: 0 }, wetK = 0, flash = 0, nextBolt = 8, onThunder = null;
  const FIXED = { clear: 0, cloudy: 3, rain: 63, storm: 95, fog: 45 };
  function dynamicCode(dt) { dyn.t -= dt; if (dyn.t <= 0) { const r = Math.random(); dyn.code = r < .38 ? 0 : r < .62 ? 3 : r < .82 ? 63 : r < .94 ? 95 : 45; dyn.t = 180 + Math.random() * 240; } return dyn.code; }
  function apply(dt, cx, cz, env = {}) {
    const d = new Date(), h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600, dayLen = Math.max(6, W.set - W.rise);
    const ph = (h - W.rise) / dayLen; // 0 sunrise .. 1 sunset
    const el = ph >= 0 && ph <= 1 ? Math.sin(ph * Math.PI) : -Math.min(1, ((ph < 0 ? -ph : ph - 1) * dayLen) / 2.5) * 0.35;   // sun height -.35..1
    const dayK = (nightK = 1 - THREE.MathUtils.smoothstep(el, -0.08, 0.35), 1 - nightK), duskK = 1 - Math.min(1, Math.abs(el - 0.02) / 0.22);
    let col = mix3(NIGHT, DAY, dayK); if (duskK > 0) col = mix3(col, DUSK, duskK * 0.9);
    const code = MODE === 'live' ? W.code : MODE === 'dynamic' ? dynamicCode(dt) : FIXED[MODE], cloudy = MODE === 'live' ? Math.min(1, W.cloud / 100) : code === 0 ? .1 : code === 3 ? .85 : 1, wet = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95, snowy = (code >= 71 && code <= 77) || code === 85 || code === 86, fogy = code === 45 || code === 48, storm = code >= 95;
    const grey = Math.max(cloudy * 0.8, wet ? 0.9 : 0, snowy ? 0.85 : 0, fogy ? 0.9 : 0);
    col = mix3(col, mix3(OVER, STORM, storm ? 1 : wet ? 0.35 : 0), grey * (0.35 + 0.65 * dayK)); if (grey > 0) { const dim = 1 - 0.55 * (1 - dayK); col.top.multiplyScalar(dim); col.hor.multiplyScalar(dim); col.fog.multiplyScalar(dim); }
    if (sky) { sky.material.uniforms.top.value.copy(col.top); sky.material.uniforms.hor.value.copy(col.hor); sky.material.uniforms.sunDir.value.copy(sd).normalize(); sky.visible = true; }
    scene.background && scene.background.copy(col.hor); if (scene.fog) { scene.fog.color.copy(col.fog); if (scene.fog.far !== lastFar) baseFar = scene.fog.far; const fk = fogy ? 0.22 : wet || snowy ? 0.55 : 1 - cloudy * .20; pw = pw === null ? fk : pw + (fk - pw) * Math.min(1, dt * 0.8); scene.fog.far = baseFar * (pw || fk); scene.fog.near = scene.fog.far * (fogy ? 0.05 : 0.35 - cloudy * .10); lastFar = scene.fog.far; }
    // light: sun by day, cool moon glow at night, dimmer under cloud
    const sunI = 2.4 * dayK * (1 - 0.65 * grey), moon = (1 - dayK) * 0.5;
    if (sun) { sun.intensity = Math.max(sunI, moon); sun.color.set(dayK > 0.3 ? (duskK > 0.3 ? '#ffb27a' : '#fff2dc') : '#9db4ff'); }
    if (hemi) { hemi.intensity = 0.62 + 0.65 * dayK * (1 - 0.2 * grey); hemi.color.copy(col.hor).lerp(new THREE.Color('#ffffff'), 0.3); }
    // thunderstorms: lightning lights up the whole city, thunder follows a moment later
    if (storm) { nextBolt -= dt; if (nextBolt <= 0) { nextBolt = 6 + Math.random() * 10; flash = 1; const far = Math.random(); if (onThunder) onThunder(0.6 + far * 2.6, 1 - far * .6); } }
    if (flash > 0) { const f = flash > .7 || (flash > .35 && flash < .5) ? 1 : 0; if (hemi) hemi.intensity += 3.2 * f; if (sky) { sky.material.uniforms.top.value.lerp(new THREE.Color('#dfe6ff'), .7 * f); sky.material.uniforms.hor.value.lerp(new THREE.Color('#c9d3ff'), .6 * f); } flash -= dt * 2.4; }
    // streets get wet in rain and dry off slowly after
    wetK += ((wet ? 1 : 0) - wetK) * Math.min(1, dt * (wet ? 0.06 : 0.015));
    const az = ph * Math.PI, sy = Math.max(0.18, el), moonDir = el < 0.0;
    sd.set(Math.cos(az) * 0.8 * (moonDir ? -1 : 1), sy, 0.35).normalize();
    if (sun) { sun.position.copy(sun.target.position).addScaledVector(sd, 200); }
    k.rain = wet ? 1 : 0; k.snow = snowy ? 1 : 0;
    // no weather indoors: hide it while you're inside, and never spawn drops over a roof
    const indoor = !!env.indoor, cov = env.covered;
    rain.visible = !!k.rain && !indoor; snow.visible = !!k.snow && !indoor;
    rain.position.set(cx, 0, cz); snow.position.set(cx, 0, cz);
    if (k.rain) { const a = rg.attributes.position.array, v = (storm ? 38 : 28) * dt, wx = Math.min(8, W.wind) * 0.04 * dt * 10; for (let i = 0; i < N; i++) { for (let j = 0; j < 2; j++) { const o = i * 6 + j * 3; a[o + 1] -= v; a[o] -= wx * 0.3; } if (a[i * 6 + 1] < 0) { const x = (Math.random() - 0.5) * 50, z = (Math.random() - 0.5) * 50, y = cov && cov(cx + x, cz + z) ? -60 : 18 + Math.random() * 6; a.set([x, y, z, x - 0.05 - wx * 0.02, y - 0.7, z], i * 6); } } rg.attributes.position.needsUpdate = true; }
    if (k.snow) { const a = sg.attributes.position.array, t = performance.now() / 1000; for (let i = 0; i < N; i++) { a[i * 3 + 1] -= 2.2 * dt; a[i * 3] += Math.sin(t + i) * 0.4 * dt; if (a[i * 3 + 1] < 0) { a[i * 3] = (Math.random() - 0.5) * 50; a[i * 3 + 2] = (Math.random() - 0.5) * 50; a[i * 3 + 1] = cov && cov(cx + a[i * 3], cz + a[i * 3 + 2]) ? -60 : 20 + Math.random() * 4; } } sg.attributes.position.needsUpdate = true; }
    if (!announced && W.got && toast) { announced = true; toast(`Dream City matches your sky: ${Math.round(W.temp)}°F, ${DESC(W.code)}${W.place ? ' in ' + W.place : ''}`, 3800); }
  }
  return { setMode(m) { MODE = m; dyn.t = 0; nextBolt = 3; }, get mode() { return MODE; }, set onThunder(f) { onThunder = f; }, get wet() { return wetK; }, get raining() { return !!k.rain; }, get storm() { return (MODE === 'live' ? W.code : MODE === 'dynamic' ? dyn.code : FIXED[MODE]) >= 95; }, update(dt, cx, cz, env = {}) { try { apply(Math.min(dt, 0.1), cx, cz, env); } catch (e) { } }, weather: W, get night() { return nightK; } };
}
