/* One apple. Scrolling peels it in a single ribbon, then it opens into six wedges, one for each generation on the farm. */
import * as THREE from './lib/three-0.188.0.module.min.js';

const TAU = Math.PI * 2, TURNS = 6, { sin, cos, exp, abs, min, max, PI } = Math;
const sm = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// the outline of an apple, from the stem hollow (t = 0) to the blossom end (t = 1)
function shape(t, th) {
  const f = t * PI, lobes = 1 + .034 * cos(5 * th + .4) * sm(.45, .95, t) + .02 * cos(2 * th + 1) * sm(0, .4, t);
  const x = Math.pow(sin(f), .88) * (1.0 + .13 * cos(f) - .035 * cos(2 * f)) * lobes;
  const y = .95 * cos(f) - .50 * exp(-((f / .40) ** 2)) + .34 * exp(-(((PI - f) / .40) ** 2)) - .03 * cos(5 * th + .4) * sm(.7, .95, t) + .035 * cos(th - .6) * sin(f);
  return [x, y];
}
const at = (t, th, off = 0, out = new THREE.Vector3()) => {
  const [x, y] = shape(t, th); if (!off) return out.set(x * cos(th), y, x * sin(th));
  const e = .004, [xa, ya] = shape(max(0, t - e), th), [xb, yb] = shape(min(1, t + e), th); let nx = -(yb - ya), ny = xb - xa; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
  return out.set((x + nx * off) * cos(th), y + ny * off, (x + nx * off) * sin(th));
};

const NOISE = `
  float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  vec3 skin(float th, float t){
    vec3 d = vec3(cos(th),sin(th),0.); float s = n3(vec3(d.xy*7.,t*1.6))*.55 + n3(vec3(d.xy*19.,t*3.))*.30 + n3(vec3(d.xy*44.,t*5.))*.15;
    float blush = .5+.5*cos(th-1.1); float r = smoothstep(.16,.62,s+.26*blush-.16*smoothstep(.62,1.,t));
    vec3 gold = vec3(.62,.33,.05), red = vec3(.47,.010,.018), dark = vec3(.20,.002,.012);
    vec3 c = mix(gold,mix(red,dark,smoothstep(.5,.85,s)*.8),r);
    c = mix(c,vec3(.34,.36,.06),smoothstep(.17,.03,t+(s-.5)*.12)); c = mix(c,vec3(.42,.36,.08),smoothstep(.91,.985,t+(s-.5)*.05));
    vec3 q = vec3(d.xy*15.,t*24.), i = floor(q); float dots = 1.; vec3 o = vec3(h31(i),h31(i+7.),h31(i+13.))*.6+.2; dots = smoothstep(.10,.03,length(fract(q)-o))*step(.45,h31(i+3.));
    return mix(c,vec3(.80,.50,.24),dots*.6*smoothstep(.05,.2,t));
  }`;

