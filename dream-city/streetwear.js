import { THREE, rng } from '../games/citykit/citykit.js?v=46';

const FACE_COVERINGS = { Slate: '#292f38', Blue: '#467ba6', Sand: '#b0a18a' };
const apparel = new Map();
let mask, denim, emblem, contactShadow;

function texture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  paint(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function maskMesh(color) {
  if (!mask) {
    const geometry = new THREE.PlaneGeometry(1, 1, 14, 18);
    const p = geometry.attributes.position, uv = geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i) * 2 - 1, v = uv.getY(i), edge = Math.abs(u);
      const x = u * (.105 + v * .034);
      const y = -.147 + v * .127 + edge * .031;
      const fold = Math.sin(v * Math.PI * 8) * .0048 * (1 - edge * .65);
      const z = .179 - edge * edge * .096 + fold + Math.pow(v, 3) * .017;
      p.setXYZ(i, x, y, z);
    }
    geometry.computeVertexNormals();
    geometry.userData.shared = true;
    const map = texture(128, 64, (g) => {
      g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, 128, 64);
      for (let y = 12; y < 60; y += 13) {
        g.fillStyle = '#b0b0b0'; g.fillRect(0, y, 128, 2);
        g.fillStyle = '#ffffff'; g.fillRect(0, y + 2, 128, 2);
      }
      g.strokeStyle = '#aaa';
      g.setLineDash([2, 2]); g.strokeRect(4, 3, 120, 57);
    });
    mask = { geometry, map };
  }
  if (!apparel.has(color)) apparel.set(color, new THREE.MeshStandardMaterial({ color, map: mask.map, roughness: .97 }));
  const mesh = new THREE.Mesh(mask.geometry, apparel.get(color));
  mesh.name = 'Pleated face covering';
  return mesh;
}

function shirtGraphic(color) {
  emblem ??= texture(192, 128, (g) => {
    g.strokeStyle = '#eee'; g.fillStyle = '#eee'; g.lineWidth = 5;
    g.beginPath();
    g.moveTo(42, 79); g.lineTo(42, 48); g.lineTo(67, 48); g.lineTo(67, 29);
    g.lineTo(94, 13); g.lineTo(123, 30); g.lineTo(123, 56); g.lineTo(150, 56); g.lineTo(150, 79);
    g.stroke();
    g.fillRect(32, 76, 128, 4);
    g.fillRect(88, 36, 12, 19);
    g.font = '900 21px sans-serif'; g.textAlign = 'center';
    g.fillText('DREAM CITY', 96, 109);
  });
  const key = 'print:' + color;
  if (!apparel.has(key)) apparel.set(key, new THREE.MeshStandardMaterial({ color, map: emblem, alphaTest: .45, roughness: .91 }));
  return apparel.get(key);
}

function denimPanels(person) {
  if (!denim) {
    const map = texture(96, 160, (g) => {
      const light = g.createRadialGradient(48, 86, 6, 48, 86, 46);
      light.addColorStop(0, 'rgba(203,216,224,.67)');
      light.addColorStop(.52, 'rgba(150,173,186,.44)');
      light.addColorStop(1, 'rgba(150,173,186,0)');
      g.scale(1, 1.53); g.fillStyle = light; g.fillRect(0, 0, 96, 105);
      const random = rng(83);
      for (let i = 0; i < 64; i++) {
        const x = 18 + random() * 40, y = 20 + random() * 78;
        g.fillStyle = i % 3 ? 'rgba(229,235,230,.38)' : 'rgba(66,83,93,.34)';
        g.fillRect(x, y, 2 + random() * 12, 1);
      }
    });
    const geometry = new THREE.CylinderGeometry(.128, .116, .34, 9, 4, true, -.76, 1.52);
    geometry.userData.shared = true;
    denim = { geometry, material: new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1 }) };
  }
  for (const { shin } of person.legs) {
    const panel = new THREE.Mesh(denim.geometry, denim.material);
    panel.name = 'Faded denim';
    panel.position.y = -.142;
    shin.add(panel);
  }
}

export function addStreetwear(person) {
  const look = person.look;
  const shadow = person.root.children.find((part) => part.geometry?.type === 'CircleGeometry' && part.material?.isMeshBasicMaterial);
  if (shadow) {
    contactShadow ??= new THREE.MeshBasicMaterial({
      map: texture(64, 64, (g) => {
        const fade = g.createRadialGradient(32, 32, 4, 32, 32, 31);
        fade.addColorStop(0, 'rgba(12,15,19,.52)');
        fade.addColorStop(.53, 'rgba(12,15,19,.30)');
        fade.addColorStop(1, 'rgba(12,15,19,0)');
        g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
      }),
      transparent: true, depthWrite: false,
    });
    shadow.material.dispose();
    shadow.material = contactShadow;
  }
  if (Object.hasOwn(FACE_COVERINGS, look.faceCovering)) person.head.add(maskMesh(FACE_COVERINGS[look.faceCovering]));
  if (look.denimWash === true) denimPanels(person);
  if (look.top === 'hoodie' || look.top === 'tee') {
    const w = look.top === 'hoodie' ? .17 : .16;
    const print = person.hips.children.find((part) => part.geometry?.type === 'PlaneGeometry' && part.geometry.parameters.width === w);
    if (print) {
      print.material = shirtGraphic(print.material.color.getHex());
      print.name = 'Dream City print';
      print.scale.set(1.24, 1.24, 1);
    }
  }
  return person;
}

export function streetwearEditor(el, look, onChange) {
  function draw() {
    const row = (title, field, choices) => `<div class="srow"><span>${title}</span><div>${choices.map(([label, value]) => {
      const active = (look[field] ?? choices[0][1]) === value;
      return `<button type="button" class="opt${active ? ' on' : ''}" data-wear="${field}" data-value='${JSON.stringify(value)}' aria-pressed="${active}">${label}</button>`;
    }).join('')}</div></div>`;
    el.innerHTML = row('Face covering', 'faceCovering', [['None', 'None'], ...Object.keys(FACE_COVERINGS).map((name) => [name, name])])
      + row('Denim finish', 'denimWash', [['Standard', false], ['Faded', true]]);
    for (const button of el.querySelectorAll('[data-wear]')) {
      button.onclick = () => {
        look[button.dataset.wear] = JSON.parse(button.dataset.value);
        draw();
        onChange();
      };
    }
  }
  draw();
}
