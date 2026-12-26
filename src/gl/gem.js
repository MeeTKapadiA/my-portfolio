// A round brilliant described only by its facet planes (n·p <= d).
// The shader traces rays against the same list, so the mesh and optics agree.
const TAU = Math.PI * 2;
const G = 0.022; // half girdle thickness
const TABLE = 0.56;
const rad = (d) => (d * Math.PI) / 180;

function buildPlanes() {
  const planes = [];
  const crown = (az, ang, d) =>
    planes.push([Math.sin(ang) * Math.cos(az), Math.cos(ang), Math.sin(ang) * Math.sin(az), d]);
  const pav = (az, ang, d) =>
    planes.push([Math.sin(ang) * Math.cos(az), -Math.cos(ang), Math.sin(ang) * Math.sin(az), d]);

  const bezel = rad(34.5);
  const top = G + (1 - TABLE) * Math.tan(bezel);
  planes.push([0, 1, 0, top]);
  const star = rad(21);
  const upper = rad(40.5);
  const main = rad(40.8);
  const lower = rad(42.1);
  const half = Math.cos(TAU / 32);
  for (let i = 0; i < 8; i++) {
    const az = (i * TAU) / 8;
    crown(az, bezel, Math.sin(bezel) + Math.cos(bezel) * G);
    crown(az + TAU / 16, star, Math.sin(star) * TABLE * Math.cos(TAU / 16) + Math.cos(star) * top);
    pav(az, main, Math.sin(main) + Math.cos(main) * G);
  }
  for (let i = 0; i < 16; i++) {
    const az = TAU / 32 + (i * TAU) / 16;
    crown(az, upper, Math.sin(upper) * half + Math.cos(upper) * G);
    planes.push([Math.cos(az), 0, Math.sin(az), half]);
    pav(az, lower, Math.sin(lower) * half + Math.cos(lower) * G);
  }
  // Centre the stone vertically on the origin.
  const shift = 0.27;
  return planes.map(([x, y, z, d]) => [x, y, z, d + y * shift]);
}

const dot = (p, v) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(...a);
  return a.map((v) => v / l);
};

function clip(poly, pl) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dot(pl, a) - pl[3];
    const db = dot(pl, b) - pl[3];
    if (da <= 1e-7) out.push(a);
    if (da < -1e-7 !== db < -1e-7 && Math.abs(da - db) > 1e-9) {
      const t = da / (da - db);
      if (t > 1e-6 && t < 1 - 1e-6) out.push(a.map((v, k) => v + (b[k] - v) * t));
    }
  }
  return out;
}

export function buildGem() {
  const planes = buildPlanes();
  const positions = [];
  const normals = [];
  const tris = [];
  const edges = new Map();
  planes.forEach((pl, i) => {
    const n = [pl[0], pl[1], pl[2]];
    const u = norm(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n));
    const v = cross(n, u);
    const c = n.map((k) => k * pl[3]);
    let poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => c.map((k, j) => k + 4 * (a * u[j] + b * v[j])));
    planes.forEach((q, j) => {
      if (j !== i && poly.length) poly = clip(poly, q);
    });
    if (poly.length < 3) return;
    for (let k = 1; k < poly.length - 1; k++) {
      const t = [poly[0], poly[k], poly[k + 1]];
      tris.push(t);
      t.forEach((p) => {
        positions.push(...p);
        normals.push(...n);
      });
    }
    poly.forEach((a, k) => {
      const b = poly[(k + 1) % poly.length];
      if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.012) return;
      const key = [a, b].map((p) => p.map((x) => Math.round(x * 200)).join()).sort().join('|');
      edges.set(key, [a, b]);
    });
  });
  return { planes, positions, normals, tris, segs: [...edges.values()] };
}
