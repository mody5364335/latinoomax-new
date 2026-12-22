// اختيار مناطق التوصيل بالشوارع والبيوت، منقول من أداة المناطق اللي عملناها لمينوز
// (zones.html) بنفس الحسابات: أقرب شارع، تقطيع الشارع بنصف قطر، الشوارع الفرعية،
// وبعدها بنلف حول البيوت المختارة ونطلع شكل المنطقة، ومن غير تعارض مع المناطق المحفوظة.
// الداتا (بيوت فاقوس + الشوارع) بتتحمل مرة واحدة وقت فتح تبويب التوصيل.

import { norm } from "./format.js";

export const LAT_M = 111320;
const cosLat = (lat) => Math.cos((lat * Math.PI) / 180);

let BUILDINGS = null, CENTROIDS = null, STREETS = null, SEGINDEX = null, JUNC = null;

export function hasStreetData() {
  return !!(BUILDINGS && STREETS);
}

export async function loadStreetData(base = "./") {
  if (BUILDINGS && STREETS) return true;
  const [b, s] = await Promise.all([
    fetch(base + "assets/faqus-buildings.json").then((r) => {
      if (!r.ok) throw Error("buildings " + r.status);
      return r.json();
    }),
    fetch(base + "assets/faqus-streets.json").then((r) => {
      if (!r.ok) throw Error("streets " + r.status);
      return r.json();
    }),
  ]);
  BUILDINGS = b;
  CENTROIDS = b.map((poly) => {
    let la = 0, ln = 0;
    for (const p of poly) { la += p[0]; ln += p[1]; }
    return [la / poly.length, ln / poly.length];
  });
  STREETS = s.streets;
  SEGINDEX = null;
  JUNC = null;
  buildSegIndex();
  return true;
}

export const buildings = () => BUILDINGS || [];
export const centroids = () => CENTROIDS || [];

function distPointSeg(p, a, b) {
  const cy = LAT_M, cx = LAT_M * cosLat(p[0]);
  const px = p[1] * cx, py = p[0] * cy, ax = a[1] * cx, ay = a[0] * cy, bx = b[1] * cx, by = b[0] * cy;
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy || 1e-9;
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function distToLine(p, line) {
  let d = Infinity;
  for (let i = 0; i < line.length - 1; i++) d = Math.min(d, distPointSeg(p, line[i], line[i + 1]));
  return d;
}
function projectOnLine(p, line) {
  const cy = LAT_M, cx = LAT_M * cosLat(p[0]);
  const px = p[1] * cx, py = p[0] * cy;
  let best = { dist: Infinity, along: 0, seg: 0, t: 0 };
  let acc = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1];
    const ax = a[1] * cx, ay = a[0] * cy, bx = b[1] * cx, by = b[0] * cy;
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy) || 1e-9;
    let t = ((px - ax) * dx + (py - ay) * dy) / (len * len);
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    if (d < best.dist) best = { dist: d, along: acc + t * len, seg: i, t: t };
    acc += len;
  }
  return best;
}
/* keep only the part of a way within +-L metres along the street from p */
function clipLine(line, p, L) {
  const pr = projectOnLine(p, line);
  if (pr.dist > L) return null;
  const start = Math.max(0, pr.along - L), end = pr.along + L;
  const cy = LAT_M, cx = LAT_M * cosLat(p[0]);
  const ptAt = (i, t) => [line[i][0] + (line[i + 1][0] - line[i][0]) * t,
                          line[i][1] + (line[i + 1][1] - line[i][1]) * t];
  const out = [];
  let acc = 0, started = false;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1];
    const segLen = Math.hypot((b[1] - a[1]) * cx, (b[0] - a[0]) * cy) || 1e-9;
    const s0 = acc, s1 = acc + segLen;
    acc = s1;
    if (s1 <= start || s0 >= end) continue;
    const t0 = Math.max(0, (start - s0) / segLen), t1 = Math.min(1, (end - s0) / segLen);
    if (t1 <= t0) continue;
    if (!started) { out.push(ptAt(i, t0)); started = true; }
    out.push(t1 < 1 ? ptAt(i, t1) : b);
  }
  return out.length >= 2 ? out : null;
}

