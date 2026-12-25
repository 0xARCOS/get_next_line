// Escena 3D del tren. Todo depende solo del tiempo t, para que la página y el
// vídeo dibujen exactamente lo mismo.
import {
  AmbientLight, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry,
  CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Points,
  Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, WebGLRenderer,
  ACESFilmicToneMapping, AdditiveBlending,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const CELL = 1.08, BIG = 1.42, WAGON_Y = 2.35, TABLE_Z = 6.2, TABLE_Y = 1.25, BOARD_Z = -7.5, BOARD_Y = 15.4;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ez = x => { x = cl(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Convierte la grabación en una lista de sucesos con su momento. */
export function plan(rec) {
  const letters = [], ev = [];
  let wagon = 0, line = 0, start = 0;
  for (const e of rec.events) {
    if ('read' in e) {
      if (e.read === '') { if (ev.at(-1)?.kind !== 'end') ev.push({ kind: 'end', wagon, n: 0 }); continue; }
      ev.push({ kind: 'read', wagon, text: e.read, from: letters.length });
      [...e.read].forEach((ch, c) => letters.push({ ch, wagon, c, read: ev.length - 1 }));
      wagon++;
    } else if ('line' in e) {
      ev.push({ kind: 'line', line, text: e.line, start, keep: '' });
      for (let i = start; i < start + e.line.length; i++) Object.assign(letters[i], { line, q: i - start, out: ev.length - 1 });
      start += e.line.length; line++;
    } else if ('keep' in e) ev.at(-1).keep = e.keep;
  }
  while (ev.at(-1).kind === 'end') ev.pop();
  let max = 0, stash = 0;
  for (const e of ev) { if (e.kind === 'read') stash += e.text.length; max = Math.max(max, stash); if (e.kind === 'line') stash -= e.text.length; }
  const lines = ev.filter(e => e.kind === 'line');
  return { size: rec.size, letters, ev, wagons: wagon, max, lines, wide: Math.max(...lines.map(l => l.text.length)) };
}

export function world(canvas, { w, h, dpr = 1, shadow = 2048, font = 'Lilita' } = {}) {
  const gl = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(40, 1, .1, 900);
  scene.fog = new Fog('#1d2f63', 60, 330);
  const mat = (color, o = {}) => new MeshStandardMaterial({ color, roughness: .7, ...o });
  const mesh = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const box = (a, b, c, r = .12) => new RoundedBoxGeometry(a, b, c, 3, Math.min(r, a / 2.1, b / 2.1, c / 2.1));

  // Luces
  scene.add(new HemisphereLight('#7f9bff', '#2b3a78', 1.5), new AmbientLight('#5566aa', .5));
  const moon = new DirectionalLight('#cfe0ff', 2.1); moon.castShadow = true; moon.shadow.mapSize.set(shadow, shadow);
  Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -22, near: 1, far: 140 }); moon.shadow.bias = -.0006; moon.shadow.normalBias = .05;
  scene.add(moon, moon.target);
  const warm = [-9, 9].map(x => { const l = new PointLight('#ffb35a', 260, 34, 1.9); l.position.set(x, 9, 9); scene.add(l); return l; });

  // Cielo con aurora y estrellas
  const sky = new Mesh(new SphereGeometry(600, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, k: { value: 1 } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float t,k;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
        vec3 c=mix(vec3(.115,.19,.42),vec3(.018,.03,.12),smoothstep(0.,.55,y));
        float a=atan(v.x,-v.z);
        for(int i=0;i<3;i++){float f=float(i);float w=.16+f*.09+.07*n(vec2(a*2.6+t*.10+f*7.,f*3.))+.03*sin(a*7.+t*.5+f);
          float q=(y-w);float r=.55+.45*n(vec2(a*26.+f*9.,t*.6));
          c+=k*(mix(vec3(.10,.95,.62),vec3(.45,.30,1.),smoothstep(0.,.28,q)))*exp(-max(q,0.)*9.)*smoothstep(-.02,.012,q)*r*.42;}
        vec2 g=vec2(a*70.,v.y*95.);vec2 id=floor(g);float s=step(.985,h(id));vec2 o=fract(g)-.5;
        c+=s*smoothstep(.22,.0,length(o))*smoothstep(.03,.3,y)*(.6+.4*sin(t*2.+h(id+3.)*60.))*.9;
        gl_FragColor=vec4(c,1.);}`,
  }));
  scene.add(sky);

  // Nieve, montes y pinos
  const ground = new PlaneGeometry(1200, 700, 150, 90); ground.rotateX(-Math.PI / 2);
  { const p = ground.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.max(0, Math.abs(z) - 22); p.setY(i, (Math.sin(x * .043) * Math.cos(z * .05 + x * .01) + 1) * Math.min(1, d / 60) * 7 + (z < -110 ? Math.max(0, Math.sin(x * .021 + 2) + .5 * Math.sin(x * .057)) * Math.min(1, (-z - 110) / 90) * 46 : 0)); } ground.computeVertexNormals(); }
  const gm = mesh(ground, mat('#8fa9e8', { roughness: .95 })); gm.castShadow = false;
  const trees = 260, dummy = new Object3D();
  const parts = [[new CylinderGeometry(.35, .45, 1.6, 6), '#5a3a34', .8, 1], [new ConeGeometry(2.7, 4, 8), '#1d6a5c', 3, 1], [new ConeGeometry(2.1, 3.4, 8), '#23806a', 5, 1], [new ConeGeometry(1.4, 2.8, 8), '#e9f2ff', 6.9, 1]]
    .map(([g, c, y]) => { const m = new InstancedMesh(g, mat(c), trees); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return [m, y]; });
  for (let i = 0; i < trees; i++) {
    const side = rnd(i) < .72 ? -1 : 1, x = (rnd(i + .3) - .4) * 520, z = side < 0 ? -20 - rnd(i + .6) ** 1.6 * 120 : 27 + rnd(i + .6) * 60, s = .8 + rnd(i + .9) * .9;
    const d = Math.max(0, Math.abs(z) - 22), y = (Math.sin(x * .043) * Math.cos(z * .05 + x * .01) + 1) * Math.min(1, d / 60) * 7;
    for (const [m, py] of parts) { dummy.position.set(x, y + py * s - .3, z); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
  }

  // Vía
  const sleepers = new InstancedMesh(new BoxGeometry(.7, .2, 5), mat('#5b4038'), 420); sleepers.receiveShadow = true; sleepers.frustumCulled = false;
  for (let i = 0; i < 420; i++) { dummy.position.set((i - 120) * 1.9, .12, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); sleepers.setMatrixAt(i, dummy.matrix); } scene.add(sleepers);
  for (const z of [-1.55, 1.55]) mesh(new BoxGeometry(900, .28, .22), mat('#aebbd6', { metalness: .6, roughness: .35 }), 250, .36, z);

  // Estación: mesa donde se juntan las letras, y panel de frases
  const wood = mat('#8a4b38'), dark = mat('#26305e'), cream = mat('#fff1d2'), red = mat('#e23b3b', { roughness: .45 }), gold = mat('#ffc247', { roughness: .35, metalness: .3 });
  const lampM = new MeshBasicMaterial({ color: '#ffdf9a' });
  const station = new Group(); scene.add(station);
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.25, '#ffffff88'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new CanvasTexture(c); })();
  const glow = (color, s, o = 1, add = true) => { const p = new Sprite(new SpriteMaterial({ map: halo, color, opacity: o, transparent: true, depthWrite: false, blending: add ? AdditiveBlending : 1, fog: false })); p.scale.setScalar(s); return p; };

  // Locomotora
  const loco = new Group(); scene.add(loco); const wheels = [];
  mesh(box(9.6, .7, 3.4), dark, .2, 1.35, 0, loco);
  const boiler = mesh(new CylinderGeometry(1.45, 1.45, 6, 28), red, -1.4, 3.1, 0, loco); boiler.rotation.z = Math.PI / 2;
  for (const x of [-4, -1.6, .8]) { const r = mesh(new CylinderGeometry(1.52, 1.52, .28, 28), gold, x, 3.1, 0, loco); r.rotation.z = Math.PI / 2; }
  const face = mesh(new CylinderGeometry(1.25, 1.25, .3, 28), dark, -4.5, 3.1, 0, loco); face.rotation.z = Math.PI / 2;
  mesh(new CylinderGeometry(.85, .5, 1.9, 20), dark, -3, 5.2, 0, loco); mesh(new CylinderGeometry(.95, .95, .3, 20), gold, -3, 6.1, 0, loco); mesh(new SphereGeometry(.7, 18, 12), gold, -.6, 4.6, 0, loco);
  mesh(box(3, 3.6, 3.4), red, 3.2, 3.6, 0, loco); mesh(box(3.7, .4, 4.1), dark, 3.2, 5.6, 0, loco);
  for (const z of [-1.72, 1.72]) mesh(box(1.5, 1.3, .1), lampM, 3.2, 4.2, z, loco).castShadow = false;
  const plow = mesh(new ConeGeometry(1.9, 1.7, 4), gold, -5, 1, 0, loco); plow.rotation.set(0, Math.PI / 4, Math.PI / 2);
  mesh(new CylinderGeometry(.55, .55, .5, 20), gold, -4.8, 4.9, 0, loco).rotation.z = Math.PI / 2; mesh(new CylinderGeometry(.42, .42, .1, 20), lampM, -5.08, 4.9, 0, loco).rotation.z = Math.PI / 2;
  const flare = glow('#ffe2a0', 9), flare2 = glow('#ffb347', 26, .5); flare.position.set(-5.6, 4.9, 0); flare2.position.set(-5.7, 4.9, 0); loco.add(flare, flare2);
  const beam = mesh(new ConeGeometry(6, 34, 28, 1, true), new MeshBasicMaterial({ color: '#ffdf9a', transparent: true, opacity: .07, blending: AdditiveBlending, depthWrite: false, side: 2, fog: false }), -22, 4, 0, loco); beam.rotation.z = -Math.PI / 2; beam.castShadow = beam.receiveShadow = false;
  const wheel = (p, x, z, r) => { const g = new Group(); g.position.set(x, r + .45, z); const a = mesh(new CylinderGeometry(r, r, .3, 20), dark, 0, 0, 0, g); a.rotation.x = Math.PI / 2; const b = mesh(new CylinderGeometry(r * .5, r * .5, .36, 6), gold, 0, 0, 0, g); b.rotation.x = Math.PI / 2; g.userData.r = r; p.add(g); wheels.push(g); };
  for (const z of [-1.75, 1.75]) { for (const x of [-3, -.6, 3]) wheel(loco, x, z, x === 3 ? 1.1 : .85); }
  const puffs = [...Array(46)].map(() => { const s = glow('#dfe8ff', 1, .5, false); scene.add(s); return s; });

  // Copos
  const N = 1500, fl = new BufferGeometry(), fp = new Float32Array(N * 3); fl.setAttribute('position', new BufferAttribute(fp, 3));
  const snow = new Points(fl, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { z: { value: 1 } }, vertexShader: 'uniform float z;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(z*.016,z*.26/-p.z);a=clamp((-p.z-2.)/6.,0.,1.);}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,.85*a*smoothstep(.5,.15,d));}' })); snow.frustumCulled = false; scene.add(snow);

  // Letras
  const cube = box(.98, .98, .98, .16), mats = {};
  const letterMat = (ch, kind) => mats[ch + kind] ||= (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), nl = ch === '\n';
    g.fillStyle = nl ? '#f0353f' : kind === 'keep' ? '#ffc02e' : '#fff3d6'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#1c2660'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `104px ${font}`;
    if (nl) { g.fillStyle = '#fff'; g.fillRect(40, 24, 11, 82); g.beginPath(); g.moveTo(51, 26); g.lineTo(98, 44); g.lineTo(51, 64); g.fill(); } else g.fillText(ch, 64, 'gpqyj,'.includes(ch) ? 92 : 100);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
    return new MeshStandardMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: ch === ' ' ? .12 : nl ? .75 : .42, roughness: .55, transparent: ch === ' ', opacity: ch === ' ' ? .55 : 1 });
  })();

  let P, train, cars = [], cubes = [], boards = [], endless, caboose, tableGlow, sparks = [];
  const W = {
    cam, scene, station,
    size(w, h, d = dpr) { gl.setPixelRatio(d); gl.setSize(w, h, false); cam.aspect = w / h; W.w = w; W.h = h; snow.material.uniforms.z.value = h * d; },
    load(rec) {
      P = W.P = plan(rec); if (train) scene.remove(train); cubes.forEach(c => scene.remove(c)); station.clear();
      const len = P.size * CELL + 1.1; W.pitch = len + 1.1; train = new Group(); scene.add(train); cars = [];
      const car = (k, last) => {
        const g = new Group(); g.position.x = k * W.pitch; train.add(g);
        mesh(box(len, .5, 3.3), k % 3 === 0 ? mat('#1fa58f') : k % 3 === 1 ? mat('#3f6df0') : mat('#e8693f'), 0, 1.5, 0, g);
        for (const s of [-1, 1]) mesh(box(.3, .9, 3.3), gold, s * (len / 2 - .15), 1.95, 0, g);
        mesh(new BoxGeometry(1.3, .22, .4), dark, -len / 2 - .5, 1.3, 0, g);
        for (const z of [-1.6, 1.6]) for (const s of [-1, 1]) wheel(g, s * (len / 2 - 1.1), z, .55);
        if (last) { mesh(box(len * .8, 2.6, 2.9), red, 0, 3, 0, g); mesh(box(len * .9, .35, 3.5), dark, 0, 4.4, 0, g); for (const x of [-.25, .25]) mesh(box(len * .2, 1.1, .1), lampM, x * len, 3.2, 1.47, g).castShadow = false; const l = glow('#ff5a4a', 5); l.position.set(len / 2 + .2, 3, 0); g.add(l); }
        return g;
      };
      wheels.length = 6; for (let k = 0; k < P.wagons; k++) cars.push(car(k)); caboose = car(P.wagons, true);
      const K = 150; endless = [];
      const far = (g, m, y, z = 0, per = 1) => { const q = new InstancedMesh(g, m, K * per); q.frustumCulled = false; for (let i = 0; i < K; i++) for (let j = 0; j < per; j++) { dummy.position.set((P.wagons + i) * W.pitch + (per > 1 ? (j - (per - 1) / 2) * CELL : 0), y, z); dummy.scale.setScalar(1); dummy.updateMatrix(); q.setMatrixAt(i * per + j, dummy.matrix); if (per === 1) q.setColorAt(i, new Color(['#1fa58f', '#3f6df0', '#e8693f'][(P.wagons + i) % 3])); } train.add(q); endless.push(q); };
      far(box(len, .5, 3.3), mat('#fff'), 1.5); far(new BoxGeometry(len * .8, .7, 2.6), dark, .9); far(cube, new MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffdf9a', emissiveIntensity: .55 }), WAGON_Y, 0, P.size);
      cubes = P.letters.map(l => { const o = mesh(cube, letterMat(l.ch, '')); return o; });
      const tw = P.max * CELL + 1.6; W.tw = tw;
      mesh(box(tw, .5, 2.6), wood, 0, .5, TABLE_Z, station); for (const s of [-1, 1]) mesh(box(.35, 1.1, 2.6), gold, s * tw / 2, .8, TABLE_Z, station);
      mesh(box(tw + 6, .3, 5), mat('#7f97dc'), 0, .15, TABLE_Z, station);
      tableGlow = mesh(box(1, .12, 2.2), new MeshBasicMaterial({ color: '#ffb52e', transparent: true, opacity: 0 }), 0, .8, TABLE_Z, station); tableGlow.castShadow = false;
      const n = P.lines.length, bw = P.wide * CELL * BIG + 1.8, bh = n * 1.95 + 1.3; W.bw = bw; W.bh = bh;
      mesh(box(bw + .9, bh + .9, .7, .3), gold, 0, BOARD_Y - bh / 2, BOARD_Z - 1, station); mesh(box(bw, bh, .8, .2), mat('#141c46', { emissive: '#1a2458', emissiveIntensity: .8 }), 0, BOARD_Y - bh / 2, BOARD_Z - .85, station);
      for (const s of [-1, 1]) { mesh(new CylinderGeometry(.35, .45, BOARD_Y - bh + 1, 12), wood, s * bw * .38, (BOARD_Y - bh) / 2, BOARD_Z - 1, station); mesh(new CylinderGeometry(.16, .22, 7, 10), dark, s * (tw / 2 + 2), 3.5, TABLE_Z - .5, station); mesh(new SphereGeometry(.55, 16, 12), lampM, s * (tw / 2 + 2), 7.2, TABLE_Z - .5, station).castShadow = false; const g = glow('#ffb347', 9, .8); g.position.set(s * (tw / 2 + 2), 7.2, TABLE_Z - .4); station.add(g); warm[s < 0 ? 0 : 1].position.set(s * (tw / 2 + 1.6), 7.5, TABLE_Z + 2.5); }
      boards = [];
    },
    /** Desplazamiento del tren en el instante t (un suceso dura 1). */
    offset(t) {
      if (t < 0) return -t * 24; let x = 0;
      for (let i = 1; i < P.ev.length; i++) { const e = P.ev[i]; if (e.kind === 'line') continue; x = lerp(x, -e.wagon * W.pitch, ez((t - i) / .34)); }
      const L = P.ev.length + .3; if (t > L) x -= (t - L) ** 2 * 9; return x;
    },
    slot: s => (s - (P.max - 1) / 2) * CELL,
    onBoard: (line, q) => [(q - (P.lines[line].text.length - (P.lines[line].text.endsWith('\n') ? 2 : 1)) / 2) * CELL * BIG, BOARD_Y - 1.6 - line * 1.95, BOARD_Z + .15],
    place(i, t, off) {
      const l = P.letters[i], u0 = (t - l.read - .32 - (l.c / P.size) * .38) / .24;
      const home = [off + l.wagon * W.pitch + (l.c - (P.size - 1) / 2) * CELL, WAGON_Y, 0]; if (u0 <= 0) return { p: home, s: 1, r: 0, on: 0 };
      let base = 0, x = null; for (let k = 0; k < P.ev.length; k++) { const e = P.ev[k]; if (e.kind !== 'line' || k > l.out) continue; if (k === l.out) break; const nb = e.start + e.text.length; if (k > l.read) { const a = x ?? W.slot(i - base); x = lerp(a, W.slot(i - nb), ez((t - k - .55) / .35)); } base = nb; }
      x ??= W.slot(i - base); const k = ez(u0), T = [x, TABLE_Y + .02, TABLE_Z];
      const from = [(l.c - (P.size - 1) / 2) * CELL, WAGON_Y, 0]; let p = [lerp(from[0], T[0], k), lerp(from[1], T[1], k) + Math.sin(k * Math.PI) * 3.4, lerp(from[2], T[2], k)], s = 1, r = k < 1 ? k * Math.PI * 2 : 0;
      const u1 = (t - l.out - .06 - l.q * .02) / .42; if (u1 > 0) { const b = W.onBoard(l.line, l.q), q = ez(u1); p = [lerp(T[0], b[0], q), lerp(T[1], b[1], q) + Math.sin(q * Math.PI) * 3, lerp(T[2], b[2], q) + Math.sin(q * Math.PI) * 4]; s = lerp(1, BIG, q); r = q < 1 ? q * Math.PI * 2 : 0; }
      return { p, s, r, on: u1 >= 1 ? 2 : 1, hop: k < 1 };
    },
    proj(p) { const v = new Vector3(...p).project(cam); return [v.x * .5 + .5, .5 - v.y * .5, v.z]; },
    /** Dibuja el instante t. c: {eye,to,fov,shift}; o: opciones de efectos. */
    frame(t, c, o = {}) {
      const off = (o.offset ?? W.offset(t)), time = o.time ?? t; train.position.x = off; loco.position.x = off - W.pitch / 2 - 5;
      caboose.visible = !o.endless; endless.forEach(q => { q.visible = !!o.endless; });
      const spin = off / 1; wheels.forEach(g => { g.rotation.z = -spin / g.userData.r; });
      let keepFrom = null;
      P.letters.forEach((l, i) => { const a = W.place(i, t, off), m = cubes[i]; m.position.set(...a.p); m.scale.setScalar(a.s); m.rotation.set(-a.r, 0, 0);
        let kept = false; if (a.on === 1) for (let k = l.read + 1; k < (l.out ?? 1e9); k++) if (P.ev[k]?.kind === 'line' && t > k + .1 && t < k + 1.9) kept = true;
        m.material = letterMat(l.ch, kept && l.ch !== '\n' ? 'keep' : ''); if (kept) keepFrom = [Math.min(keepFrom?.[0] ?? 1e9, a.p[0]), Math.max(keepFrom?.[1] ?? -1e9, a.p[0])]; m.visible = o.hide ? !o.hide(l, a) : true; });
      tableGlow.visible = !!keepFrom; if (keepFrom) { tableGlow.scale.x = keepFrom[1] - keepFrom[0] + 1.5; tableGlow.position.x = (keepFrom[0] + keepFrom[1]) / 2; tableGlow.material.opacity = .75 + .25 * Math.sin(time * 8); }
      const v = o.speed ?? cl(-(W.offset(t + .02) - W.offset(t - .02)) / .04 / 6, 0, 24), px = loco.position.x - 3;
      puffs.forEach((s, i) => { const rate = 7, n = Math.floor(time * rate) - i, age = time - n / rate, k = age / (puffs.length / rate); s.position.set(px + age * v + (rnd(n) - .5) * k * 5 + age * .8, 6.4 + age * 3.2 - k * k * 6, (rnd(n + .5) - .5) * k * 6); s.scale.setScalar(1.2 + k * 5.5); s.material.opacity = .34 * (1 - k) * cl(age * 6); s.material.rotation = rnd(n) * 6; });
      for (let i = 0; i < N; i++) { const s = 1.4 + rnd(i) * 2.2, wind = (o.wind ?? 1.2) * time; const m = (a, b, r) => ((a % r) + r) % r + b; fp[i * 3] = c.eye[0] + m(rnd(i + .2) * 80 + wind * (1 + rnd(i)) + Math.sin(time + i) * .5 - c.eye[0], -40, 80); fp[i * 3 + 1] = m(rnd(i + .4) * 44 - time * s, 0, 44) + Math.max(0, c.eye[1] - 22); fp[i * 3 + 2] = c.eye[2] + m(rnd(i + .7) * 80 - c.eye[2], -40, 80); } fl.attributes.position.needsUpdate = true;
      sky.position.set(...c.eye); sky.material.uniforms.t.value = time; sky.material.uniforms.k.value = o.aurora ?? 1;
      const f = o.focus ?? c.to; moon.target.position.set(f[0], 0, 0); moon.position.set(f[0] + 26, 46, 38); moon.target.updateMatrixWorld();
      flare.scale.setScalar(o.flare ?? 9); flare2.scale.setScalar((o.flare ?? 9) * 2.8); warm.forEach(l => { l.intensity = 260 * (o.warm ?? 1); });
      cam.fov = c.fov ?? 40; cam.position.set(...c.eye); cam.up.set(Math.sin(c.roll ?? 0), Math.cos(c.roll ?? 0), 0); cam.lookAt(...c.to);
      if (c.shift) cam.setViewOffset(W.w, W.h, 0, c.shift * W.h, W.w, W.h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      gl.render(scene, cam);
    },
  };
  W.size(w, h, dpr); return W;
}
export { cl, ez, lerp, rnd };
