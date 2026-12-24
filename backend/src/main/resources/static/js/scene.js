/* =================================================================
   PART 2. The 3D scene. Reads its figures from window.Jarlume.

   One long table with three stations the camera travels between:
   the tray and the big jar, six category jars, and a bright block for each day to come.
   Every coin is one instance of one mesh.
   ================================================================= */
const M = window.Jarlume;
const $ = (id) => document.getElementById(id);
const reduced = M.calm;

const loadTimer = setTimeout(M.useFallback, 15000);   // it never arrived
try {
  const [THREE, { RoundedBoxGeometry }] = await Promise.all([
    import('/vendor/three/three.module.js'),
    import('/vendor/three/RoundedBoxGeometry.js'),
  ]);
  if (!document.documentElement.classList.contains('no3d')) start(THREE, RoundedBoxGeometry);
} catch (err) {
  M.useFallback();
} finally {
  clearTimeout(loadTimer);
}

function start(THREE, RoundedBoxGeometry) {
  const stage = $('stage'), story = $('story'), canvas = $('scene'), hit = $('calendarFocus');
  const panels = [$('panel0'), $('panel1'), $('panel2')], key = $('key'), card = $('dayCard'), labelBox = $('labels');
  const light = matchMedia('(pointer: coarse)').matches || innerWidth < 700;   // phones get cheaper settings
  const GROUND = '#F5A81C';

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(light ? Math.min(devicePixelRatio, 1.75) : Math.min(Math.max(devicePixelRatio, 1.5), 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; dead = true; M.useFallback(); });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(GROUND);
  const camera = new THREE.PerspectiveCamera(20, 1, 1, 300);

  /* ---------- light: warm lamps in a bright room, baked into an environment map ---------- */
  scene.environment = studio();
  scene.environmentIntensity = 1.1;
  function studio() {
    const room = new THREE.Scene();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(30, 18, 30), new THREE.MeshBasicMaterial({ color: '#B9AF9C', side: THREE.BackSide }));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: '#D8962A' }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -8.9;
    room.add(wall, floor);
    const panel = (w, h, x, y, z, power, warm = 0.86) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power * (0.5 + warm / 2), power * warm), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    panel(9, 6, -7, 8.4, 5, 7, 0.8);        // the key lamp, above left
    panel(20, 9, 0, 6.5, -13.5, 2.1, 0.86);  // glow behind the table, which the flat coin faces mirror
    panel(22, 6, 0, 8.8, -8.5, 1.7, 0.9);
    panel(2.6, 13, 13.5, 2, 5, 5, 0.95);    // tall window on the right: the streak down the glass
    panel(1.2, 13, 14, 2, 0.6, 3.5, 0.95);
    panel(2.2, 12, -14, 1, 1, 3.4, 0.8);    // strip on the left
    panel(10, 1.6, 0, 5, 14.5, 2, 0.9);     // low band behind the camera
    const pmrem = new THREE.PMREMGenerator(renderer);
    const map = pmrem.fromScene(room, 0.02).texture;
    pmrem.dispose();
    return map;
  }
  const sun = new THREE.DirectionalLight('#FFE7C2', 2.5);
  const SUN = new THREE.Vector3(-7.5, 14, 7.5).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 90;
  sun.shadow.radius = light ? 3 : 5;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  /* ---------- the coin: steel centre, brass ring, raised rim, struck currency sign ---------- */
  const COIN = { r: 0.5, t: 0.115 };
  const FACE = light ? 256 : 512;
  const faceTex = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = FACE; const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; });
  faceTex[0].colorSpace = THREE.SRGBColorSpace;
  let struck = '';
  function strikeCoin(sign, force) {
    if (sign === struck && !force) return;
    struck = sign;
    const n = FACE, c = n / 2, h = document.createElement('canvas'); h.width = h.height = n;
    const g = h.getContext('2d', { willReadFrequently: true });
    const disc = (r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(c, c, r * c, 0, 7); g.fill(); };
    const grey = (v) => `rgb(${v} ${v} ${v})`;
    disc(1.05, grey(210)); disc(0.83, grey(95)); disc(0.675, grey(30)); disc(0.645, grey(80));
    g.fillStyle = grey(175);
    for (let i = 0; i < 40; i++) {                    // rays on the brass ring
      g.save(); g.translate(c, c); g.rotate(i / 40 * Math.PI * 2);
      g.beginPath(); g.ellipse(0, -0.755 * c, 0.018 * c, 0.036 * c, 0, 0, 7); g.fill(); g.restore();
    }
    g.fillStyle = grey(240); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `800 ${n * (sign.length > 1 ? 0.25 : 0.56)}px "Baloo 2", sans-serif`;
    const box = g.measureText(sign);
    g.fillText(sign, c, c + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
    const src = g.getImageData(0, 0, n, n).data;
    let a = new Float32Array(n * n), b = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) a[i] = src[i * 4] / 255;
    const w = light ? 1 : 2;                          // soften the strike so its edges are bevels
    for (let pass = 0; pass < 2; pass++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        let s = 0;
        for (let k = -w; k <= w; k++) s += a[Math.min(n - 1, Math.max(0, y + k * dy)) * n + Math.min(n - 1, Math.max(0, x + k * dx))];
        b[y * n + x] = s / (2 * w + 1);
      }
      [a, b] = [b, a];
    }
    const colour = new ImageData(n, n), bump = new ImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, at = (X, Y) => a[Math.min(n - 1, Math.max(0, Y)) * n + Math.min(n - 1, Math.max(0, X))];
      const r = Math.hypot(x - c, y - c) / c, inside = r < 0.97;
      const nx = inside ? (at(x - 1, y) - at(x + 1, y)) * n / 90 : 0, ny = inside ? (at(x, y + 1) - at(x, y - 1)) * n / 90 : 0;
      const l = Math.hypot(nx, ny, 1);
      bump.data.set([(nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], i * 4);
      const worn = 0.62 + 0.38 * Math.min(1, a[i] / 0.42);     // low parts hold a little tarnish
      const raised = Math.max(0, a[i] - 0.4) * 0.5, metal = r < 0.66 ? [236 + 19 * raised, 240 + 15 * raised, 238 + 17 * raised] : [250, 202, 104];
      const ink = r < 0.63 ? Math.min(1, Math.max(0, (a[i] - 0.5) / 0.25)) : 0;
      colour.data.set([metal[0] * worn * (1 - ink) + 16 * ink, metal[1] * worn * (1 - ink) + 30 * ink, metal[2] * worn * (1 - ink) + 74 * ink, 255], i * 4);
    }
    faceTex[0].image.getContext('2d').putImageData(colour, 0, 0);
    faceTex[1].image.getContext('2d').putImageData(bump, 0, 0);
    faceTex[0].needsUpdate = faceTex[1].needsUpdate = true;
  }
  const coinGeometry = (() => {
    const { r, t } = COIN, h = t / 2, dip = 0.008;
    const half = [[0, h - dip], [r * 0.8, h - dip], [r * 0.83, h - dip], [r * 0.86, h], [r * 0.93, h], [r * 0.985, h - 0.012], [r, h - 0.026]];
    const profile = [...half.map(([x, y]) => [x, -y]), ...half.reverse()].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(profile, light ? 28 : 44);
    const p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * r) + 0.5, 0.5 - p.getZ(i) / (2 * r));
    return geo;
  })();
  const MAX = 1510;
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);    // rim colour, and how much of the rim is enamel
  const shadeOf = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);     // buried coins get less light
  coinGeometry.setAttribute('aTint', tint);
  coinGeometry.setAttribute('aShade', shadeOf);
  const coinMaterial = new THREE.MeshStandardMaterial({ map: faceTex[0], normalMap: faceTex[1], metalness: 0.86, roughness: 0.3 });
  coinMaterial.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; attribute float aShade; varying vec4 vTint; varying float vShade, vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = aTint; vShade = aShade; vUp = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint; varying float vShade, vUp;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        // Enamel is inlaid: a ring on each face and a band round the edge, with bare brass between them
        float ring = length(vMapUv - 0.5) * 2.0;
        float enamel = vTint.a * max(smoothstep(0.82, 0.84, ring) * (1.0 - smoothstep(0.935, 0.95, ring)), step(0.9, ring) * (1.0 - smoothstep(0.034, 0.040, abs(vUp))));
        diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb, enamel) * vShade;`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - enamel;');
  };
  const coins = new THREE.InstancedMesh(coinGeometry, coinMaterial, MAX);
  coins.frustumCulled = false; coins.castShadow = coins.receiveShadow = true;
  scene.add(coins);

  /* ---------- the tray: an enamel plate with one slot for each day ---------- */
  const TRAY = { px: 1.28, pz: 2.84, slotW: 1.13, slotD: 2.2, slotZ: -0.27, numZ: 1.05, h: 0.36, floor: 0.1 };
  const today = M.dayOf(M.TODAY);
  function tileAt(day) {
    const i = M.FIRST_COL + day - 1;
    return { x: (i % 7 - 3) * TRAY.px, z: (Math.floor(i / 7) - (M.ROWS - 1) / 2) * TRAY.pz };
  }
  const plate = { w: 7 * TRAY.px + 0.34, d: M.ROWS * TRAY.pz + 0.3 };
  const enamel = new THREE.MeshPhysicalMaterial({ color: '#F1EFE9', roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 0.75 });
  function pill(path, w, d, r) {             // rounded rectangle around 0, 0
    const x = w / 2, y = d / 2;
    path.moveTo(-x + r, -y); path.lineTo(x - r, -y); path.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
    path.lineTo(x, y - r); path.absarc(x - r, y - r, r, 0, Math.PI / 2);
    path.lineTo(-x + r, y); path.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
    path.lineTo(-x, -y + r); path.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    return path;
  }
  const trayGroup = new THREE.Group(); scene.add(trayGroup);
  {
    const shape = pill(new THREE.Shape(), plate.w, plate.d, 0.7);
    for (let d = 1; d <= M.DAY_COUNT; d++) {
      const t = tileAt(d), hole = new THREE.Path();
      const pts = pill(new THREE.Path(), TRAY.slotW, TRAY.slotD, TRAY.slotW / 2 - 0.01).getPoints(light ? 5 : 8);
      hole.setFromPoints(pts.map((p) => new THREE.Vector2(p.x + t.x, p.y - t.z - TRAY.slotZ)).reverse());
      shape.holes.push(hole);
    }
    const bevel = 0.05;
    const geo = new THREE.ExtrudeGeometry(shape, { depth: TRAY.h - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, bevel, 0);
    const mesh = new THREE.Mesh(geo, enamel);
    mesh.castShadow = mesh.receiveShadow = true;
    trayGroup.add(mesh);
  }
  const floorGeo = new THREE.PlaneGeometry(TRAY.slotW + 0.1, TRAY.slotD + 0.1); floorGeo.rotateX(-Math.PI / 2);
  const floors = new THREE.InstancedMesh(floorGeo, new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.6 }), M.DAY_COUNT);
  floors.receiveShadow = true; trayGroup.add(floors);
  const FLOOR = { past: new THREE.Color('#58B7E6'), today: new THREE.Color('#FFAE22'), active: new THREE.Color('#FFE09A') };
  for (let d = 1; d <= M.DAY_COUNT; d++) {
    const t = tileAt(d);
    floors.setMatrixAt(d - 1, new THREE.Matrix4().makeTranslation(t.x, TRAY.floor, t.z + TRAY.slotZ));
    floors.setColorAt(d - 1, FLOOR.past);
  }

  /* ---------- print on the tray and marks on the glass, drawn on canvases ---------- */
  function printed(w, h, planeW, planeH, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const material = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
    const redraw = () => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); draw(g, w, h); tex.needsUpdate = true; };
    redraw();
    return { material, redraw, geo: planeW && new THREE.PlaneGeometry(planeW, planeH).rotateX(-Math.PI / 2) };
  }
  const INK = '#14274E';
  const dates = printed(1024, 1024 * plate.d / plate.w | 0, plate.w, plate.d, (g, w, h) => {
    const k = w / plate.w;
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${0.46 * k}px "Baloo 2", sans-serif`;
    for (let d = 1; d <= M.DAY_COUNT; d++) {
      const t = tileAt(d);
      if (d === today) { g.fillStyle = '#FFAE22'; g.beginPath(); g.roundRect(w / 2 + (t.x - 0.42) * k, h / 2 + (t.z + TRAY.numZ - 0.23) * k, 0.84 * k, 0.46 * k, 0.23 * k); g.fill(); g.fillStyle = INK; }
      g.fillText(d, w / 2 + t.x * k, h / 2 + (t.z + TRAY.numZ + 0.035) * k);
    }
    const free = 7 - (M.FIRST_COL + M.DAY_COUNT) % 7;            // the plain corner after the 31st carries the month
    if (free < 7 && free > 1) {
      const last = tileAt(M.DAY_COUNT), wide = free * TRAY.px, x = last.x + TRAY.px / 2 + wide / 2;
      g.font = `700 ${Math.min(0.8, wide * 0.2) * k}px "Baloo 2", sans-serif`;
      g.fillText(M.word(M.MONTH_NAME), w / 2 + x * k, h / 2 + (last.z - 0.14) * k);
      g.font = `600 ${0.46 * k}px "Baloo 2", sans-serif`;
      g.fillText(M.SCULPTURE_MONTH.slice(0, 4), w / 2 + x * k, h / 2 + (last.z + 0.5) * k);
    }
  });
  const dateMesh = new THREE.Mesh(dates.geo, dates.material);
  dateMesh.position.y = TRAY.h + 0.004; trayGroup.add(dateMesh);

  /* ---------- glass ----------
     No transmission pass. The glass is a thin transparent skin: nearly clear where it
     faces you, brighter towards its edges, and as opaque as whatever lamp it mirrors. */
  function glassMaterial() {
    const m = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.25 });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
        float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
        float edge = pow(1.0 - facing, 2.6);
        float line = smoothstep(0.62, 0.9, 1.0 - facing) * (1.0 - smoothstep(0.93, 1.0, 1.0 - facing) * 0.75);
        vec3 skin = vec3(1.0, 0.97, 0.88) * (0.05 + edge * 0.30) + vec3(1.0) * line * 0.30;
        float shine = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
        diffuseColor.a = clamp(shine * 0.9 + 0.045 + edge * 0.34 + line * 0.3, 0.0, 0.94);
        outgoingLight = (skin + totalSpecular * 0.95) / diffuseColor.a;
        #include <opaque_fragment>`);
    };
    return m;
  }
  /** Outer wall up, over the lip, inner wall down: so both skins of the glass catch light. */
  function jarGeometry(j, segments) {
    const p = new THREE.Path(), { R, H, N, T, wall, base } = j, lip = wall * 1.15;
    p.moveTo(0, 0); p.lineTo(R * 0.86, 0); p.quadraticCurveTo(R, 0, R, R * 0.15); p.lineTo(R, H);
    p.bezierCurveTo(R, H + (T - H) * 0.5, N, H + (T - H) * 0.32, N, H + (T - H) * 0.72);
    p.lineTo(N, T - lip * 1.6); p.quadraticCurveTo(N + lip, T - lip * 1.5, N + lip, T - lip * 0.7);
    p.quadraticCurveTo(N + lip * 0.8, T, N, T); p.quadraticCurveTo(N - wall, T, N - wall, T - lip);
    p.lineTo(N - wall, H + (T - H) * 0.7);
    p.bezierCurveTo(N - wall, H + (T - H) * 0.3, R - wall, H + (T - H) * 0.42, R - wall, H);
    p.lineTo(R - wall, base + R * 0.14); p.quadraticCurveTo(R - wall, base, R * 0.82, base); p.lineTo(0, base);
    return new THREE.LatheGeometry(p.getPoints(9), segments);
  }
  const BIG = { R: 2.85, H: 6.1, N: 2.1, T: 7.7, wall: 0.13, base: 0.2 };
  const SMALL = { R: 1.45, H: 4.1, N: 1.08, T: 5.1, wall: 0.08, base: 0.13 };
  const bigGlass = new THREE.Mesh(jarGeometry(BIG, light ? 56 : 88), glassMaterial());
  const smallGlass = new THREE.InstancedMesh(jarGeometry(SMALL, light ? 40 : 60), glassMaterial(), 6);
  bigGlass.renderOrder = smallGlass.renderOrder = 5;
  smallGlass.frustumCulled = false;
  const bigJar = new THREE.Group(); bigJar.add(bigGlass);
  scene.add(bigJar, smallGlass);

  // Amounts etched up the side of the big jar
  let etched = [];
  const MARK_ARC = 1.05, MARK_H = 6;
  const marks = printed(512, 1156, 0, 0, (g, w, h) => {
    const k = h / MARK_H;
    g.fillStyle = g.strokeStyle = '#14274E'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = `650 ${0.4 * k}px "Baloo 2", sans-serif`;
    for (const e of etched) {
      const y = h - e.y * k;
      g.lineWidth = e.text ? 6 : 4;
      g.beginPath(); g.moveTo(30, y); g.lineTo(e.text ? 150 : 95, y); g.stroke();
      if (e.text) g.fillText(e.text, 172, y + 6, w - 180);
    }
  });
  const markMesh = new THREE.Mesh(new THREE.CylinderGeometry(BIG.R - BIG.wall - 0.02, BIG.R - BIG.wall - 0.02, MARK_H, 24, 1, true, 0, MARK_ARC), marks.material);
  // They sit on the far wall, so the heap covers the marks it has reached and never runs behind the figures
  marks.material.side = THREE.BackSide; marks.material.map.wrapS = THREE.RepeatWrapping; marks.material.map.repeat.x = -1;
  markMesh.position.y = MARK_H / 2 + BIG.base; markMesh.renderOrder = 4; bigJar.add(markMesh);

  /* ---------- enamel lids, the upper shelf used on phones, blocks for the days to come ---------- */
  const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
  const SIGN = 2.5, SIGN_H = 2.55;      // the big coin's scale, and how far it rises above the jar's lip
  const lids = new THREE.InstancedMesh(lathe([[0, 0], [1.23, 0], [1.26, 0.03], [1.26, 0.4], [1.23, 0.46], [1.16, 0.5], [0, 0.52]], 48),
    new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 }), 6);
  const plank = new THREE.Mesh(new RoundedBoxGeometry(10.4, 0.26, 3.1, 4, 0.1), enamel);
  const BLOCK = { w: 1.62, h: 1.3, d: 1.5 };
  const BRIGHT = [['#E8452C', '#FFFFFF'], ['#FFC233', '#14274E'], ['#F0609E', '#FFFFFF'], ['#C5DA2B', '#14274E'], ['#2459C9', '#FFFFFF'], ['#7A4FC4', '#FFFFFF'], ['#0C8F86', '#FFFFFF']];
  const blocks = new THREE.InstancedMesh(new RoundedBoxGeometry(BLOCK.w, BLOCK.h, BLOCK.d, 4, 0.14), new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.18 }), 31);
  const dayNames = [];                       // one printed face for each block
  function dayName(i) {
    if (dayNames[i]) return dayNames[i];
    let p; p = printed(256, 200, 0, 0, (g, w, h) => {
      const day = p?.day; if (!day) return;
      g.fillStyle = BRIGHT[i % 7][1]; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.font = '600 58px "Baloo 2", sans-serif'; g.fillText(M.word(p.to > day ? M.MONTH_NAME.slice(0, 3) : M.asDate(`${M.SCULPTURE_MONTH}-${String(day).padStart(2, '0')}`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })), w / 2, 66);
      g.font = `800 ${p.to > day ? 88 : 128}px "Baloo 2", sans-serif`; g.fillText(p.to > day ? `${day}–${p.to}` : day, w / 2, p.to > day ? 158 : 172);
    });
    p.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4 * 200 / 256), p.material);
    scene.add(p.mesh);
    return (dayNames[i] = p);
  }
  // The sun lies flat on the ground, under the shadows
  const sunGroup = new THREE.Group();
  {
    const flatMesh = (geo, color, y) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -3 + sunGroup.children.length; sunGroup.add(m); };
    const rays = new THREE.Shape();
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, w = 0.105; rays.moveTo(Math.cos(a - w) * 7.6, Math.sin(a - w) * 7.6); rays.lineTo(Math.cos(a - w * 0.62) * 60, Math.sin(a - w * 0.62) * 60); rays.lineTo(Math.cos(a + w * 0.62) * 60, Math.sin(a + w * 0.62) * 60); rays.lineTo(Math.cos(a + w) * 7.6, Math.sin(a + w) * 7.6); }
    flatMesh(new THREE.ShapeGeometry(rays), '#9BDCF7', -0.05);
    flatMesh(new THREE.CircleGeometry(6.5, 96), '#FFDB85', -0.03);
    flatMesh(new THREE.CircleGeometry(5.6, 96), '#FFC233', -0.02);
    scene.add(sunGroup);
  }
  for (const m of [lids, plank, blocks]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ color: '#7A3300', opacity: 0.42 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground);

  // Under each jar: a soft contact shadow, and the lamp's light gathered by the glass
  const pools = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const blob = (x, y, rx, ry, turn, stops) => {
      g.save(); g.translate(x, y); g.rotate(turn); g.scale(rx, ry);
      const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); stops.forEach(([o, s]) => f.addColorStop(o, s));
      g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore();
    };
    blob(146, 112, 92, 66, -0.75, [[0, 'rgb(176 92 4 / .55)'], [0.6, 'rgb(176 92 4 / .4)'], [1, 'rgb(176 92 4 / 0)']]);
    blob(128, 128, 68, 68, 0, [[0, 'rgb(176 92 4 / .6)'], [0.78, 'rgb(176 92 4 / .62)'], [1, 'rgb(176 92 4 / 0)']]);
    blob(176, 78, 50, 20, -0.75, [[0, 'rgb(255 214 130 / .8)'], [0.5, 'rgb(255 200 110 / .3)'], [1, 'rgb(255 200 110 / 0)']]);
    blob(168, 88, 34, 6, -0.75, [[0, 'rgb(255 244 205 / .95)'], [1, 'rgb(255 230 160 / 0)']]);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), 7);
    m.renderOrder = 1; m.frustumCulled = false; scene.add(m);
    return m;
  })();

  document.fonts && Promise.all([document.fonts.load('800 40px "Baloo 2"', '₹5'), document.fonts.load('700 40px "Baloo 2"', '0123456789–₹ ' + M.MONTH_NAME)])
    .then(() => { if (dead) return; strikeCoin(M.symbol(), true); dates.redraw(); marks.redraw(); dayNames.forEach((f) => f.redraw()); wake(); }).catch(() => {});

  /* ---------- heaps: where loose coins come to rest in a round jar ----------
     Coins are laid one at a time on a height map of the heap so far. Each tries a few
     spots, tilts until it can sink no lower (three points of contact), and keeps the
     lowest. Nothing passes through anything, and adding a coin never moves the others. */
  const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  function makeHeap(R, seed) {
    const cell = 0.072, n = Math.ceil(2 * R / cell), h = new Float32Array(n * n), list = [];
    const inside = []; for (let i = 0; i < n * n; i++) { const x = (i % n + 0.5) * cell - R, z = (Math.floor(i / n) + 0.5) * cell - R; if (x * x + z * z < R * R) inside.push(i); }
    const dx = new Float32Array(400), dz = new Float32Array(400), hy = new Float32Array(400), at = new Int32Array(400);
    let count = 0, salt = seed * 97;
    const rnd = () => hash(++salt);
    const rest = (a, b) => { let m = -1e9; for (let i = 0; i < count; i++) { const v = hy[i] - a * dx[i] - b * dz[i]; if (v > m) m = v; } return m; };
    function footprint(x, z) {
      count = 0;
      const r = COIN.r, x0 = Math.max(0, Math.floor((x - r + R) / cell)), x1 = Math.min(n - 1, Math.floor((x + r + R) / cell));
      const z0 = Math.max(0, Math.floor((z - r + R) / cell)), z1 = Math.min(n - 1, Math.floor((z + r + R) / cell));
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
        const ex = (i + 0.5) * cell - R - x, ez = (j + 0.5) * cell - R - z;
        if (ex * ex + ez * ez > r * r) continue;
        dx[count] = ex; dz[count] = ez; hy[count] = h[j * n + i]; at[count++] = j * n + i;
      }
    }
    function settle(x, z) {
      footprint(x, z);
      let a = 0, b = 0, c = rest(0, 0);
      for (let step = 0.32; step > 0.012; step /= 2) for (let moved = true; moved;) {
        moved = false;
        for (const [p, q] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
          if (Math.hypot(a + p, b + q) > 0.72) continue;
          const v = rest(a + p, b + q);
          if (v < c - 1e-4) { a += p; b += q; c = v; moved = true; }
        }
      }
      return { x, z, a, b, c };
    }
    function add() {
      const tries = [];
      for (let i = 0; i < 26; i++) {
        const q = Math.sqrt(rnd()) * (R - COIN.r - 0.02), t = rnd() * Math.PI * 2, x = Math.cos(t) * q, z = Math.sin(t) * q;
        footprint(x, z);
        tries.push({ x, z, score: rest(0, 0) + (R < 2 ? rnd() * 0.12 - q * 0.09 : q * q * 0.012) });    // a narrow jar fills from the glass inwards
      }
      tries.sort((p, q) => p.score - q.score);
      const best = tries.slice(0, 5).map((t) => settle(t.x, t.z)).sort((p, q) => p.c - q.c)[0];
      footprint(best.x, best.z);
      const thick = COIN.t * Math.hypot(best.a, 1, best.b);
      for (let i = 0; i < count; i++) h[at[i]] = best.c + best.a * dx[i] + best.b * dz[i] + thick;
      const normal = new THREE.Vector3(-best.a, 1, -best.b).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, normal).multiply(new THREE.Quaternion().setFromAxisAngle(UP, rnd() * Math.PI * 2));
      let level = 0; for (const i of inside) level += h[i];
      list.push({ p: new THREE.Vector3(best.x, best.c, best.z).addScaledVector(normal, COIN.t / 2), q, level: level / inside.length });
    }
    return { list, upTo(k) { while (list.length < k) add(); return list; } };
  }
  const UP = new THREE.Vector3(0, 1, 0);
  const heaps = new Map();
  const heap = (name, R, seed, count) => {
    const id = name + R.toFixed(2);
    if (!heaps.has(id)) heaps.set(id, makeHeap(R, seed));
    return heaps.get(id).upTo(count);
  };
  const levelOf = (list, count) => count > 0 && list.length ? list[Math.min(count, list.length) - 1].level : 0;

  /* ---------- where each coin belongs at each station ---------- */
  const STATION = [0, 35, 65];
  const ANGLES = {
    wide: [{ az: -0.3, el: 0.72 }, { az: -0.1, el: 0.17 }, { az: -0.34, el: 0.4 }],
    tall: [{ az: -0.16, el: 0.74 }, { az: -0.07, el: 0.13 }, { az: -0.16, el: 0.64 }],
  };
  const JAR0 = new THREE.Vector3(7.85, 0, -2.2);
  let data, plan, jars = [], piles = [], heights = {}, small = false, stacked = false, jarFill = 0, jarSize = { k: 1, ky: 1 };
  const items = new Map();        // key -> one coin
  const colors = Object.fromEntries(M.CATEGORIES.map((c) => [c.id, new THREE.Color(c.color)]));
  const pose = (x, y, z, q, shade) => ({ p: new THREE.Vector3(x, y, z), q, shade });
  const flat = (seed, tilt = 0) => new THREE.Quaternion().setFromAxisAngle(UP, (hash(seed) - 0.5) * 0.7 + tilt);

  function layout() {
    const goals = new Map();
    // 1. The tray. Taller pile at the back, so the front one stays in view.
    heights = {};
    const tallest = [];
    for (let d = 1; d <= M.DAY_COUNT; d++) tallest[d] = M.dayPiles(plan.spent.filter((s) => s.day === d)).sort((a, b) => a.length - b.length);
    const pitch = Math.min(COIN.t, 5 / Math.max(1, ...tallest.flat().map((p) => p.length)));
    for (let d = 1; d <= M.DAY_COUNT; d++) {
      const t = tileAt(d);
      heights[d] = 0;
      tallest[d].forEach((pile, k) => {
        pile.forEach((c, i) => {
          const seed = d * 131 + k * 17 + i;
          const y = TRAY.floor + (i + 0.5) * pitch;
          goals.set(`${c.key}#${c.i}`, { cat: c.cat, day: d, seed: hash(seed + 5), tray: pose(
            t.x + (hash(seed) - 0.5) * 0.045, y, t.z + TRAY.slotZ + (k ? -0.53 : 0.53) + (hash(seed + 9) - 0.5) * 0.03,
            flat(seed), Math.min(1, 0.66 + (i + 1) * pitch * 0.7)) });
        });
        heights[d] = Math.max(heights[d], TRAY.floor + pile.length * pitch);
      });
    }

    // 2. Six jars, fullest first. They all grow together when one of them needs the room.
    const cats = M.CATEGORIES.map((c) => ({ ...c, total: data.cats.find((q) => q.id === c.id)?.total || 0 })).sort((a, b) => b.total - a.total);
    const inJar = Object.fromEntries(cats.map((c) => [c.id, plan.spent.filter((s) => s.cat === c.id)]));
    const count = (id) => inJar[id].reduce((t, s) => t + s.coins, 0);
    const most = Math.max(...cats.map((c) => count(c.id)));
    const k = Math.max(1, Math.round((most / 112) ** (1 / 3) * 10) / 10), inner = (SMALL.R - SMALL.wall) * k - 0.02;
    const lists = cats.map((c, i) => heap('small' + c.id, inner, i + 3, count(c.id)));
    const full = Math.max(...cats.map((c, i) => levelOf(lists[i], count(c.id))));
    const ky = Math.max(1, (full + 0.9 + SMALL.base) / SMALL.H);
    jarSize = { k, ky };
    const gap = (2 * SMALL.R + 0.52) * k, cols = stacked ? 3 : 6, top = SMALL.T * ky + SIGN_H * k;
    jars = cats.map((c, i) => {
      const upper = stacked && i < 3;
      const j = { cat: c.id, total: c.total, upper, x: STATION[1] + (i % cols - (cols - 1) / 2) * gap, y: upper ? top + (small ? 1.9 : 2.15) * k : 0, z: upper ? -0.5 : 0, height: levelOf(lists[i], count(c.id)) };
      let n = 0;
      const all = count(c.id);
      for (const s of inJar[c.id]) for (let q = 0; q < s.coins; q++, n++) {
        const at = lists[i][n], goal = goals.get(`${s.key}#${q}`);
        goal.jar = pose(j.x + at.p.x, j.y + SMALL.base * ky + at.p.y, j.z + at.p.z, at.q, 0.5 + 0.5 * (n + 1) / all);
        goal.order = n / Math.max(most, 1); goal.mouth = j.y + SMALL.T * ky; goal.jx = j.x; goal.jz = j.z;
      }
      return j;
    });

    // 3. The coins still in the big jar, which end up as one pile (or a few) for each day to come
    const loose = heap('big', BIG.R - BIG.wall - 0.03, 1, Math.max(plan.left, plan.full));
    jarFill = levelOf(loose, plan.left);
    const shares = M.leftPiles(plan.left, data.daysLeft), perRow = stacked ? 4 : shares.length, most2 = Math.max(1, ...shares.map((q) => q.n));
    const deep = Math.min(3, Math.ceil(most2 / 26)), wide = stacked ? 2.0 : 1.86;
    const { el } = ANGLES.tall[2], tall = BLOCK.h + Math.ceil(most2 / deep) * COIN.t;
    const rowGap = (1.8 + 0.8 * Math.sin(el) + tall * Math.cos(el)) / Math.sin(el) + deep - 1;      // leaves room for a line of labels between two rows
    piles = shares.map(({ n, from, to, days }, i) => {
      const row = Math.floor(i / perRow), inRow = Math.min(perRow, shares.length - row * perRow);
      return { day: from, to, days, n, deep, x: STATION[2] + (i % perRow - (inRow - 1) / 2) * wide, z: 2.6 + row * rowGap, top: BLOCK.h + Math.ceil(n / deep) * COIN.t };
    });
    // Fill the piles evenly, one round at a time
    const places = [];
    for (let nth = 0; places.length < plan.left && nth <= most2; nth++) for (const pile of piles) if (nth < pile.n) places.push({ pile, nth });
    for (let i = 0; i < plan.left; i++) {
      const order = plan.left - 1 - i;                       // the top of the heap leaves first
      const { pile, nth } = places[order];
      const slot = nth % deep, up = Math.floor(nth / deep), at = loose[i];
      goals.set(`left#${i}`, { left: true, day: 0, seed: hash(i + 77), order: order / Math.max(1, plan.left),
        local: pose(at.p.x, BIG.base + at.p.y, at.p.z, at.q, 0.5 + 0.5 * (i + 1) / plan.left),
        stack: pose(pile.x + (hash(i) - 0.5) * 0.05, BLOCK.h + (up + 0.5) * COIN.t, pile.z + (slot - (deep - 1) / 2) * 1.03 + (hash(i + 3) - 0.5) * 0.04, flat(i + 40), Math.min(1, 0.8 + up * COIN.t * 0.5)) });
    }
    piles.forEach((p, i) => { const f = dayName(i); if (f.day !== p.day || f.to !== p.to) { f.day = p.day; f.to = p.to; f.redraw(); } });
    etch(loose);
    return goals;
  }
  function etch(loose) {
    const rupees = plan.value, unit = data.budget;
    const size = 10 ** Math.floor(Math.log10(unit / 5 / M.unit())), step = [1, 2, 5, 10].map((m) => m * size * M.unit()).find((v) => unit / v <= 5.001);
    etched = [];
    for (let i = 1; i * step <= unit * 1.0001; i++) etched.push({ y: levelOf(loose, Math.round(i * step / rupees)), text: M.money(i * step).replace(/\.00$/, '') });
    for (let i = 0; (i + 0.5) * step <= unit; i++) etched.push({ y: levelOf(loose, Math.round((i + 0.5) * step / rupees)) });
    // Marks that would crowd each other are thinned out, always keeping the top one
    const figures = etched.filter((e) => e.text), apart = figures[0].y, every = Math.max(1, Math.ceil(0.62 / Math.max(apart, 0.1)));
    if (every > 1) etched = figures.filter((e, i) => (figures.length - 1 - i) % every === 0);
    marks.redraw();
  }

  function readData(instant) {
    data = M.sculptureData(); plan = M.coinPlan(data);
    strikeCoin(M.symbol());
    const goals = layout(), fresh = [], spare = [];
    const still = instant || reduced.matches;
    for (const [k, it] of items) if (!goals.has(k)) { items.delete(k); if (it.last && !still) spare.push(it); }
    for (const [k, goal] of goals) {
      const it = items.get(k);
      if (it) {
        if (!still && it.last) { it.from = it.last.clone(); it.fromQ = it.lastQ.clone(); it.tt = 0; }
        Object.assign(it, goal);
      } else { items.set(k, { ...goal, tt: 1 }); fresh.push(items.get(k)); }
    }
    if (still) { for (const it of items.values()) { it.tt = 1; it.gone = false; } }
    else {
      // Money that changes hands: a coin leaving the jar becomes a coin on the tray, and the other way round
      fresh.forEach((it, i) => {
        const old = spare.pop();
        it.tt = -Math.min(0.9, i * 0.02);
        if (old) { it.from = old.last.clone(); it.fromQ = old.lastQ.clone(); }
        else { it.drop = true; it.from = null; }
      });
      spare.forEach((it, i) => items.set('gone' + performance.now() + i, { ...it, gone: true, tt: 0, from: it.last.clone(), fromQ: it.lastQ.clone() }));
    }
    colourFloors();
    buildLabels();
  }
  function colourFloors() {
    for (let d = 1; d <= M.DAY_COUNT; d++) floors.setColorAt(d - 1, d === active ? FLOOR.active : d === today ? FLOOR.today : FLOOR.past);
    floors.instanceColor.needsUpdate = true;
  }

  /* ---------- labels: HTML text pinned to 3D points ---------- */
  let labels = [];
  function buildLabels() {
    const make = (step, title, amount, info) => {
      const node = M.el('div', { class: 'label num' + (info.side ? ' side' : '') + (info.pile && amount.length > 7 ? ' long' : '') }, title, M.el('b', { text: amount }));
      return { step, node, ...info };
    };
    const each = Math.max(0, Math.floor(data.left / data.daysLeft));
    labels = [
      ...jars.map((j) => make(1, M.CAT[j.cat].name, M.money(j.total), { jar: j })),
      ...piles.map((p) => make(2, '', M.money(each * p.days), { pile: p })),
      make(0, data.left < 0 ? 'Over by' : 'In the jar', M.money(Math.abs(data.left)), { side: true }),
    ];
    labelBox.replaceChildren(...labels.map((l) => l.node));
    for (const l of labels) { l.w = l.node.offsetWidth; l.h = l.node.offsetHeight; }
  }

  const v = new THREE.Vector3();
  function toScreen(x, y, z) {
    v.set(x, y, z).project(camera);
    return [(v.x + 1) / 2 * width, (1 - v.y) / 2 * height];
  }
  function placeLabels() {
    const near = (step) => reduced.matches ? +(Math.round(S) === step) : 1 - THREE.MathUtils.smoothstep(Math.abs(S - step), 0.04, 0.16);
    for (const l of labels) {
      const o = near(l.step) * (l.step || intro >= INTRO_END ? 1 : THREE.MathUtils.smoothstep(intro, INTRO_END - 0.7, INTRO_END));
      l.node.style.opacity = o;
      if (!o) { l.x = null; continue; }
      if (l.jar) {
        const j = l.jar, k = jarSize.k;
        const [x] = toScreen(j.x, j.y, j.z), [, y] = j.upper ? toScreen(j.x, j.y - 0.26, j.z + 1.55) : toScreen(j.x, 0, j.z + SMALL.R * k);
        l.x = x - l.w / 2; l.y = y + (j.upper ? 4 : 10);
      } else if (l.pile) {
        const [x] = toScreen(l.pile.x, 0, l.pile.z), [, y] = toScreen(l.pile.x, 0, l.pile.z + 0.8 * l.pile.deep);
        l.x = x - l.w / 2; l.y = y + 8;
      } else {
        const [x, y] = toScreen(JAR0.x + Math.cos(views[0].az) * (BIG.R + 0.1), BIG.base + jarFill, JAR0.z - Math.sin(views[0].az) * (BIG.R + 0.1));
        l.x = x + 10; l.y = Math.min(y - l.h * 0.6, height - l.h - 8);
      }
    }
    // Side by side. A label that would touch its neighbour drops a row.
    const dropRows = (list) => {
      const rows = [];
      for (const l of list.sort((a, b) => a.x - b.x)) {
        let r = 0;
        while (rows[r] != null && l.x < rows[r] + 5) r++;
        rows[r] = l.x + l.w;
        l.y += r * (l.h + 2);
      }
    };
    dropRows(labels.filter((l) => l.jar && !l.jar.upper && l.x != null));
    dropRows(labels.filter((l) => l.jar?.upper && l.x != null));
    for (const z of new Set(piles.map((p) => p.z))) dropRows(labels.filter((l) => l.pile?.z === z && l.x != null));
    for (const l of labels) if (l.x != null) {
      const x = Math.max(6, Math.min(width - l.w - 6, l.x));
      l.node.style.transform = `translate(${x.toFixed(1)}px, ${l.y.toFixed(1)}px)`;
    }
  }

  /* ---------- camera: each step is fitted to the free part of the screen ---------- */
  let width = 1, height = 1, views = [], goalViews = [];
  function direction(az, el, out) { return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); }
  function setCamera(view) {
    direction(view.az, view.el, v);
    camera.position.set(view.tx + v.x * view.dist, view.ty + v.y * view.dist, view.tz + v.z * view.dist);
    camera.lookAt(view.tx, view.ty, view.tz);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] -= view.sx;    // slide the picture without changing perspective
    camera.projectionMatrix.elements[9] -= view.sy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  function fit(angle, points, rect) {
    const box3 = new THREE.Box3().setFromPoints(points), c = box3.getCenter(new THREE.Vector3());
    const view = { ...angle, tx: c.x, ty: c.y, tz: c.z, dist: 40, sx: 0, sy: 0, reach: box3.getSize(v).length() / 2 };
    const want = { w: (rect.right - rect.left) / width * 2, h: (rect.bottom - rect.top) / height * 2 };
    for (let i = 0; i < 7; i++) {
      setCamera({ ...view, sx: 0, sy: 0 });
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of points) { v.copy(p).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      view.dist = Math.max(12, view.dist * Math.max((x1 - x0) / want.w, (y1 - y0) / want.h));
      view.sx = (rect.left + rect.right) / width - 1 - (x0 + x1) / 2;
      view.sy = 1 - (rect.top + rect.bottom) / height - (y0 + y1) / 2;
    }
    return view;
  }
  function corners(x, y0, z, w, h, d) {
    const out = [];
    for (const i of [-1, 1]) for (const j of [0, 1]) for (const k of [-1, 1]) out.push(new THREE.Vector3(x + i * w / 2, y0 + j * h, z + k * d / 2));
    return out;
  }
  function measure() {
    width = stage.clientWidth; height = stage.clientHeight;
    if (!width) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    small = width < 620; stacked = width < 760 || height > width * 1.1;
    if (small) JAR0.set(-1.3, 0, -10.3); else JAR0.set(7.85, 0, -2.2);      // behind the tray on a phone, beside it when there is room
    readData(true);
    views = goalViews = fitViews();
  }
  /** One camera position per step, worked out from the data so a new tall pile still fits. */
  function fitViews() {
    const beside = innerWidth > 1000;               // copy sits to the left of the scene
    const pad = small ? 8 : 26;
    const bottomOf = (p) => p.offsetTop + p.offsetHeight;
    const angles = beside ? ANGLES.wide : ANGLES.tall;
    const tag = labels[labels.length - 1].w + 14;   // room for the amount beside the jar
    const rects = beside ? [
      { left: width * 0.37, right: width - Math.max(pad, tag), top: 86, bottom: height - 26 },
      { left: width * 0.05, right: width * 0.95, top: bottomOf(panels[1]) + 26, bottom: height - 84 },
      { left: width * 0.39, right: width - pad * 1.5, top: 104, bottom: height - 92 },
    ] : [
      { left: pad, right: width - (small ? pad : tag), top: bottomOf(panels[0]) + 10, bottom: key.offsetTop - 12 },
      { left: pad * 2, right: width - pad * 2, top: bottomOf(panels[1]) + 18, bottom: height - (small ? 60 : 76) },
      { left: pad * 2, right: width - pad * 2, top: bottomOf(panels[2]) + 16, bottom: height - (small ? 62 : 84) },
    ];
    const pts0 = [...corners(0, 0, 0, plate.w, TRAY.h, plate.d), ...rim(JAR0.x, 0, JAR0.z, BIG.R, BIG.T)];
    for (let d = 1; d <= M.DAY_COUNT; d++) if (heights[d]) { const t = tileAt(d); pts0.push(...corners(t.x, 0, t.z + TRAY.slotZ, 1, heights[d], 2)); }
    const pts1 = jars.flatMap((j) => rim(j.x, j.y, j.z, SMALL.R * jarSize.k, SMALL.T * jarSize.ky + SIGN_H * jarSize.k));
    const end = jarPose(2), pts2 = piles.flatMap((p) => corners(p.x, 0, p.z, 1.6, p.top, 1.5 * p.deep));
    for (const y of [0, BIG.H, BIG.T]) for (let a = 0; a < 8; a++) { const r = y === BIG.T ? BIG.N : BIG.R; pts2.push(new THREE.Vector3(Math.cos(a / 4 * Math.PI) * r, y, Math.sin(a / 4 * Math.PI) * r).applyMatrix4(end)); }
    return [pts0, pts1, pts2].map((p, i) => fit(angles[i], p, rects[i]));
  }
  function rim(x, y, z, r, h) {
    const out = [];
    for (let a = 0; a < 12; a++) for (const e of [0, h]) out.push(new THREE.Vector3(x + Math.cos(a / 6 * Math.PI) * r * (e ? 0.86 : 1), y + e, z + Math.sin(a / 6 * Math.PI) * r * (e ? 0.86 : 1)));
    return out;
  }

  /* ---------- scroll: 0 the month, 1 category jars, 2 days to come, with a rest at each ---------- */
  let S = 0, goalS = 0;
  const ramp = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  function readScroll() {
    const r = Math.min(1, Math.max(0, -story.getBoundingClientRect().top / Math.max(1, story.offsetHeight - height)));
    goalS = ramp(r, 0.05, 0.4) + ramp(r, 0.55, 0.88);
  }
  function placePanels() {
    const sm = THREE.MathUtils.smoothstep;
    const o = reduced.matches ? [0, 1, 2].map((i) => +(Math.round(S) === i))
      : [1 - sm(S, 0.03, 0.2), sm(S, 0.8, 0.96) * (1 - sm(S, 1.04, 1.2)), sm(S, 1.78, 1.96)];
    panels.forEach((p, i) => { p.style.opacity = o[i]; p.classList.toggle('off', o[i] < 0.05); });
    key.style.opacity = small && active ? 0 : o[0];
  }

  /* ---------- picking a day ---------- */
  let active = null, pinned = false;
  const lift = new Float32Array(M.DAY_COUNT + 1), LIFT = 0.55;
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), aim = { x: 0, y: 0, gx: 0, gy: 0 };
  function dayUnder(e) {
    if (S > 0.12) return null;
    const r = canvas.getBoundingClientRect();
    pointer.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(pointer, camera);
    const b = new THREE.Box3(), at = new THREE.Vector3();
    let best = null, bestDist = Infinity;
    for (let d = 1; d <= M.DAY_COUNT; d++) {
      const t = tileAt(d), parts = [[TRAY.px, TRAY.h, TRAY.pz, 0]];
      if (heights[d]) parts.push([1.04, heights[d] + lift[d], 2.1, TRAY.slotZ]);
      for (const [w, y1, depth, dz] of parts) {
        b.min.set(t.x - w / 2, 0, t.z + dz - depth / 2); b.max.set(t.x + w / 2, y1, t.z + dz + depth / 2);
        if (ray.ray.intersectBox(b, at)) { const q = at.distanceTo(camera.position); if (q < bestDist) { bestDist = q; best = d; } }
      }
    }
    return best;
  }
  function setActive(day) {
    if (day === active) return;
    active = day;
    if (day) fillCard(); else card.replaceChildren();
    card.hidden = !day;
    hit.classList.toggle('can-pick', !!day);
    colourFloors();
    wake();
  }
  function fillCard() {
    const list = data.list.filter((e) => M.dayOf(e.date) === active).sort((a, b) => b.amount - a.amount);
    const iso = `${M.SCULPTURE_MONTH}-${String(active).padStart(2, '0')}`;
    const total = list.reduce((t, e) => t + e.amount, 0);
    const rows = list.slice(0, 5).map((e) => M.el('li', {}, M.swatch(e.cat), M.el('span', { text: e.note || M.CAT[e.cat].name }), M.el('span', { class: 'num', text: M.money(e.amount) })));
    card.replaceChildren(
      M.el('h3', { text: M.dayLabel(iso) }),
      M.el('p', { class: 'total num', text: list.length ? M.money(total) : active > today ? 'Still to come' : 'Nothing spent' }),
      ...(rows.length ? [M.el('ul', {}, ...rows)] : []),
      ...(list.length > 5 ? [M.el('p', { text: `and ${list.length - 5} more` })] : []));
  }
  function placeCard() {
    if (!active) return;
    if (S > 0.12) { pinned = false; return setActive(null); }
    const t = tileAt(active);
    const w = card.offsetWidth, h = card.offsetHeight;
    const [rx] = toScreen(t.x + 0.6, 0, t.z), [lx] = toScreen(t.x - 0.6, 0, t.z), [, y] = toScreen(t.x, (heights[active] || 0) + lift[active], t.z);
    const wide = rx + 22 + w < width - 8;
    let x = wide ? rx + 22 : lx - 22 - w, top = y - h * 0.4;
    if (small) {
      // On a phone the card sits at the bottom, clear of the day it describes
      x = (width - w) / 2; top = height - h - 12;
      if (toScreen(t.x, 0, t.z + TRAY.pz / 2)[1] > top) top = y - h - 22;
    } else if (x < 8) { x = Math.max(8, Math.min(width - w - 8, (rx + lx) / 2 - w / 2)); top = y - h - 26; }
    card.style.transform = `translate(${x.toFixed(1)}px, ${Math.max(76, Math.min(height - h - 12, top)).toFixed(1)}px)`;
  }
  hit.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    aim.gx = e.clientX / width * 2 - 1; aim.gy = e.clientY / height * 2 - 1;
    const d = dayUnder(e);
    if (d || !pinned) { pinned = false; setActive(d); }
    wake();
  });
  hit.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') return; aim.gx = aim.gy = 0; if (!pinned) setActive(null); wake(); });
  hit.addEventListener('click', (e) => { const d = dayUnder(e); pinned = !!d; setActive(d === active && e.pointerType !== 'mouse' ? null : d); });
  hit.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
    if (e.key === 'Escape') return setActive(null);
    if (!step || S > 0.12) return;       // elsewhere the arrow keys scroll as usual
    e.preventDefault();
    pinned = true;
    setActive(active ? Math.min(M.DAY_COUNT, Math.max(1, active + step)) : today);
  });
  hit.addEventListener('blur', () => { pinned = false; setActive(null); });
  M.pickDay = (day) => {
    const wait = setInterval(() => { if (S < 0.1 && goalS < 0.05) { clearInterval(wait); pinned = true; setActive(day); } }, 120);
    setTimeout(() => clearInterval(wait), 12000);
  };

  /* ---------- the big jar: stands by the tray, then is tipped out and laid down at the last station ---------- */
  const jm = new THREE.Matrix4(), jp = new THREE.Vector3(), jq = new THREE.Quaternion(), je = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const KEYS = [   // S, x, y, z, tilt, turn. The jar changes station while it is out of the picture.
    [1.2, 2.4, 0, -1.6, 0, 0], [1.42, 4.4, 5, -0.6, 1.5, 0.05], [1.56, 4.4, 5.8, -0.4, 2.0, 0.05], [1.72, 4.4, 5.6, -0.6, 2.03, 0.05], [1.97, 4.2, BIG.R, -1.7, Math.PI / 2, 0.16],
  ];
  function jarPose(at) {
    if (at < 0.9) return jm.compose(JAR0, jq.identity(), one);
    let i = 0; while (i < KEYS.length - 2 && at > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = THREE.MathUtils.smoothstep(at, a[0], b[0]), L = (n) => a[n] + (b[n] - a[n]) * t;
    jp.set(STATION[2] + L(1), L(2), L(3));
    return jm.compose(jp, jq.setFromEuler(je.set(0, L(5), L(4), 'YXZ')), one);
  }

  /* ---------- put every coin where it belongs for this frame ---------- */
  const mat = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), spin = new THREE.Quaternion(), axis = new THREE.Vector3();
  const size = new THREE.Vector3(), mouth = new THREE.Vector3(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
  const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const soft = (t) => t * t * (3 - 2 * t);
  let intro = reduced.matches ? 99 : 0;      // seconds since the first drop began
  const INTRO_END = 3.1;
  function fall(t) {                         // height above rest: falls, then one small bounce
    if (t <= 0) return 1;
    if (t < 0.7) return 1 - (t / 0.7) ** 2;
    if (t < 1) return Math.sin((t - 0.7) / 0.3 * Math.PI) * 0.012;
    return 0;
  }
  function tumble(it, t, turns) {
    const a = it.seed * 6.283;
    quat.multiply(spin.setFromAxisAngle(axis.set(Math.cos(a), 0, Math.sin(a)), t * Math.PI * 2 * turns));
  }
  /** Writes the coin's place into pos and quat, and returns its brightness. */
  function placeSpent(it, at) {
    const start = 0.06 + it.order * 0.3 + it.seed * 0.1, t = ramp(at, start, start + 0.5);
    if (t <= 0) { pos.copy(it.tray.p); quat.copy(it.tray.q); return it.tray.shade; }
    if (t >= 1) { pos.copy(it.jar.p); quat.copy(it.jar.q); return it.jar.shade; }
    const fly = Math.min(1, t / 0.74), sink = ramp(t, 0.74, 1);
    a3.set(it.jx + (it.jar.p.x - it.jx) * 0.4, it.mouth + 1.1, it.jz + (it.jar.p.z - it.jz) * 0.4);
    if (!sink) {
      const k = ease(fly);
      pos.lerpVectors(it.tray.p, a3, k);
      pos.y += Math.sin(Math.PI * Math.min(1, fly * 1.02)) * (2.5 + it.seed * 4.5);
      pos.z += Math.sin(Math.PI * k) * (it.seed - 0.5) * 7;
    } else {
      const s = sink * sink;
      pos.set(a3.x + (it.jar.p.x - a3.x) * s, a3.y + (it.jar.p.y - a3.y) * s, a3.z + (it.jar.p.z - a3.z) * s);
    }
    quat.slerpQuaternions(it.tray.q, it.jar.q, t);
    tumble(it, soft(t), 3 + Math.round(it.seed * 2));
    return it.tray.shade + (it.jar.shade - it.tray.shade) * t;
  }
  function placeLeft(it, at, jar) {
    const start = 1.36 + it.order * 0.27 + it.seed * 0.02, t = ramp(at, start, start + 0.24);
    if (t >= 1) { pos.copy(it.stack.p); quat.copy(it.stack.q); return it.stack.shade; }
    pos.copy(it.local.p).applyMatrix4(jar);
    quat.copy(it.local.q).premultiply(jq);
    if (t <= 0) return it.local.shade;
    // Slide along the glass to the lip, then drop onto the right pile
    mouth.set((it.seed - 0.5) * 2, BIG.T + 0.1, 0).applyMatrix4(jar); mouth.y -= 0.7; mouth.z += (hash(it.seed * 99) - 0.5) * 1.8;
    const k = ramp(t, 0, 0.42);
    if (k < 1) pos.lerp(mouth, k * k);
    else {
      const f = ramp(t, 0.42, 1);
      pos.lerpVectors(mouth, it.stack.p, soft(f));
      pos.y = mouth.y + (it.stack.p.y - mouth.y) * f * f + Math.sin(f * Math.PI) * 0.8;
    }
    quat.slerp(it.stack.q, soft(t));
    tumble(it, soft(t), 2);
    return it.local.shade + (it.stack.shade - it.local.shade) * t;
  }
  function putCoins() {
    const jar = jarPose(S);
    let n = 0;
    const seeSpent = S < 1.98, seeLeft = S < 0.9 || S > 1.02;
    const here = S < 0.25 ? 1 - S * 4 : 0;
    for (const it of items.values()) {
      if (it.left ? !seeLeft : !seeSpent) continue;
      if (n >= MAX - 6) break;
      let shade = it.left ? placeLeft(it, S, jar) : placeSpent(it, S), shown = 1;
      if (intro < INTRO_END && here) {
        const start = it.left ? 0.25 + (1 - it.order) * 1.5 : 0.1 + it.day / 31 * 1.1 + Math.min(0.9, (it.tray.p.y) * 0.28) + it.seed * 0.08;
        const f = (intro - start) / 0.85, up = fall(f);
        if (it.left && up > 0.02) { const s = Math.min(1, up * 3); pos.x += (JAR0.x - pos.x) * s * 0.35; pos.z += (JAR0.z - pos.z) * s * 0.35; }
        pos.y += up * 13 * here;
        if (up > 0.02) tumble(it, up, 2);
        if (f <= 0) shown = 0;
      }
      if (it.day) pos.y += lift[it.day] * here;
      if (it.tt < 1) {                       // the figures changed: hop from the old place to the new one
        const t = Math.max(0, it.tt), k = soft(t);
        if (it.gone) { pos.copy(it.from); quat.copy(it.fromQ); pos.y += t * 3; shown = 1 - k; }
        else if (it.drop) { pos.y += fall(t) * 9; if (t <= 0) shown = 0; else tumble(it, 1 - t, 1); }
        else if (it.from) {
          const far = it.from.distanceTo(pos);
          pos.lerpVectors(it.from, b3.copy(pos), k);
          pos.y += Math.sin(t * Math.PI) * Math.min(5, far * 0.6);
          quat.slerpQuaternions(it.fromQ, axisQ.copy(quat), k);
        }
      }
      (it.last ||= new THREE.Vector3()).copy(pos); (it.lastQ ||= new THREE.Quaternion()).copy(quat);
      coins.setMatrixAt(n, mat.compose(pos, quat, size.setScalar(Math.max(shown, 1e-3))));
      const c = it.left ? null : colors[it.cat];
      tint.setXYZW(n, c ? c.r : 1, c ? c.g : 1, c ? c.b : 1, c ? 1 : 0);
      shadeOf.setX(n, shade);
      n++;
    }
    if (S > 0.05 && S < 1.95) jars.forEach((j, i) => {
      const { k, ky } = jarSize, on = reduced.matches ? 1 : ramp(S, 0.885 + i * 0.01, 0.94 + i * 0.01), c = colors[j.cat];
      pos.set(j.x, j.y + SMALL.T * ky + (0.16 + SIGN * COIN.r) * k + (1 - on * on) * 5, j.z);
      quat.setFromAxisAngle(axis.set(1, 0, 0), Math.PI / 2 - 0.1).premultiply(spin.setFromAxisAngle(UP, -0.1 + (1 - on) * 5));
      coins.setMatrixAt(n, mat.compose(pos, quat, size.setScalar(on ? SIGN * k : 1e-3)));
      tint.setXYZW(n, c.r, c.g, c.b, 1); shadeOf.setX(n, 1);
      n++;
    });
    coins.count = n;
    coins.instanceMatrix.needsUpdate = tint.needsUpdate = shadeOf.needsUpdate = true;
    return jar;
  }
  const axisQ = new THREE.Quaternion();

  function putProps(jar) {
    bigJar.matrixAutoUpdate = false; bigJar.matrix.copy(jar);
    bigJar.visible = S < 0.9 || S > 1.02;
    markMesh.rotation.y = views[0].az + Math.PI - MARK_ARC / 2;
    marks.material.opacity = 1 - ramp(S, 1.15, 1.35); markMesh.visible = marks.material.opacity > 0;
    trayGroup.visible = S < 0.9;

    let p = 0;
    const pool = (x, y, z, w, d, turn = 0) => pools.setMatrixAt(p++, mat.compose(pos.set(x, y, z), quat.setFromAxisAngle(UP, turn), size.set(w, 1, d)));
    if (bigJar.visible) {
      a3.setFromMatrixPosition(jar);
      const low = Math.max(0, 1 - Math.abs(S < 0.9 ? 0 : S > 1.75 ? a3.y - BIG.R : a3.y) / 2);
      if (S < 1.5) pool(a3.x, 0.006, a3.z, BIG.R * 3.76 * low, BIG.R * 3.76 * low);
      else { b3.set(0, BIG.T * 0.47, 0).applyMatrix4(jar); pool(b3.x, 0.006, b3.z, BIG.T * 1.55 * low, BIG.R * 3 * low); }
    }
    const row = S > 0.05 && S < 1.95;
    smallGlass.visible = lids.visible = row; plank.visible = row && stacked;
    blocks.visible = S > 1.02; const rise = ramp(S, 1.24, 1.5); sunGroup.visible = rise > 0;
    for (const m of sunGroup.children) m.material.opacity = rise;
    sunGroup.position.set(STATION[2] + (stacked ? 0 : 1.2), 0, -1.7); sunGroup.rotation.y = (2 - S) * 0.9;
    dayNames.forEach((f, i) => { f.mesh.visible = blocks.visible && i < piles.length; });
    if (row) {
      const { k, ky } = jarSize;
      jars.forEach((j, i) => {
        quat.identity();
        smallGlass.setMatrixAt(i, mat.compose(pos.set(j.x, j.y, j.z), quat, size.set(k, ky, k)));
        const on = reduced.matches ? 1 : ramp(S, 0.885 + i * 0.01, 0.94 + i * 0.01), drop = (1 - on * on);
        lids.setMatrixAt(i, mat.compose(pos.set(j.x, j.y + SMALL.T * ky - 0.32 * k + drop * 5, j.z), quat, size.setScalar(on ? k : 1e-3)));
        lids.setColorAt(i, colors[j.cat]);
        pool(j.x, j.y + 0.006, j.z, SMALL.R * 3.76 * k, SMALL.R * 3.76 * k);
      });
      smallGlass.instanceMatrix.needsUpdate = lids.instanceMatrix.needsUpdate = lids.instanceColor.needsUpdate = true;
      plank.position.set(STATION[1], jars[0].y - 0.13, -0.5); plank.scale.set(jarSize.k, 1, jarSize.k);
    }
    pools.count = p; pools.instanceMatrix.needsUpdate = true;
    if (blocks.visible) {
      quat.identity();
      piles.forEach((q, i) => {
        // The blocks pop up one after the other while the jar arrives
        const on = reduced.matches ? 1 : ramp(S, 1.36 + i * 0.03, 1.5 + i * 0.03), tallness = Math.max(1e-3, 1 - (1 - on) ** 3), y = BLOCK.h / 2 * tallness;
        blocks.setMatrixAt(i, mat.compose(pos.set(q.x, y, q.z), quat, size.set(1, tallness, q.deep)));
        blocks.setColorAt(i, tone.set(BRIGHT[i % 7][0]));
        dayNames[i].mesh.scale.y = tallness; dayNames[i].mesh.position.set(q.x, y, q.z + BLOCK.d / 2 * q.deep + 0.006);
        if (on < 0.05) dayNames[i].mesh.visible = false;
      });
      blocks.count = piles.length; blocks.instanceMatrix.needsUpdate = blocks.instanceColor.needsUpdate = true;
    }
  }
  const tone = new THREE.Color(), DAY = new THREE.Color(GROUND), DAWN = new THREE.Color('#FFE6AE'), SKY = new THREE.Color('#7CCBEE');
  let ground01 = -1;
  /** The ground turns from orange to sky blue on the way to the last station. The page behind it follows. */
  function colourGround() {
    const t = THREE.MathUtils.smoothstep(S, 1.12, 1.5);
    if (t === ground01) return;
    ground01 = t;
    if (t < 0.5) scene.background.lerpColors(DAY, DAWN, t * 2); else scene.background.lerpColors(DAWN, SKY, t * 2 - 1);
    shade2.lerpColors(WARM, COOL, t);
    document.documentElement.style.setProperty('--ground', `#${scene.background.getHexString()}fc`);
  }
  const WARM = new THREE.Color('#7A3300'), COOL = new THREE.Color('#0B3A66'), shade2 = ground.material.color;

  function look() {
    const leg = S < 1 ? 0 : 1, t = ease(leg ? ramp(S, 1, 1.6) : ramp(S, 0.06, 0.84)), a = views[leg], b = views[leg + 1], view = {};
    for (const f in a) view[f] = a[f] + (b[f] - a[f]) * t;
    const away = Math.sin(t * Math.PI);
    view.dist *= 1 + away * 0.4 + Math.sin(ramp(S, 1.3, 1.97) * Math.PI) * 0.22;     // step back while things fly
    view.az += aim.x * 0.06;
    view.el -= aim.y * 0.03;
    setCamera(view);
    // The lamp follows the camera along the table and lights only what is in the picture
    const reach = view.reach * (1.08 + away * 0.8), c = sun.shadow.camera;
    sun.target.position.set(view.tx, view.ty * 0.6, view.tz); sun.position.copy(sun.target.position).addScaledVector(SUN, 45);
    c.left = c.bottom = -reach; c.right = c.top = reach; c.updateProjectionMatrix();
  }

  /* ---------- the loop only runs while something is changing ---------- */
  let running = false, visible = true, dead = false, last = 0, manual = false;
  const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

  function step(dt) {
    let busy = false;
    const go = (from, to, rate, eps) => {
      if (Math.abs(to - from) <= eps) return to;
      busy = true;
      return damp(from, to, rate, dt);
    };
    S = reduced.matches ? Math.round(goalS) : go(S, goalS, 6, 0.0004);
    aim.x = go(aim.x, reduced.matches ? 0 : aim.gx, 4, 0.002);
    aim.y = go(aim.y, reduced.matches ? 0 : aim.gy, 4, 0.002);
    for (let d = 1; d <= M.DAY_COUNT; d++) lift[d] = reduced.matches ? (d === active ? LIFT : 0) : go(lift[d], d === active ? LIFT : 0, 13, 0.002);
    if (intro < INTRO_END) { intro += dt; busy = true; }
    if (views !== goalViews) {
      const settled = !busy;
      views = views.map((view, i) => Object.fromEntries(Object.entries(view).map(([f, n]) => [f, reduced.matches ? goalViews[i][f] : go(n, goalViews[i][f], 5, 0.002)])));
      if (settled && !busy) views = goalViews;
    }
    for (const [k, it] of items) if (it.tt < 1) {
      busy = true;
      it.tt = Math.min(1, it.tt + dt / 0.9);
      if (it.tt === 1) { it.from = null; it.drop = false; if (it.gone) items.delete(k); }
    }
    return busy;
  }
  function draw() {
    if (!views.length) return;
    colourGround(); look(); putProps(putCoins());
    placePanels(); placeLabels(); placeCard();
    renderer.render(scene, camera);
  }
  function frame(now) {
    if (!running || manual) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const busy = step(dt);
    draw();
    if (busy) requestAnimationFrame(frame);
    else running = false;
  }
  function wake() {
    if (running || dead || manual || !visible || document.hidden || !views.length) return;
    running = true; last = performance.now();
    requestAnimationFrame(frame);
  }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else running = false; }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else wake(); });
  addEventListener('scroll', () => { readScroll(); wake(); }, { passive: true });
  let seenSize = '';
  function resize() {
    const now = stage.clientWidth + 'x' + stage.clientHeight;
    if (now === seenSize || dead) return;
    seenSize = now;
    measure(); readScroll(); running = false; wake();
  }
  new ResizeObserver(resize).observe(stage);
  reduced.addEventListener('change', wake);
  M.onChange((what) => { if (what === 'lang') { dates.redraw(); for (const p of dayNames) p?.redraw(); } });
  M.onChange(() => {
    if (dead) return;
    readData(false);
    if (width) goalViews = fitViews();
    if (active) fillCard();
    wake();
  });

  resize();
  document.fonts?.ready.then(() => { if (!dead) { measure(); wake(); } });
  readScroll();
  if (goalS > 0.02) { S = goalS; intro = INTRO_END; }        // opened part-way down: no drop
  wake();

  /* Test and screenshot hook. It stops the loop and draws exactly one frame:
       monthlyPreview.renderAt(1)        jars (0 the month, 1 jars, 2 days to come, fractions in between)
       monthlyPreview.renderAt(0, 0.9)   the month, 0.9 s into the opening drop
       monthlyPreview.renderAt(0, 9, 12) the month with day 12 lifted
       monthlyPreview.play()             hands control back to scrolling  */
  window.monthlyPreview = {
    renderAt(at, seconds = 99, day = null) {
      manual = true; running = false;
      S = goalS = at; intro = seconds; aim.x = aim.y = 0;
      for (const [k, it] of items) if (it.gone) items.delete(k);
      active = null; lift.fill(0);
      readData(true); views = goalViews;
      if (day) { setActive(day); lift[day] = LIFT; } else card.hidden = true;
      draw();
    },
    play() { manual = false; readScroll(); wake(); },
    info: () => ({ S, goalS, running, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, coins: coins.count, value: plan.value, left: plan.left }),
  };
}