/* ---------- street segment index ---------- */
const SCELL_LAT = 60 / LAT_M, SCELL_LNG = 60 / (LAT_M * cosLat(30.7));
function buildSegIndex() {
  if (SEGINDEX) return;
  SEGINDEX = new Map();
  for (let w = 0; w < STREETS.length; w++) {
    const pts = STREETS[w].pts;
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1];
      const y0 = Math.floor(Math.min(a[0], b[0]) / SCELL_LAT), y1 = Math.floor(Math.max(a[0], b[0]) / SCELL_LAT);
      const x0 = Math.floor(Math.min(a[1], b[1]) / SCELL_LNG), x1 = Math.floor(Math.max(a[1], b[1]) / SCELL_LNG);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const k = y + ':' + x;
        let arr = SEGINDEX.get(k);
        if (!arr) { arr = []; SEGINDEX.set(k, arr); }
        arr.push(w, s);
      }
    }
  }
}
function nearestStreet(lat, lng, maxM) {
  const cy = Math.floor(lat / SCELL_LAT), cx = Math.floor(lng / SCELL_LNG);
  let best = null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const arr = SEGINDEX.get((cy + dy) + ':' + (cx + dx));
    if (!arr) continue;
    for (let i = 0; i < arr.length; i += 2) {
      const w = arr[i], s = arr[i + 1];
      const pts = STREETS[w].pts;
      const d = distPointSeg([lat, lng], pts[s], pts[s + 1]);
      if (!best || d < best.d) best = { d: d, w: w };
    }
  }
  return best && best.d <= maxM ? best : null;
}

