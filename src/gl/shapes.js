// Every object the scanner "sees", sampled to the same number of points.
function rng(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

function sample({ segs = [], tris = [] }, count, edgeShare, seed) {
  const r = rng(seed);
  const out = new Float32Array(count * 3);
  const cumulative = (items, size) => {
    let t = 0;
    return items.map((i) => (t += size(i)));
  };
  const segC = cumulative(segs, ([a, b]) => len(sub(a, b)));
  const triC = cumulative(tris, ([a, b, c]) => {
    const u = sub(b, a);
    const v = sub(c, a);
    return 0.5 * len([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
  });
  const pick = (c) => {
    const x = r() * c[c.length - 1];
    let lo = 0;
    let hi = c.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (c[m] < x) lo = m + 1;
      else hi = m;
    }
    return lo;
  };
  for (let i = 0; i < count; i++) {
    let p;
    if (!tris.length || (segs.length && r() < edgeShare)) {
      const [a, b] = segs[pick(segC)];
      const t = r();
      p = a.map((v, k) => v + (b[k] - v) * t + (r() - 0.5) * 0.006);
    } else {
      const [a, b, c] = tris[pick(triC)];
      let u = r();
      let v = r();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      p = a.map((q, k) => q + (b[k] - q) * u + (c[k] - q) * v);
    }
    out.set(p, i * 3);
  }
  return out;
}

const group = () => ({ segs: [], tris: [] });

function box(g, cx, cy, cz, w, h, d) {
  const c = [];
  for (let i = 0; i < 8; i++)
    c.push([cx + (i & 1 ? w : -w) / 2, cy + (i & 2 ? h : -h) / 2, cz + (i & 4 ? d : -d) / 2]);
  [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) =>
    g.segs.push([c[a], c[b]])
  );
  [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]].forEach(([a, b, e, f]) =>
    g.tris.push([c[a], c[b], c[e]], [c[a], c[e], c[f]])
  );
}

function path(g, pts, closed = false) {
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) g.segs.push([pts[i], pts[(i + 1) % pts.length]]);
}

function roundRect(cx, cy, z, w, h, r) {
  const pts = [];
  [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, q]) => {
    for (let i = 0; i <= 6; i++) {
      const a = ((q + i / 6) * Math.PI) / 2;
      pts.push([cx + sx * (w / 2 - r) + Math.cos(a) * r, cy + sy * (h / 2 - r) + Math.sin(a) * r, z]);
    }
  });
  return pts;
}

function windowFrame() {
  const g = group();
  const ring = (cx, cy, z, w, h, t, d) => {
    box(g, cx, cy + h / 2 - t / 2, z, w, t, d);
    box(g, cx, cy - h / 2 + t / 2, z, w, t, d);
    box(g, cx - w / 2 + t / 2, cy, z, t, h - 2 * t, d);
    box(g, cx + w / 2 - t / 2, cy, z, t, h - 2 * t, d);
  };
  ring(0, 0, 0, 2.5, 2, 0.1, 0.34);
  ring(-0.76, 0, -0.09, 0.84, 1.76, 0.07, 0.06);
  ring(-0.28, 0, 0, 0.84, 1.76, 0.07, 0.06); // the sash that has slid open
  ring(0.76, 0, 0.09, 0.84, 1.76, 0.07, 0.06);
  box(g, 0.08, 0, 0.06, 0.035, 0.3, 0.05);
  [[-0.95, 0.35], [-0.85, 0.1], [0.6, 0.45], [0.7, 0.2]].forEach(([x, y]) =>
    g.segs.push([[x, y, 0], [x + 0.28, y + 0.28, 0]])
  );
  return g;
}

function pot() {
  const g = group();
  const ringAt = (r, y, n = 72) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
  const profile = [
    [0.0, -0.82], [0.78, -0.82], [0.88, -0.74], [0.9, -0.6], [0.9, 0.26], [0.97, 0.3], [0.97, 0.34],
    [0.9, 0.38], [0.72, 0.49], [0.45, 0.58], [0.15, 0.62], [0.08, 0.63], [0.07, 0.7], [0.15, 0.76], [0.14, 0.84], [0, 0.87],
  ];
  const rings = profile.map(([r, y]) => ringAt(Math.max(r, 0.001), y));
  rings.forEach((ring, i) => {
    if (profile[i][0] > 0.05) path(g, ring, true);
    if (!i) return;
    ring.forEach((p, k) => {
      const n = (k + 1) % ring.length;
      g.tris.push([rings[i - 1][k], p, ring[n]], [rings[i - 1][k], ring[n], rings[i - 1][n]]);
    });
  });
  [-1, 1].forEach((s) =>
    [0, 0.05].forEach((o) => {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI - Math.PI / 2;
        pts.push([s * (0.9 + Math.cos(a) * (0.3 - o)), 0.08, Math.sin(a) * (0.3 - o)]);
      }
      for (let k = 0; k < 4; k++) path(g, pts.map(([x, y, z]) => [x, y + (k - 1.5) * 0.02, z]));
    })
  );
  return g;
}