export function makeApple(canvas, opts) {
  const small = matchMedia('(max-width: 760px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .98; renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 60);

  // a simple studio for the shine: one big window, a strip light and a warm floor
  const room = new THREE.Scene(); room.background = new THREE.Color(.20, .25, .36);
  const lamp = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  lamp(5, 6, -6, 4.5, 5, '#fff6e6', 9); lamp(1.4, 8, 7, 2, 2, '#dfeaff', 7); lamp(14, 14, 0, -7, 0, '#ffcf8a', .9); lamp(8, 3, 0, 8, -3, '#ffffff', 3);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, .03).texture; pm.dispose();
  const key = new THREE.DirectionalLight('#fff1dc', 2.5); key.position.set(-4, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight('#cfe0ff', 1.3); rim.position.set(5, 1.5, -4); scene.add(rim);

  const u = { cut: { value: 0 } };
  const world = new THREE.Group(), apple = new THREE.Group(), pieces = new THREE.Group(); world.add(apple); scene.add(world); apple.add(pieces);

  /* the skin: drawn only where the knife has not been yet */
  const skinMat = new THREE.MeshPhysicalMaterial({ roughness: .36, clearcoat: .75, clearcoatRoughness: .16, envMapIntensity: .95 });
  skinMat.onBeforeCompile = s => {
    s.uniforms.cut = u.cut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 tt; varying vec2 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = tt;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vT; uniform float cut; ${NOISE}`).replace('#include <color_fragment>', `
      float turn = vT.x + ${TAU}*ceil(vT.y*${TURNS}. - vT.x/${TAU}); if (turn < cut) discard; diffuseColor.rgb = skin(vT.x,vT.y);`);
  };
  const A = small ? 120 : 168, B = small ? 92 : 128;
  const shell = (() => {
    const g = new THREE.BufferGeometry(), p = [], t2 = [], ix = [], v = new THREE.Vector3();
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const t = .002 + .996 * j / B, th = i / A * TAU; at(t, th, .016, v); p.push(v.x, v.y, v.z); t2.push(th, t); }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('tt', new THREE.Float32BufferAttribute(t2, 2)); g.setIndex(ix); g.computeVertexNormals();
    const n = g.attributes.normal; for (let j = 0; j <= B; j++) { const a = j * (A + 1), b = a + A, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z); n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
    return new THREE.Mesh(g, skinMat);
  })();
  apple.add(shell);

  /* the flesh: six wedges that sit together until the peel is off */
  const fleshMat = new THREE.MeshPhysicalMaterial({ roughness: .48, clearcoat: .35, clearcoatRoughness: .4, envMapIntensity: .62 });
  fleshMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cc; varying vec3 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = cc;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vC; ${NOISE}
      float seed(vec2 p, vec2 c, float a){ p-=c; p=mat2(cos(a),sin(a),-sin(a),cos(a))*p; return length(vec2(p.x/(.062*(1.-.62*smoothstep(-.03,.15,p.y))),p.y/.135)); }`).replace('#include <color_fragment>', `
      vec2 q = vC.xy; float g = n3(vec3(q*26.,1.))*.5+n3(vec3(q*9.,4.))*.5; vec3 fl = mix(vec3(.80,.60,.26),vec3(.86,.70,.38),g);
      if (vC.z > .5) {                                           // the cut faces: a paler middle, the core and the pips
        float e = vC.z-1.; fl = mix(fl,vec3(.56,.58,.16),smoothstep(.93,1.,e)*.75);
        float core = length(vec2(q.x/.40,(q.y-.02)/.46)); fl = mix(fl,vec3(.55,.50,.17),smoothstep(.05,.0,abs(core-1.))*.55); fl = mix(fl,vec3(.90,.74,.42),smoothstep(1.,.6,core)*.5);
        float pod = length(vec2((q.x-.145)/.125,(q.y+.0)/.25)); fl = mix(fl,vec3(.42,.26,.08),smoothstep(1.,.86,pod)*.72);
        float sd = seed(q,vec2(.150,-.02),.0); fl = mix(fl,mix(vec3(.13,.042,.012),vec3(.30,.11,.03),smoothstep(.10,.0,length(q-vec2(.12,.03)))),smoothstep(1.,.90,sd));
      }
      diffuseColor.rgb = fl;`);
  };
  const wedges = []; const W = small ? 14 : 20, R = 12;
  for (let k = 0; k < 6; k++) {
    const p = [], c = [], ix = [], a0 = k * TAU / 6 + .25, v = new THREE.Vector3(); let base = 0;
    for (let j = 0; j <= B; j++) for (let i = 0; i <= W; i++) { const t = .002 + .996 * j / B, th = a0 + i / W * TAU / 6; at(t, th, 0, v); p.push(v.x, v.y, v.z); c.push(th * 1.4, t * 3, 0); }
    for (let j = 0; j < B; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i, b = a + W + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    base = p.length / 3;
    for (const [th, flip] of [[a0, 1], [a0 + TAU / 6, 0]]) {
      for (let j = 0; j <= B; j++) for (let i = 0; i <= R; i++) { const [x, y] = shape(.002 + .996 * j / B, th), s = i / R; p.push(x * s * cos(th), y * s, x * s * sin(th)); c.push(x * s, y * s, 1 + s); }
      for (let j = 0; j < B; j++) for (let i = 0; i < R; i++) { const a = base + j * (R + 1) + i, b = a + R + 1; flip ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1); }
      base = p.length / 3;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('cc', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.Mesh(g, fleshMat), mid = a0 + TAU / 12; m.userData = { dir: new THREE.Vector3(cos(mid), 0, sin(mid)), axis: new THREE.Vector3(-sin(mid), 0, cos(mid)), k }; wedges.push(m); pieces.add(m);
  }

  /* stem and leaf */
  const top = new THREE.Group(); apple.add(top);
  top.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .38, 0], [.015, .62, .0], [.06, .88, .02], [.15, 1.12, .05]].map(a => new THREE.Vector3(...a))), 20, .034, 10), new THREE.MeshStandardMaterial({ color: '#5A3A1C', roughness: .8 })));
  {
    const g = new THREE.PlaneGeometry(1, 1, 22, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + .5, y = p.getY(i) * 2, w = .22 * Math.pow(sin(PI * Math.pow(x, .8)), .85); p.setXYZ(i, x * .86, .10 * sin(x * 2.6) - .10 * abs(y) * w * 3 * -1 - x * x * .16, y * w); } g.computeVertexNormals();
    const leaf = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#1F8A35', roughness: .5, clearcoat: .3, side: THREE.DoubleSide })); leaf.position.set(.08, .92, .03); leaf.rotation.set(.35, -.25, .5); top.add(leaf);
  }

  /* the ribbon of peel */
  const SEG = small ? 330 : 460, ACR = 6, END = TAU * (TURNS + 1), rp = new Float32Array((SEG + 1) * (ACR + 1) * 3), rn = new Float32Array(rp.length), rt = new Float32Array((SEG + 1) * (ACR + 1) * 2), ri = [];
  for (let i = 0; i <= SEG; i++) for (let j = 0; j <= ACR; j++) { const T = i / SEG * END, k = (i * (ACR + 1) + j) * 2; rt[k] = T; rt[k + 1] = min(.998, max(.002, (T / TAU - j / ACR) / TURNS)); }
  for (let i = 0; i < SEG; i++) for (let j = 0; j < ACR; j++) { const a = i * (ACR + 1) + j, b = a + ACR + 1; ri.push(a, b, a + 1, b, b + 1, a + 1); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage)); rg.setAttribute('normal', new THREE.BufferAttribute(rn, 3).setUsage(THREE.DynamicDrawUsage)); rg.setAttribute('tt', new THREE.BufferAttribute(rt, 2)); rg.setIndex(ri);
  const peelMat = new THREE.MeshPhysicalMaterial({ roughness: .38, clearcoat: .6, clearcoatRoughness: .2, side: THREE.DoubleSide, envMapIntensity: .9 });
  peelMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 tt; varying vec2 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = tt;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vT; ${NOISE}`).replace('#include <color_fragment>', `diffuseColor.rgb = gl_FrontFacing ? skin(vT.x,vT.y) : mix(vec3(.74,.60,.28),vec3(.84,.72,.40),n3(vec3(vT.x*6.,vT.y*60.,2.)));`);
  };
  const ribbon = new THREE.Mesh(rg, peelMat); ribbon.frustumCulled = false; world.add(ribbon);

  const AZ = .62;              // the side of the apple where the knife sits
  const v0 = new THREE.Vector3();
  function peel(cut, time, drop) {
    const tc = min(1, cut / TAU / TURNS), hold = at(min(.99, max(.02, tc - .5 / TURNS)), cut, .016, v0), rh = Math.hypot(hold.x, hold.z), yh = hold.y, dx = cos(AZ), dz = sin(AZ);
    const show = Math.ceil(min(1, cut / END) * SEG); rg.setDrawRange(0, show * ACR * 6);
    let psi = 0, last = 0, k = 0; const mids = [];
    for (let i = show; i >= 0; i--) {               // from the knife back to the start of the peel
      const T = min(cut, i / SEG * END), d = cut - T, t = min(1, max(0, (T / TAU - .5) / TURNS)), own = max(.16, shape(t, T)[0]), curl = .17 + own * .27; psi += (d - last) * min(1.5, own / curl); last = d;
      mids[i] = [T, d, t, own, curl, psi];
    }
    for (let i = 0; i <= show; i++) {
      const [T, d, , , curl, ps] = mids[i], b = sm(.05, 1.25, d), ang = AZ - ps, sway = sin(time * .9 - d * .16) * .035 * min(1, d * .12), out = rh - curl + sm(.0, 3.4, d) * (1.40 - rh + curl * 1.35);
      const cx = out * dx + sway * 1.6, cz = out * dz + sway, fall = d * .062 + .12 * sm(0, 2.5, d) + d * d * .0011, tilt = .32 * b;
      for (let j = 0; j <= ACR; j++) {
        const w = j / ACR, tt = min(.998, max(.002, (T / TAU - w) / TURNS)), az = AZ - d; k = (i * (ACR + 1) + j) * 3;
        const [sx, sy] = shape(tt, T), ex = sx + .022, wide = min(1, T / TAU * 1.1) * min(1, (END - T) / TAU * 1.1 + .06);
        const hy = yh - fall + (w < .5 ? 1 : -1) * abs(.5 - w) * .40 * wide, hr = curl + (w - .5) * tilt * .30 + .05 * (1 - (2 * w - 1) ** 2);
        const ax = ex * cos(az), az2 = ex * sin(az), hx = cx + hr * cos(ang), hz = cz + hr * sin(ang);
        rp[k] = ax + (hx - ax) * b; rp[k + 1] = sy + .012 + (hy - sy - .012) * b - drop; rp[k + 2] = az2 + (hz - az2) * b;
      }
    }
    // face directions, worked out from the neighbours
    const S = (ACR + 1) * 3;
    for (let i = 0; i <= show; i++) for (let j = 0; j <= ACR; j++) {
      const c = i * S + j * 3, a = i ? c - S : c, b2 = i < show ? c + S : c, l = j ? c - 3 : c, r = j < ACR ? c + 3 : c;
      const x1 = rp[b2] - rp[a], y1 = rp[b2 + 1] - rp[a + 1], z1 = rp[b2 + 2] - rp[a + 2], x2 = rp[r] - rp[l], y2 = rp[r + 1] - rp[l + 1], z2 = rp[r + 2] - rp[l + 2];
      let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const q = Math.hypot(nx, ny, nz) || 1; rn[c] = nx / q; rn[c + 1] = ny / q; rn[c + 2] = nz / q;
    }
    rg.attributes.position.needsUpdate = rg.attributes.normal.needsUpdate = true;
  }

  let w = 0, h = 0, tall = false;
  function size() {
    const r = canvas.getBoundingClientRect(); if (!r.width || (r.width === w && r.height === h)) return; w = r.width; h = r.height; tall = h > w; renderer.setPixelRatio(min(devicePixelRatio || 1, small ? 2 : w * h > 2.4e6 ? 1.25 : 1.75)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  // p: 0 whole, 1 fully peeled; open: 0 together, 1 six wedges apart
  function render(p, open, time, px, py) {
    const cut = p * END, idle = 1 - sm(0, .06, p); u.cut.value = cut + 1e-4; apple.rotation.y = -(AZ - cut) * 1 + 0; apple.rotation.y = cut - AZ;            // the turning brings the uncut skin to the knife
    apple.rotation.y += idle * sin(time * .35) * .22; shell.visible = p < .9995; ribbon.visible = p > .002 && open < .55;
    if (ribbon.visible) peel(cut, time, sm(0, .5, open) ** 2 * 9);
    top.scale.setScalar(1 - sm(.02, .22, open)); top.visible = open < .22;
    const e = sm(.10, .95, open); for (const m of wedges) { const { dir, axis, k } = m.userData, s = sm(0, 1, min(1, max(0, e * 1.35 - k * .05))); m.position.copy(dir).multiplyScalar(s * .62); m.position.y = s * -.12; m.quaternion.setFromAxisAngle(axis, s * -.62); }
    const wide = sm(0, .16, p) * (1 - sm(.0, .5, open));
    const rest = 1 - sm(0, .10, p); world.position.set(tall ? -.30 * wide : -.55 * wide + e * .95, (tall ? .52 : .12) * wide - .05 + rest * (tall ? .10 : -.34) - (tall ? e * .34 : 0), 0); world.scale.setScalar(1 - rest * (tall ? .06 : .12)); world.rotation.set(.16 + e * .74 + py * .05, px * .10, tall ? 0 : -.05 * idle);
    const back = tall ? 9.6 / min(1, w / h * 1.55) * (1 + e * .58) : 7.6 + e * 2.0; cam.position.set(0, .15, back * (opts.near || 1)); cam.lookAt(0, .0, 0); renderer.render(scene, cam);
  }
  return { size, render, renderer, scene, cam, THREE };
}