const JCELL_LAT = 12 / LAT_M, JCELL_LNG = 12 / (LAT_M * cosLat(30.7));
function buildGraph() {
  if (JUNC) return;
  JUNC = new Map();
  for (let i = 0; i < STREETS.length; i++) {
    const p = STREETS[i].pts;
    [p[0], p[p.length - 1]].forEach(v => {
      const k = Math.floor(v[0] / JCELL_LAT) + ':' + Math.floor(v[1] / JCELL_LNG);
      if (!JUNC.has(k)) JUNC.set(k, []);
      JUNC.get(k).push(i);
    });
  }
}
function waysAt(v) {
  if (!JUNC) buildGraph();
  const out = [];
  const ci = Math.floor(v[0] / JCELL_LAT), cj = Math.floor(v[1] / JCELL_LNG);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const arr = JUNC.get((ci + a) + ':' + (cj + b));
    if (arr) for (let i = 0; i < arr.length; i++) out.push(arr[i]);
  }
  return out;
}
/* ---------- zone outline that follows the buildings ---------- */
function pointInRing(lat, lng, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const yi = ring[i][0], xi = ring[i][1], yj = ring[j][0], xj = ring[j][1];
    if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
function ringArea(ring) {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += ring[j][1] * ring[i][0] - ring[i][1] * ring[j][0];
  return s / 2;
}
function ringOverlaps(a, b) {
  const segInt = (p1, p2, p3, p4) => {
    const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
    if (Math.abs(d) < 1e-15) return false;
    const u = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
    const v = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1;
  };
  for (let i = 0; i < a.length; i++) {
    const a1 = a[i], a2 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) {
      if (segInt(a1, a2, b[j], b[(j + 1) % b.length])) return true;
    }
  }
  return pointInRing(a[0][0], a[0][1], b) || pointInRing(b[0][0], b[0][1], a);
}
function dilateGrid(g, W, H, k) {
  const tmp = new Uint8Array(W * H), out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!g[y * W + x]) continue;
    for (let d = -k; d <= k; d++) { const xx = x + d; if (xx >= 0 && xx < W) tmp[y * W + xx] = 1; }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!tmp[y * W + x]) continue;
    for (let d = -k; d <= k; d++) { const yy = y + d; if (yy >= 0 && yy < H) out[yy * W + x] = 1; }
  }
  return out;
}
function erodeGrid(g, W, H, k) {
  const comp = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) comp[i] = g[i] ? 0 : 1;
  const d = dilateGrid(comp, W, H, k);
  const out = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) out[i] = d[i] ? 0 : 1;
  return out;
}
function labelComponents(m, W, H) {
  const lab = new Int32Array(W * H).fill(-1);
  let n = 0;
  for (let i = 0; i < W * H; i++) {
    if (!m[i] || lab[i] >= 0) continue;
    const stack = [i];
    lab[i] = n;
    while (stack.length) {
      const p = stack.pop(), x = p % W, y = (p - x) / W;
      const nb = [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1];
      for (const q of nb) if (q >= 0 && m[q] && lab[q] < 0) { lab[q] = n; stack.push(q); }
    }
    n++;
  }
  return { lab, n };
}
function connectClusters(m, W, H) {
  for (let iter = 0; iter < 6; iter++) {
    const res = labelComponents(m, W, H);
    const lab = res.lab, n = res.n;
    if (n <= 1) return m;
    const cells = [];
    for (let i = 0; i < W * H; i++) if (m[i]) cells.push(i);
    const thin = arr => {
      if (arr.length <= 300) return arr;
      const step = Math.ceil(arr.length / 300), out = [];
      for (let i = 0; i < arr.length; i += step) out.push(arr[i]);
      return out;
    };
    const main = thin(cells.filter(i => lab[i] === 0));
    for (let c = 1; c < n; c++) {
      const other = thin(cells.filter(i => lab[i] === c));
      let best = null;
      for (const a of main) {
        const ax = a % W, ay = (a - ax) / W;
        for (const b of other) {
          const bx = b % W, by = (b - bx) / W;
          const d = (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
          if (!best || d < best.d) best = { d: d, ax: ax, ay: ay, bx: bx, by: by };
        }
      }
      if (!best) continue;
      const steps = Math.max(Math.abs(best.bx - best.ax), Math.abs(best.by - best.ay)) || 1;
      for (let st = 0; st <= steps; st++) {
        const x = Math.round(best.ax + (best.bx - best.ax) * st / steps);
        const y = Math.round(best.ay + (best.by - best.ay) * st / steps);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && xx < W && yy >= 0 && yy < H) m[yy * W + xx] = 1;
        }
      }
    }
  }
  return m;
}
function traceRings(m, W, H) {
  const edges = new Map();
  const key = (x, y) => x + ',' + y;
  const add = (x1, y1, x2, y2) => {
    const k = key(x1, y1);
    if (!edges.has(k)) edges.set(k, []);
    edges.get(k).push([x2, y2]);
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m[y * W + x]) continue;
    const up = y > 0 ? m[(y - 1) * W + x] : 0;
    const down = y < H - 1 ? m[(y + 1) * W + x] : 0;
    const left = x > 0 ? m[y * W + x - 1] : 0;
    const right = x < W - 1 ? m[y * W + x + 1] : 0;
    if (!up) add(x + 1, y, x, y);
    if (!right) add(x + 1, y + 1, x + 1, y);
    if (!down) add(x, y + 1, x + 1, y + 1);
    if (!left) add(x, y, x, y + 1);
  }
  const rings = [];
  let guard = 0;
  while (edges.size && guard++ < 5000) {
    const firstKey = edges.keys().next().value;
    const parts = firstKey.split(',');
    const sx = +parts[0], sy = +parts[1];
    const ring = [[sx, sy]];
    let cx = sx, cy = sy, steps = 0;
    while (steps++ < 400000) {
      const arr = edges.get(key(cx, cy));
      if (!arr || !arr.length) break;
      const nxt = arr.pop();
      if (!arr.length) edges.delete(key(cx, cy));
      cx = nxt[0]; cy = nxt[1];
      if (cx === sx && cy === sy) break;
      ring.push([cx, cy]);
    }
    if (ring.length >= 4) rings.push(ring);
  }
  return rings;
}
function rdpMeters(pts, eps) {
  if (pts.length < 3) return pts;
  const cx = LAT_M * cosLat(pts[0][0]);
  const xy = pts.map(p => [p[1] * cx, p[0] * LAT_M]);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const dseg = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    if (!l2) return Math.hypot(p[0] - a[0], p[1] - a[1]);
    let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  };
  while (stack.length) {
    const seg = stack.pop();
    const s = seg[0], e = seg[1];
    let maxD = -1, idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = dseg(xy[i], xy[s], xy[e]);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps && idx > 0) { keep[idx] = 1; stack.push([s, idx]); stack.push([idx, e]); }
  }
  return pts.filter((p, i) => keep[i]);
}
/* one tight ring around the given buildings and street corridors */
function gridRing(bldPolys, segs, opts) {
  opts = opts || {};
  const cell = opts.cell || 6;
  const pad = opts.pad == null ? 22 : opts.pad;
  let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
  const add = p => {
    if (p[0] < minLat) minLat = p[0];
    if (p[0] > maxLat) maxLat = p[0];
    if (p[1] < minLng) minLng = p[1];
    if (p[1] > maxLng) maxLng = p[1];
  };
  bldPolys.forEach(poly => poly.forEach(add));
  segs.forEach(seg => seg.forEach(add));
  (opts.extra || []).forEach(poly => poly.forEach(add));
  if (minLat > maxLat) return null;
  const padLat = pad / LAT_M, padLng = pad / (LAT_M * cosLat(minLat));
  minLat -= padLat; maxLat += padLat; minLng -= padLng; maxLng += padLng;
  const cellLat = cell / LAT_M, cellLng = cell / (LAT_M * cosLat(minLat));
  const W = Math.ceil((maxLng - minLng) / cellLng), H = Math.ceil((maxLat - minLat) / cellLat);
  if (!W || !H || W * H > 700000) return null;
  const g = new Uint8Array(W * H);
  const gx = lng => Math.min(W - 1, Math.max(0, Math.floor((lng - minLng) / cellLng)));
  const gy = lat => Math.min(H - 1, Math.max(0, Math.floor((lat - minLat) / cellLat)));
  bldPolys.forEach(poly => {
    let x0 = W, x1 = -1, y0 = H, y1 = -1;
    poly.forEach(p => {
      const x = gx(p[1]), y = gy(p[0]);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    });
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y * W + x] = 1;
  });
  segs.forEach(seg => {
    for (let i = 0; i < seg.length - 1; i++) {
      const a = seg[i], b = seg[i + 1];
      const lenM = Math.hypot((b[0] - a[0]) * LAT_M, (b[1] - a[1]) * LAT_M * cosLat(a[0]));
      const steps = Math.max(1, Math.ceil(lenM / (cell / 2)));
      for (let st = 0; st <= steps; st++) {
        const t = st / steps;
        const x = gx(a[1] + (b[1] - a[1]) * t), y = gy(a[0] + (b[0] - a[0]) * t);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && xx < W && yy >= 0 && yy < H) g[yy * W + xx] = 1;
        }
      }
    }
  });
  (opts.extra || []).forEach(ring => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (g[y * W + x]) continue;
      if (pointInRing(minLat + (y + 0.5) * cellLat, minLng + (x + 0.5) * cellLng, ring)) g[y * W + x] = 1;
    }
  });
  let m = g;
  const k = opts.close == null ? 2 : opts.close;
  if (k > 0) m = erodeGrid(dilateGrid(m, W, H, k), W, H, k);
  const avoid = opts.avoid || [];
  let badD = null;
  if (avoid.length) {
    const bad = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const lat = minLat + (y + 0.5) * cellLat, lng = minLng + (x + 0.5) * cellLng;
      for (let ai = 0; ai < avoid.length; ai++) {
        if (pointInRing(lat, lng, avoid[ai])) { bad[y * W + x] = 1; break; }
      }
    }
    badD = dilateGrid(bad, W, H, 1);
    for (let i = 0; i < W * H; i++) if (badD[i]) m[i] = 0;
  }
  m = connectClusters(m, W, H);
  if (badD) {
    /* a bridge between clusters must never cut through a saved zone */
    for (let i = 0; i < W * H; i++) if (badD[i]) m[i] = 0;
    const res = labelComponents(m, W, H);
    if (res.n > 1) {
      const counts = new Array(res.n).fill(0);
      for (let i = 0; i < W * H; i++) if (m[i]) counts[res.lab[i]]++;
      let best = 0;
      for (let c = 1; c < res.n; c++) if (counts[c] > counts[best]) best = c;
      for (let i = 0; i < W * H; i++) if (m[i] && res.lab[i] !== best) m[i] = 0;
    }
  }
  const rings = traceRings(m, W, H);
  if (!rings.length) return null;
  rings.sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)));
  const toLatLng = r => r.map(q => [minLat + q[1] * cellLat, minLng + q[0] * cellLng]);
  const outer = toLatLng(rings[0]);
  let hole = false;
  for (let i = 1; i < rings.length; i++) {
    const inner = toLatLng(rings[i]);
    if (pointInRing(inner[0][0], inner[0][1], outer)) { hole = true; break; }
  }
  let out = rdpMeters(outer, opts.eps == null ? 4 : opts.eps);
  if (out.length < 3) return null;
  return { ring: out, hole: hole };
}
function clipRingToZones(ring, taken) {
  const avoid = taken || [];
  if (!avoid.length) return { ring: ring };
  let hit = false;
  for (let i = 0; i < avoid.length; i++) if (ringOverlaps(ring, avoid[i])) { hit = true; break; }
  if (!hit) return { ring: ring };
  const res = gridRing([], [], { extra: [ring], avoid: avoid, close: 0, cell: 4, eps: 3 });
  if (!res) return { ring: ring };
  if (res.hole) return { hole: true };
  return { ring: res.ring };
}


