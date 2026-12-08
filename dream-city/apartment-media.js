import { THREE } from '../games/citykit/citykit.js?v=46';

const CHANNELS = ['Dream City News', 'Night Run', 'Skyline Live'];

export function createApartmentMedia(stations, conditions) {
  let canvas, ctx, texture, screen, nextFrame = 0;

  function paint(channel, time) {
    const { clock, weather } = conditions();
    ctx.fillStyle = channel === 0 ? '#112942' : channel === 1 ? '#211833' : '#143b55';
    ctx.fillRect(0, 0, 256, 144);
    if (channel === 0) {
      ctx.fillStyle = '#25516a';
      for (let i = 0; i < 19; i++) {
        const h = 16 + (i * 29) % 39;
        ctx.fillRect(i * 14, 94 - h, 11, h);
      }
      ctx.fillStyle = '#d6f3ff';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText(clock, 15, 57);
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(weather + ' · Dream City', 15, 79);
      ctx.fillStyle = '#b8143e';
      ctx.fillRect(0, 102, 256, 24);
      ctx.fillStyle = '#fff';
      ctx.fillText('LOCAL WEATHER  •  DREAM CITY TAKEOVER     LOCAL WEATHER', 256 - (time * 33) % 458, 118);
    } else if (channel === 1) {
      ctx.fillStyle = '#111725';
      ctx.fillRect(0, 42, 256, 90);
      ctx.fillStyle = '#a0a0ad';
      for (let i = 0; i < 10; i++) ctx.fillRect(i * 30 - (time * 90) % 30, 84, 14, 2);
      for (const [i, color] of ['#ff375f', '#ffcb40', '#51cbff'].entries()) {
        const x = (time * (39 + i * 12) + i * 74) % 302 - 28, y = 55 + i * 24;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 27, 11);
        ctx.fillStyle = '#d2edf6';
        ctx.fillRect(x + 13, y + 2, 7, 7);
      }
    } else {
      ctx.fillStyle = '#ffe39b';
      ctx.beginPath();
      ctx.arc(176 + Math.sin(time * .16) * 29, 63, 14, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 17; i++) {
        const h = 21 + i * 19 % 51;
        ctx.fillStyle = i % 2 ? '#102538' : '#0b1c32';
        ctx.fillRect(i * 16, 132 - h, 13, h);
        ctx.fillStyle = '#ffe2a3';
        for (let wy = 137 - h; wy < 128; wy += 8) if ((i + wy + Math.floor(time)) % 4) ctx.fillRect(i * 16 + 4, wy, 4, 3);
      }
    }
    ctx.fillStyle = '#090f18';
    ctx.fillRect(0, 0, 256, 29);
    ctx.fillStyle = '#fcf4e9';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('DC' + (channel + 1) + '  /  ' + CHANNELS[channel].toUpperCase(), 12, 19);
    texture.needsUpdate = true;
  }

  function tick(unit, time) {
    const next = unit?.tv.on ? unit.tv.screen : null;
    if (next !== screen) {
      if (screen) {
        screen.material.map = null;
        screen.material.color.set('#101922');
        screen.material.needsUpdate = true;
      }
      screen = next;
      nextFrame = 0;
    }
    if (!screen) return;
    if (!texture) {
      canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 144;
      ctx = canvas.getContext('2d');
      if (!ctx) { screen = null; return; }
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
    }
    if (!screen.material.map) {
      screen.material.map = texture;
      screen.material.color.set('#fff');
      screen.material.needsUpdate = true;
    }
    if (time >= nextFrame) {
      nextFrame = time + .125;
      paint(unit.tv.channel, time);
    }
  }

  function html(unit, kind) {
    if (!unit) return '<div class="pcard"><small>Move closer to the device in your apartment.</small></div>';
    const tv = kind === 'tv', device = unit[kind];
    const names = tv ? CHANNELS : stations.map(s => s.name);
    const index = tv ? device.channel : device.station;
    return '<h4>' + (tv ? 'TELEVISION' : 'RADIO') + '</h4><div class="pcard"><b>' +
      (device.on ? names[index] : 'Powered off') + '</b><div class="prow">' +
      '<button type="button" class="pbtn" data-room-media="power">' + (device.on ? 'TURN OFF' : 'TURN ON') + '</button>' +
      '<button type="button" class="pbtn" data-room-media="next" ' + (device.on ? '' : 'disabled') + '>' +
      (tv ? 'NEXT CHANNEL' : 'NEXT STATION') + '</button></div></div>';
  }

  function action(unit, kind, op) {
    if (!unit) return;
    const device = unit[kind], tv = kind === 'tv';
    if (op === 'power') device.on = !device.on;
    if (op === 'next' && device.on) {
      if (tv) device.channel = (device.channel + 1) % CHANNELS.length;
      else device.station = (device.station + 1) % stations.length;
    }
    if (!tv) {
      device.lamp.material.color.set(device.on ? '#72dab7' : '#11191b');
      device.lamp.material.emissive.set(device.on ? '#72dab7' : '#11191b');
      device.lamp.material.emissiveIntensity = device.on ? .75 : 0;
    }
    if (tv) nextFrame = 0;
  }

  return { tick, html, action };
}
