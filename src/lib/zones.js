import { norm } from "./format.js";
import { siteBase } from "./load.js";

export const ZONES_FILE = "zones.json";
export const ZONES_DRAFT = "latino-zones-draft-v1";
export const ZONES_BASE = "latino-zones-base-v1";

// الفاقوس: نفس النقطة اللي محمد بعتها (25 نوفمبر 2026)، بتستخدم كمركز للخريطة
// ولما يفتح لوحة التوصيل أول مرة.
export const SHOP = { lat: 30.725793, lng: 31.788032, label: "لاتينو ماكس" };

export function emptyZones() {
  return { version: 1, enabled: true, shop: { ...SHOP }, zones: [] };
}

export function validZones(d) {
  const out = { ...emptyZones(), ...(d || {}) };
  out.shop = { ...SHOP, ...(d?.shop || {}) };
  out.zones = (Array.isArray(d?.zones) ? d.zones : [])
    .filter((z) => z && Array.isArray(z.polygon) && z.polygon.length >= 3)
    .map((z, n) => ({
      id: String(z.id || "z" + (n + 1)),
      name: String(z.name || "منطقة " + (n + 1)).trim(),
      price: Math.max(0, Number(z.price) || 0),
      polygon: z.polygon.map((p) => [Number(p[0]), Number(p[1])]),
      streetIds: Array.isArray(z.streetIds) ? z.streetIds.map(Number).filter((x) => Number.isFinite(x)) : [],
      color: z.color || "",
    }));
  out.enabled = out.enabled !== false;
  return out;
}

export async function loadZones() {
  try {
    const r = await fetch(siteBase() + ZONES_FILE, { cache: "no-cache" });
    if (!r.ok) throw Error("zones " + r.status);
    return validZones(await r.json());
  } catch {
    return emptyZones();
  }
}

// حساب النقطة جوه مضلع (ray casting). الإحداثيات [خط عرض، خط طول].
export function inPolygon(point, polygon) {
  const [y, x] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i],
      [yj, xj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function zoneAt(point, zones) {
  if (!point) return null;
  return zones.find((z) => inPolygon(point, z.polygon)) || null;
}

// لو العميل كتب اسم المنطقة في العنوان (مش دبس على الخريطة)، بنطابق الاسم.
// أطول اسم مطابق بيكسب، عشان "الديدامون" متتلبسش على "الديدامون الجديدة".
// بنحوّل أي علامة ترقيم أو شرطة لمسافة، عشان "شارع العدوي، جنب المطعم" يطابق "شارع العدوي".
const words = (s) =>
  " " +
  norm(s)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim() +
  " ";

export function zoneByName(text, zones) {
  const t = words(text);
  let best = null;
  for (const z of zones) {
    const name = words(z.name).trim();
    if (name.length > 2 && t.includes(" " + name + " ") && (!best || name.length > words(best.name).trim().length)) best = z;
  }
  return best;
}

export function bounds(polygon) {
  let n = -90,
    s = 90,
    e = -180,
    w = 180;
  for (const [lat, lng] of polygon) {
    n = Math.max(n, lat);
    s = Math.min(s, lat);
    e = Math.max(e, lng);
    w = Math.min(w, lng);
  }
  return { n, s, e, w };
}

export function centroid(polygon) {
  const b = bounds(polygon);
  return [(b.n + b.s) / 2, (b.e + b.w) / 2];
}

export function zonesCenter(zones, shop) {
  if (!zones.length) return [shop.lat, shop.lng];
  const all = zones.flatMap((z) => z.polygon);
  return centroid(all);
}

export const zoneColors = ["#e8b04a", "#d98f4b", "#c9743f", "#b45f3a", "#e0a35c", "#a9754a", "#d4b483"];
export const nextColor = (zones) => zoneColors[zones.length % zoneColors.length];