/* ---------- API اللي الشاشة بتستخدمه ---------- */

// كل بيوت المنطقة اللي جنب الشوارع المختارة، مع استبعاد اللي جوه مناطق محفوظة.
export function buildingsForPicks(picks, taken = []) {
  if (!BUILDINGS) return [];
  const boxes = [];
  for (const p of picks) {
    for (const line of p.segs) {
      let a = 90, b = -90, c = 180, d = -180;
      for (const q of line) {
        if (q[0] < a) a = q[0];
        if (q[0] > b) b = q[0];
        if (q[1] < c) c = q[1];
        if (q[1] > d) d = q[1];
      }
      boxes.push([a - 0.0005, b + 0.0005, c - 0.0006, d + 0.0006]);
    }
  }
  const selWays = new Set();
  for (const p of picks) for (const w of p.ways) selWays.add(w);
  const out = [];
  for (let i = 0; i < BUILDINGS.length; i++) {
    const c = CENTROIDS[i];
    let near = false;
    for (const bx of boxes) {
      if (c[0] >= bx[0] && c[0] <= bx[1] && c[1] >= bx[2] && c[1] <= bx[3]) { near = true; break; }
    }
    if (!near) continue;
    let inside = false;
    for (const ring of taken) {
      if (pointInRing(c[0], c[1], ring)) { inside = true; break; }
    }
    if (inside) continue;
    const ns = nearestStreet(c[0], c[1], 42);
    if (!ns || !selWays.has(ns.w)) continue;
    out.push(BUILDINGS[i]);
  }
  return out;
}

