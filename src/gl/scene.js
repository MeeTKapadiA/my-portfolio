import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  LineSegments,
  LinearFilter,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { buildGem } from './gem';
import { buildClouds } from './shapes';

const CAM_Z = 9;
const FOV = 26;
const TEXT_Z = -1.5;
const TAN = Math.tan((FOV * Math.PI) / 360);

export const LIGHTS = {
  color: { bg: '#dce2e4', ink: '#11171a', mix: [1, 0, 0, 0] },
  uv: { bg: '#0c0922', ink: '#cfcaff', mix: [0, 1, 0, 0] },
  stress: { bg: '#0b0b0c', ink: '#eceae4', mix: [0, 0, 1, 0] },
  laser: { bg: '#08090b', ink: '#e8ecee', mix: [0, 0, 0, 1] },
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

const gemVertex = /* glsl */ `
  varying vec3 vObj; varying vec3 vN; varying vec3 vWorld;
  void main() {
    vObj = position; vN = normal;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const gemFragment = (planes) => /* glsl */ `
  #define PLANES ${planes}
  #define BOUNCES 7
  uniform vec4 uPl[PLANES];
  uniform mat4 uModel;
  uniform vec3 uCamO;
  uniform vec4 uMode;
  uniform vec3 uBg;
  uniform vec3 uInk;
  uniform sampler2D uText;
  uniform vec4 uTextRect; // centre xy, size zw, at z = TEXT_Z
  uniform float uBand;
  uniform float uHeat;
  varying vec3 vObj; varying vec3 vN; varying vec3 vWorld;

  float card(vec3 d, vec3 l, float k) { return smoothstep(k, k + 0.05, dot(d, normalize(l))); }

  vec3 env(vec3 o, vec3 d) {
    vec3 c = vec3(0.0);
    if (uMode.x > 0.001) {
      // Lightbox: bright surround, dark cards for contrast, and the name behind the stone.
      float v = mix(0.42, 1.12, smoothstep(-0.7, 0.75, d.y));
      v += 0.9 * card(d, vec3(-0.7, 0.8, 0.5), 0.9) + 0.7 * card(d, vec3(0.8, 0.35, 0.6), 0.93);
      v *= 1.0 - 0.86 * card(d, vec3(0.05, 0.1, 1.0), 0.86);
      v *= 1.0 - 0.7 * card(d, vec3(-1.0, -0.15, 0.25), 0.88);
      v *= 1.0 - 0.75 * card(d, vec3(0.75, -0.6, 0.3), 0.9);
      vec3 l = uBg * v;
      float z = -max(abs(d.z), 0.06);
      vec2 q = o.xy + d.xy * ((${TEXT_Z.toFixed(2)} - o.z) / z);
      vec2 uv = (q - uTextRect.xy) / uTextRect.zw + 0.5;
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0)
        l = mix(l, uInk * 0.7, textureLod(uText, uv, 0.0).a);
      c += l * uMode.x;
    }
    float sparks = 3.4 * card(d, vec3(-0.6, 0.9, 0.5), 0.955) + 2.6 * card(d, vec3(0.9, 0.5, 0.35), 0.97)
      + 2.2 * card(d, vec3(0.1, 1.0, -0.4), 0.95) + 1.6 * card(d, vec3(-0.9, -0.2, 0.5), 0.97)
      + 1.8 * card(d, vec3(0.4, -0.7, 0.7), 0.975) + 1.4 * card(d, vec3(-0.2, 0.35, 0.95), 0.985);
    float strip = smoothstep(0.82, 1.0, sin(atan(d.x, d.z) * 5.0 + d.y * 3.0)) * 0.32;
    c += uMode.w * (vec3(0.012, 0.014, 0.018) + vec3(0.92, 0.97, 1.0) * (sparks + strip));
    c += uMode.y * (vec3(0.05, 0.02, 0.16) + vec3(0.36, 0.2, 1.0) * (sparks * 0.9 + strip * 0.8));
    c += uMode.z * vec3(0.6) * (sparks * 0.14 + 0.3 + 0.45 * smoothstep(-0.2, 0.9, d.y));
    return c;
  }

  vec3 toWorldDir(vec3 d) { return normalize(mat3(uModel) * d); }

  void main() {
    if (vWorld.y > uBand) discard;
    vec3 n = normalize(vN);
    vec3 rd = normalize(vObj - uCamO);
    float cosI = clamp(-dot(rd, n), 0.0, 1.0);
    float F = 0.17 + 0.83 * pow(1.0 - cosI, 5.0);
    vec3 col = F * env(vWorld, toWorldDir(reflect(rd, n)));

    const vec3 ior = vec3(2.36, 2.42, 2.5);
    vec3 d = refract(rd, n, 1.0 / 2.42);
    vec3 p = vObj;
    vec3 att = vec3(1.0 - F);
    float travelled = 0.0;
    for (int b = 0; b < BOUNCES; b++) {
      float t = 1e5; vec3 nn = vec3(0.0, 1.0, 0.0);
      for (int i = 0; i < PLANES; i++) {
        float dn = dot(uPl[i].xyz, d);
        if (dn > 1e-5) {
          float ti = (uPl[i].w - dot(uPl[i].xyz, p)) / dn;
          if (ti < t) { t = ti; nn = uPl[i].xyz; }
        }
      }
      t = max(t, 0.0);
      p += d * t; travelled += t;
      vec3 wp = (uModel * vec4(p, 1.0)).xyz;
      float ci = dot(d, nn);
      for (int k = 0; k < 3; k++) {
        vec3 r = refract(d, -nn, ior[k]);
        if (dot(r, r) > 0.0) {
          float fr = 0.17 + 0.83 * pow(1.0 - clamp(dot(r, nn), 0.0, 1.0), 5.0);
          col[k] += att[k] * (1.0 - fr) * env(wp, toWorldDir(r))[k];
          att[k] *= fr;
        }
      }
      if (max(att.r, max(att.g, att.b)) < 0.02) break;
      d = reflect(d, nn);
    }
    col += att * env((uModel * vec4(p, 1.0)).xyz, toWorldDir(d)) * 0.6;

    // UV lamp: the stone itself glows.
    col += uMode.y * mix(vec3(0.02, 0.05, 0.4), vec3(0.25, 0.62, 1.0), smoothstep(3.0, 11.0, travelled)) * smoothstep(0.2, 9.0, travelled);
    // Crossed polarisers: strain shows up as interference colours.
    if (uMode.z > 0.001) {
      float phase = 0.35 + travelled * 0.16 + dot(vObj, vec3(0.5, 0.2, 0.35)) + length(vObj.xz) * 0.9;
      vec3 fringe = 0.5 - 0.5 * cos(6.28318 * phase * vec3(0.46, 0.54, 0.66));
      col = mix(col, fringe * (0.12 + col * 1.9), uMode.z * 0.92);
    }
    float edge = uBand - vWorld.y;
    col += uHeat * vec3(1.0, 0.2, 0.09) * (1.8 * exp(-edge * 60.0) + 0.35 * exp(-edge * 9.0));
    gl_FragColor = vec4(col, 1.0);
  }`;

const pointsVertex = /* glsl */ `
  attribute vec3 p1; attribute vec3 p2; attribute vec3 p3; attribute vec3 p4; attribute vec4 aR;
  uniform float uS, uBand, uSize, uTime, uCalm, uTop;
  varying float vHot; varying float vA;
  vec3 pick(float i) {
    if (i < 0.5) return position;
    if (i < 1.5) return p1;
    if (i < 2.5) return p2;
    if (i < 3.5) return p3;
    if (i < 4.5) return p4;
    return position;
  }
  void main() {
    float i = floor(uS), f = uS - i;
    vec3 a = pick(i), b = pick(i + 1.0);
    // The laser passes top to bottom; each point moves as the line reaches it.
    float h = clamp((1.15 - a.y) / 2.3, 0.0, 1.0);
    float t = smoothstep(h * 0.68, h * 0.68 + 0.32, f);
    float air = sin(3.14159 * t);
    vec3 p = mix(a, b, t);
    p += air * (aR.xyz - 0.5) * vec3(0.5, 0.22, 0.7);
    p += uCalm * 0.006 * sin(uTime * 1.3 + aR.xyz * 40.0);
    vec4 w = modelMatrix * vec4(p, 1.0);
    vec4 mv = viewMatrix * w;
    float gap = w.y - uBand;
    vHot = max(air, uTop * exp(-max(gap, 0.0) * 14.0));
    vA = step(0.0, gap) * (0.45 + 0.55 * aR.w);
    gl_PointSize = uSize * (0.75 + 0.5 * aR.w + vHot * 0.7) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

const pointsFragment = /* glsl */ `
  uniform vec3 uInk; uniform float uAlpha;
  varying float vHot; varying float vA;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.32, r) * vA * uAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(uInk, vec3(1.0, 0.25, 0.12), clamp(vHot, 0.0, 1.0)), a);
  }`;

export function createScene(canvas, { reducedMotion, onReady }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.z = CAM_Z;

  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const gem = buildGem();
  const body = new Group();
  scene.add(body);

  // Colours are authored in display space, so uniforms bypass colour management.
  const raw = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return new Color().setRGB((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  };
  const palettes = Object.fromEntries(
    Object.entries(LIGHTS).map(([k, v]) => [k, { bg: raw(v.bg), ink: raw(v.ink), mix: new Vector4(...v.mix) }])
  );
  const uBg = { value: palettes.color.bg.clone() };
  const uInk = { value: palettes.color.ink.clone() };
  const uMode = { value: palettes.color.mix.clone() };
  const uBand = { value: 9 };

  // Name plane
  const textCanvas = document.createElement('canvas');
  let textTexture = new CanvasTexture(textCanvas);
  const uText = { value: textTexture };
  const textMesh = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms: { uText, uInk },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform sampler2D uText; uniform vec3 uInk; varying vec2 vUv; void main(){ gl_FragColor = vec4(uInk, texture2D(uText, vUv).a); }`,
      transparent: true,
      depthWrite: false,
    })
  );
  textMesh.position.z = TEXT_Z;
  textMesh.renderOrder = -1;
  scene.add(textMesh);

  // Glass
  const gemGeo = new BufferGeometry();
  gemGeo.setAttribute('position', new Float32BufferAttribute(gem.positions, 3));
  gemGeo.setAttribute('normal', new Float32BufferAttribute(gem.normals, 3));
  const glass = new Mesh(
    gemGeo,
    new ShaderMaterial({
      uniforms: {
        uPl: { value: gem.planes.map((p) => new Vector4(...p)) },
        uModel: { value: new Matrix4() },
        uCamO: { value: new Vector3() },
        uTextRect: { value: new Vector4(0, 0, 1, 1) },
        uHeat: { value: 0 },
        uMode, uBg, uInk, uText, uBand,
      },
      vertexShader: gemVertex,
      fragmentShader: gemFragment(gem.planes.length),
    })
  );
  body.add(glass);

  // Point cloud
  const COUNT = small ? 14000 : 34000;
  const clouds = buildClouds(gem, COUNT);
  const cloudGeo = new BufferGeometry();
  ['position', 'p1', 'p2', 'p3', 'p4'].forEach((n, i) => cloudGeo.setAttribute(n, new BufferAttribute(clouds[i], 3)));
  const rand = new Float32Array(COUNT * 4);
  for (let i = 0; i < rand.length; i++) rand[i] = Math.random();
  cloudGeo.setAttribute('aR', new BufferAttribute(rand, 4));
  const cloud = new Points(
    cloudGeo,
    new ShaderMaterial({
      uniforms: {
        uS: { value: 0 }, uSize: { value: 20 }, uTime: { value: 0 }, uCalm: { value: reducedMotion ? 0 : 1 },
        uTop: { value: 0 }, uAlpha: { value: 0 }, uBand, uInk,
      },
      vertexShader: pointsVertex,
      fragmentShader: pointsFragment,
      transparent: true,
      depthWrite: false,
    })
  );
  cloud.frustumCulled = false;
  body.add(cloud);

  // Facet wireframe, the "mesh" step of the scan
  const wireGeo = new BufferGeometry();
  wireGeo.setAttribute('position', new Float32BufferAttribute(gem.segs.flat(2), 3));
  const wire = new LineSegments(
    wireGeo,
    new ShaderMaterial({
      uniforms: { uP: { value: 0 }, uA: { value: 0 }, uInk },
      vertexShader: `varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uP, uA; uniform vec3 uInk; varying float vY;
        void main(){ float y = mix(-0.8, 0.8, uP); if (vY > y) discard;
        gl_FragColor = vec4(mix(uInk, vec3(1.0,0.25,0.12), exp(-(y - vY) * 9.0)), uA); }`,
      transparent: true,
      depthWrite: false,
    })
  );
  body.add(wire);

  // Laser sheet seen edge-on
  const sheet = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms: { uA: { value: 0 }, uC: { value: 0.5 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uA, uC; varying vec2 vUv;
        void main(){ float y = abs(vUv.y - 0.5) * 2.0; float x = 1.0 - smoothstep(0.02, 0.5, abs(vUv.x - uC));
        float g = exp(-y * 90.0) + 0.22 * exp(-y * 12.0); gl_FragColor = vec4(mix(vec3(1.0,0.2,0.09), vec3(1.0,0.75,0.65), exp(-y * 160.0)), min(1.0, g * x * uA)); }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
  );
  sheet.position.z = 1;
  scene.add(sheet);

  // ---- layout ----
  let vw = 1;
  let vh = 1;
  let worldH = 1;
  let worldW = 1;
  let narrow = false;
  let dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
  let els = {};
  let textPlane = 1;
  let offsets = null;

  const measure = () => {
    const y = window.scrollY;
    const top = (el) => el.getBoundingClientRect().top + y;
    offsets = {
      scan: top(els.scan),
      scanH: els.scan.offsetHeight,
      shapes: els.shapes.map(top),
      after: top(els.after),
      contact: top(els.contact),
    };
  };

  const drawText = () => {
    const h1 = els.title;
    const scale = Math.min(dpr, 1.5);
    const y0 = window.scrollY;
    textCanvas.width = Math.round(vw * scale);
    textCanvas.height = Math.round(vh * scale);
    const c = textCanvas.getContext('2d');
    c.scale(scale, scale);
    const cs = getComputedStyle(h1);
    c.font = `${cs.fontWeight} ${cs.fontSize} "Archivo Wide"`;
    if ('letterSpacing' in c) c.letterSpacing = cs.letterSpacing;
    c.fillStyle = '#fff';
    c.textBaseline = 'alphabetic';
    h1.querySelectorAll('[data-line]').forEach((line) => {
      const r = line.getBoundingClientRect();
      const m = c.measureText(line.textContent);
      const asc = m.fontBoundingBoxAscent;
      const desc = m.fontBoundingBoxDescent;
      c.fillText(line.textContent, r.left, r.top + y0 + (r.height - asc - desc) / 2 + asc);
    });
    textTexture.dispose();
    textTexture = new CanvasTexture(textCanvas);
    textTexture.generateMipmaps = false;
    textTexture.minFilter = LinearFilter;
    uText.value = textTexture;
  };

  const resize = () => {
    vw = document.documentElement.clientWidth;
    vh = canvas.clientHeight || window.innerHeight;
    narrow = vw < 820;
    renderer.setPixelRatio(dpr);
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.updateProjectionMatrix();
    worldH = 2 * CAM_Z * TAN;
    worldW = worldH * camera.aspect;
    textPlane = (2 * (CAM_Z - TEXT_Z) * TAN) / vh;
    textMesh.scale.set(vw * textPlane, vh * textPlane, 1);
    sheet.scale.set(worldW * 1.1, 0.9, 1);
    measure();
    drawText();
  };

  // ---- interaction ----
  const drag = { on: false, x: 0, y: 0, vx: 0, rx: 0 };
  const pointer = new Vector2();
  let spin = 0.3;
  const down = (e) => {
    if (e.button || e.target.closest('a,button,input,textarea,label')) return;
    if (!e.target.closest('[data-drag]')) return;
    drag.on = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  const move = (e) => {
    pointer.set((e.clientX / vw) * 2 - 1, (e.clientY / vh) * 2 - 1);
    if (!drag.on) return;
    drag.vx = (e.clientX - drag.x) * 0.007;
    spin += drag.vx;
    drag.rx = clamp(drag.rx + (e.clientY - drag.y) * 0.005, -0.7, 0.9);
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  const up = () => (drag.on = false);
  window.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  // ---- frame ----
  let light = 'color';
  let raf = 0;
  let last = performance.now();
  let slow = 0;
  let frames = 0;
  let tiltX = 0;
  let tiltY = 0;
  let intro = reducedMotion ? 1 : 0;
  const inv = new Matrix4();
  const gu = glass.material.uniforms;
  const cu = cloud.material.uniforms;

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const ms = now - last;
    const dt = Math.min(ms / 1000, 0.05);
    last = now;
    if (!offsets) return;

    const y = window.scrollY;
    const heroOut = clamp(y / (vh * 0.9));
    const scanP = clamp((y - offsets.scan) / (offsets.scanH - vh));
    const ease = 1 - Math.exp(-dt * 7);

    let s = 0;
    offsets.shapes.forEach((t) => (s += clamp((y + vh * 0.8 - t) / (vh * 0.62))));
    const afterP = clamp((y + vh - offsets.after) / (vh * 0.45));
    const contactP = clamp((y + vh * 0.85 - offsets.contact) / (vh * 0.7));
    const finale = y + vh * 1.0 > offsets.contact;

    // Lights
    const pal = palettes[light];
    uBg.value.lerp(pal.bg, ease);
    uInk.value.lerp(pal.ink, ease);
    uMode.value.lerp(pal.mix, ease);

    // Where the object sits
    const wide = !narrow;
    const heroX = wide ? worldW * 0.13 : 0;
    const heroY = wide ? 0.12 : worldH * 0.075;
    const sideX = wide ? worldW * 0.23 : 0;
    const sideY = wide ? 0 : worldH * 0.23;
    const k = smooth(heroOut);
    const fit = wide ? Math.min(1, worldW / 6.2) : Math.min(0.8, worldW / 2.7);
    const heroScale = wide ? 1.32 * Math.min(1, worldW / 6.4) : Math.min(0.95, worldW / 2.35);
    const sideScale = wide ? 1.18 * fit : Math.min(fit, 0.78);
    intro = Math.min(1, intro + dt / 1.3);
    const pop = 1 - Math.pow(1 - intro, 4);
    const size = lerp(heroScale, sideScale, k) * lerp(0.82, 1, pop);
    body.position.set(lerp(heroX, sideX, k), lerp(heroY, sideY, k), 0);
    body.scale.setScalar(size);

    // Spin only while it is a stone; ease round to face the reader for objects.
    const asObject = finale ? 0 : smooth(clamp(s));
    if (!drag.on) {
      if (asObject === 0) spin += (reducedMotion ? 0 : dt * 0.16) + drag.vx;
      drag.vx *= Math.exp(-dt * 3.5);
      drag.rx *= Math.exp(-dt * 0.9);
    }
    spin = Math.atan2(Math.sin(spin), Math.cos(spin));
    const hover = reducedMotion ? 0 : 1;
    tiltX += (pointer.y * 0.14 * hover - tiltX) * ease * 0.6;
    tiltY += (pointer.x * 0.22 * hover - tiltY) * ease * 0.6;
    const sway = reducedMotion ? 0 : Math.sin(now * 0.00045) * 0.22;
    const potLike = 1 - clamp(Math.abs(s - 2));
    body.rotation.set(
      lerp(0.62 + drag.rx, 0.1 + potLike * 0.28, asObject) + tiltX,
      lerp(spin, -0.42 + sway, asObject) + tiltY,
      lerp(-0.16, 0, asObject)
    );
    body.updateMatrixWorld(true);

    // Scan line
    const reach = 1.15 * size;
    const cy = body.position.y;
    let band = 9;
    let heat = 0;
    let lineY = 9;
    if (finale) {
      const q = smooth(contactP);
      band = lerp(cy - reach, cy + reach, q);
      if (contactP >= 1) band = 9;
      heat = contactP > 0 && contactP < 1 ? 1 : 0;
      lineY = band;
    } else if (scanP > 0.04) {
      const q = clamp((scanP - 0.04) / 0.46);
      band = lerp(cy + reach, cy - reach, q);
      heat = q < 1 ? Math.min(1, q * 12) : 0;
      lineY = band;
      if (q >= 1) band = -99;
    }
    const f = s - Math.floor(s);
    const morphing = !finale && f > 0 && f < 1;
    if (morphing) lineY = cy + lerp(reach, -reach, f);
    uBand.value = band;
    gu.uHeat.value = heat;
    glass.visible = band > -50;
    if (glass.visible) {
      gu.uModel.value.copy(body.matrixWorld);
      inv.copy(body.matrixWorld).invert();
      gu.uCamO.value.copy(camera.position).applyMatrix4(inv);
      gu.uTextRect.value.set(0, y * textPlane, vw * textPlane, vh * textPlane);
    }
    textMesh.position.y = y * textPlane;
    textMesh.visible = y < vh * 1.1;

    cu.uS.value = finale ? 5 : Math.min(s, 4);
    cu.uTime.value = now / 1000;
    cu.uTop.value = heat;
    cu.uAlpha.value = finale ? smooth(clamp(contactP * 3)) * (contactP >= 1 ? 0 : 1) : 1 - smooth(afterP);
    cu.uSize.value = (small ? 0.0125 : 0.0088) * size * (vh / (2 * TAN)) * dpr;
    cloud.visible = band < 8 && cu.uAlpha.value > 0;

    const mesh = clamp((scanP - 0.52) / 0.26);
    wire.material.uniforms.uP.value = mesh;
    wire.material.uniforms.uA.value = 0.55 * (1 - clamp(s * 4));
    wire.visible = mesh > 0 && s < 0.25 && !finale;

    const lineOn = morphing ? Math.min(1, f * 8, (1 - f) * 8) * (1 - afterP) : heat;
    const su = sheet.material.uniforms;
    su.uA.value += (lineOn - su.uA.value) * Math.min(1, dt * 14);
    su.uC.value = 0.5 + body.position.x / sheet.scale.x;
    sheet.position.y = lineY < 8 ? lineY * ((CAM_Z - 1) / CAM_Z) : sheet.position.y;
    sheet.visible = su.uA.value > 0.01;

    renderer.render(scene, camera);
    if (frames === 0) onReady?.();
    frames++;

    // Drop resolution rather than frames on slower GPUs.
    if (frames > 20 && ms < 200) {
      slow = slow * 0.95 + ms * 0.05;
      if (slow > 26 && dpr > 0.8) {
        dpr = Math.max(0.8, dpr * 0.8);
        slow = 0;
        frames = 1;
        renderer.setPixelRatio(dpr);
        renderer.setSize(vw, vh, false);
      }
    }
  };

  let ro;
  return {
    async start(targets) {
      els = targets;
      await Promise.all([document.fonts.load('800 100px "Archivo Wide"', 'Meet Kapadia'), document.fonts.ready]);
      resize();
      ro = new ResizeObserver(resize);
      ro.observe(document.documentElement);
      window.addEventListener('resize', resize);
      raf = requestAnimationFrame(frame);
    },
    setLight(name) {
      light = name;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      renderer.dispose();
    },
  };
}