function phone() {
  const g = group();
  [0.07, -0.07].forEach((z) => {
    for (let k = 0; k < 3; k++) path(g, roundRect(0, 0, z, 1.2 - k * 0.012, 2.3 - k * 0.012, 0.16), true);
  });
  const front = roundRect(0, 0, 0.07, 1.2, 2.3, 0.16);
  front.forEach((p, i) => {
    const n = front[(i + 1) % front.length];
    g.tris.push([p, n, [n[0], n[1], -0.07]], [p, [n[0], n[1], -0.07], [p[0], p[1], -0.07]]);
  });
  path(g, roundRect(0, 0, 0.075, 1.08, 2.18, 0.12), true);
  g.segs.push([[-0.5, 0.84, 0.08], [0.5, 0.84, 0.08]]);
  path(g, roundRect(-0.38, 0.95, 0.08, 0.13, 0.13, 0.064), true);
  g.segs.push([[-0.25, 0.95, 0.08], [0.12, 0.95, 0.08]]);
  const bubble = (x, y, w, h, rows) => {
    for (let k = 0; k < 4; k++) path(g, roundRect(x, y, 0.1 + k * 0.012, w, h, 0.06), true);
    rows.forEach((q, i) =>
      g.segs.push([[x - w / 2 + 0.07, y + h / 2 - 0.09 - i * 0.09, 0.14], [x - w / 2 + 0.07 + (w - 0.14) * q, y + h / 2 - 0.09 - i * 0.09, 0.14]])
    );
  };
  bubble(-0.13, 0.6, 0.72, 0.28, [1, 0.6]);
  bubble(0.23, 0.29, 0.5, 0.18, [0.8]);
  bubble(-0.08, -0.2, 0.82, 0.62, [0.5, 1, 1, 0.7]);
  path(g, roundRect(-0.08, -0.42, 0.14, 0.68, 0.12, 0.05), true);
  bubble(0.28, -0.68, 0.4, 0.18, [0.7]);
  path(g, roundRect(0, -0.96, 0.08, 0.96, 0.14, 0.069), true);
  return g;
}

function book() {
  const g = group();
  const page = (s, u, v, lift = 0) => [
    s * u * 1.28,
    v * 0.86,
    0.34 * Math.sin(Math.PI * Math.pow(u, 0.55)) * (1 - u * 0.35) + u * 0.12 - 0.2 - lift,
  ];
  [-1, 1].forEach((s) => {
    const N = 22;
    for (let i = 0; i < N; i++) {
      const a = i / N;
      const b = (i + 1) / N;
      g.tris.push([page(s, a, -1), page(s, b, -1), page(s, b, 1)], [page(s, a, -1), page(s, b, 1), page(s, a, 1)]);
      for (let k = 0; k < 4; k++)
        [-1, 1].forEach((v) => g.segs.push([page(s, a, v, k * 0.035), page(s, b, v, k * 0.035)]));
    }
    for (let k = 0; k < 4; k++) g.segs.push([page(s, 1, -1, k * 0.035), page(s, 1, 1, k * 0.035)]);
    const rows = [0.9, 1, 0.94, 0.5, 0, 1, 0.92, 0.97, 0.88, 0.35];
    rows.forEach((w, i) => {
      if (!w) return;
      const y = 0.72 - i * 0.155;
      const at = (t) => page(s, s > 0 ? 0.16 + t * 0.72 * w : 0.88 - t * 0.72 * w, y, -0.012);
      for (let j = 0; j < 10; j++) g.segs.push([at(j / 10), at((j + 1) / 10)], [at(j / 10), at((j + 1) / 10)]);
    });
  });
  for (let k = 0; k < 3; k++) g.segs.push([page(1, 0, -1, k * 0.03), page(1, 0, 1, k * 0.03)]);
  return g;
}

export function buildClouds(gem, count) {
  return [
    sample(gem, count, 0.5, 1),
    sample(windowFrame(), count, 0.72, 2),
    sample(pot(), count, 0.5, 3),
    sample(phone(), count, 0.9, 4),
    sample(book(), count, 0.72, 5),
  ];
}