// الشكل النهائي للمنطقة من التحديد الحالي.
export function ringFromPicks(picks, taken = []) {
  const blds = buildingsForPicks(picks, taken);
  if (!blds.length) return { empty: true };
  const segs = [];
  for (const p of picks) for (const s of p.segs) segs.push(s);
  const res = gridRing(blds, segs, { avoid: taken, close: 2, eps: 4 });
  if (!res) return { failed: true };
  // فتحة في النص: لو السبب إن التحديد بيلف حوالين منطقة محفوظة، بنرفض.
  // لو مفيش مناطق محفوظة، الفتحة مجرد فراغ في الشكل وبناخد الشكل الخارجي.
  if (res.hole && taken.length) return { hole: true };
  return { ring: clipRingToZones(res.ring, taken).ring || res.ring, buildings: blds };
}

/* ---------- اختيار الشارع ---------- */
function computePickLines(pick) {
  let bestAny = -1, bestAnyD = Infinity, bestNamed = -1, bestNamedD = Infinity;
  for (let i = 0; i < STREETS.length; i++) {
    const s = STREETS[i];
    const d = distToLine(pick.tap, s.pts);
    if (d < bestAnyD) { bestAnyD = d; bestAny = i; }
    if (s.name && d < bestNamedD) { bestNamedD = d; bestNamed = i; }
  }
  if (bestAny < 0 || bestAnyD > 55) return null;
  let idx = bestAny;
  if (!STREETS[bestAny].name && bestNamed >= 0 && bestNamedD <= 30) idx = bestNamed;
  pick.name = STREETS[idx].name;
  const segs = [];
  const used = new Set();
  if (pick.name) {
    for (let i = 0; i < STREETS.length; i++) {
      if (STREETS[i].name !== pick.name) continue;
      const cl = clipLine(STREETS[i].pts, pick.tap, pick.radius);
      if (cl) { segs.push(cl); used.add(i); }
    }
  } else {
    const cl = clipLine(STREETS[idx].pts, pick.tap, pick.radius);
    if (cl) { segs.push(cl); used.add(idx); }
  }
  if (!segs.length) return null;
  /* side streets branching off the selected stretch, each kept short */
  const side = [];
  let frontier = segs.slice();
  const depths = [90, 50];
  for (let lvl = 0; lvl < depths.length && used.size < 150; lvl++) {
    const next = [];
    for (let fi = 0; fi < frontier.length; fi++) {
      const seg = frontier[fi];
      for (let vi = 0; vi < seg.length; vi++) {
        const wl = waysAt(seg[vi]);
        for (let wi = 0; wi < wl.length; wi++) {
          const w = wl[wi];
          if (used.has(w)) continue;
          used.add(w);
          const cl = clipLine(STREETS[w].pts, seg[vi], depths[lvl]);
          if (cl) next.push(cl);
          if (used.size >= 150) break;
        }
        if (used.size >= 150) break;
      }
      if (used.size >= 150) break;
    }
    side.push(...next);
    frontier = next;
  }
  pick.segs = segs.concat(side);
  pick.ways = used;
  return pick;
}

// أقرب شارع لنقطة الضغط، مع الشارع المقطوع حوالين النقطة والشوارع الفرعية.
export function pickStreet(tap, radius = 220) {
  const pick = { name: "", tap, radius, segs: [], ways: new Set() };
  const done = computePickLines(pick);
  if (!done) return null;
  return done;
}

// بحث بالاسم في الشوارع، بيرجع أول تطابق لكل اسم مع نقطة في نص الشارع.
export function searchStreets(q, limit = 8) {
  if (!STREETS) return [];
  // بحث عربي متسامح: ى/ي و ة/ه والحركات مش بتفرق
  const t = norm(q);
  if (t.length < 2) return [];
  const seen = new Set();
  const out = [];
  for (const s of STREETS) {
    if (!s.name || !norm(s.name).includes(t) || seen.has(s.name)) continue;
    seen.add(s.name);
    const mid = s.pts[Math.floor(s.pts.length / 2)];
    out.push({ name: s.name, lat: mid[0], lng: mid[1] });
    if (out.length >= limit) break;
  }
  return out;
}

export { pointInRing, clipLine, nearestStreet, distToLine };
