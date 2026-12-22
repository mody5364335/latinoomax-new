// يقطّع خطوط الشوارع عند التقاطعات، فكل قطعة تبقى بين تقاطعين.
// الناتج assets/faqus-segments.json — الوحدة اللي بيتحدد بيها سعر التوصيل.
import fs from "node:fs";

const src = JSON.parse(fs.readFileSync("assets/faqus-streets.json", "utf8"));
const streets = src.streets;
const LAT = 111320;
const cos = Math.cos((30.73 * Math.PI) / 180);
const CELL = 0.0005; // ~55 م
const NEAR = 8; // م

const key = (la, ln) => Math.round(la / CELL) + ":" + Math.round(ln / CELL);
const grid = new Map();
for (let s = 0; s < streets.length; s++) {
  const pts = streets[s].pts || [];
  for (let i = 0; i < pts.length; i++) {
    const k = key(pts[i][0], pts[i][1]);
    const arr = grid.get(k);
    if (arr) arr.push([s, i]);
    else grid.set(k, [[s, i]]);
  }
}

const nearM = (a, b) => {
  const dy = (a[0] - b[0]) * LAT;
  const dx = (a[1] - b[1]) * LAT * cos;
  return Math.hypot(dx, dy);
};

const isJunction = (s, i) => {
  const p = streets[s].pts[i];
  const ka = Math.round(p[0] / CELL), kb = Math.round(p[1] / CELL);
  for (let da = -1; da <= 1; da++)
    for (let db = -1; db <= 1; db++) {
      const arr = grid.get(ka + da + ":" + (kb + db));
      if (!arr) continue;
      for (const [s2, i2] of arr) {
        if (s2 === s) continue;
        if (nearM(p, streets[s2].pts[i2]) <= NEAR) return true;
      }
    }
  return false;
};

const names = [], types = [];
const nameIdx = new Map(), typeIdx = new Map();
const idOf = (map, list, v) => {
  if (!map.has(v)) { map.set(v, list.length); list.push(v); }
  return map.get(v);
};

const segs = [];
let junctions = 0, dropped = 0;
for (let s = 0; s < streets.length; s++) {
  const st = streets[s];
  const pts = st.pts || [];
  if (pts.length < 2) continue;
  const marks = [0];
  for (let i = 1; i < pts.length - 1; i++) if (isJunction(s, i)) { marks.push(i); junctions++; }
  marks.push(pts.length - 1);
  const ni = idOf(nameIdx, names, st.name || "");
  const ti = idOf(typeIdx, types, st.type || "");
  for (let m = 0; m < marks.length - 1; m++) {
    const run = pts.slice(marks[m], marks[m + 1] + 1);
    if (run.length < 2) continue;
    let len = 0;
    for (let i = 1; i < run.length; i++) len += nearM(run[i - 1], run[i]);
    if (len < 12) { dropped++; continue; }
    const flat = [ni, ti];
    for (const p of run) flat.push(+p[0].toFixed(6), +p[1].toFixed(6));
    segs.push(flat);
  }
}

fs.writeFileSync("assets/faqus-segments.json", JSON.stringify({ names, types, segs }));
const bytes = fs.statSync("assets/faqus-segments.json").size;
console.log("streets", streets.length, "junctions", junctions, "segments", segs.length, "dropped", dropped, "size", (bytes / 1048576).toFixed(2) + "MB");
