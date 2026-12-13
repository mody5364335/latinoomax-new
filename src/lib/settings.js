import { internationalPhone } from "./order.js";

// الفرع ممكن ييجي بصيغتين: phones (قائمة) أو phone (رقم واحد).
// قائمة فاضية مع phone موجود كانت بتترفض غلط، فالفرع السليم كان بيوقف الحفظ كله.
export function branchPhones(b) {
  const list = (Array.isArray(b?.phones) ? b.phones : []).map((p) => String(p ?? "").trim()).filter(Boolean);
  if (list.length) return list;
  const one = String(b?.phone ?? "").trim();
  return one ? [one] : [];
}

// الأرقام بتتقبل محلية (01012345678) أو دولية (+201012345678) وبتتحول لدولية قبل الحفظ،
// عشان لينك واتساب يشتغل مهما كتبها اللي بيعدل.
export function phoneOk(value) {
  return /^\d{10,15}$/.test(internationalPhone(value));
}

export function checkBranch(b) {
  if (!String(b?.name ?? "").trim()) return "اكتب اسم الفرع";
  const phones = branchPhones(b);
  if (!phones.length) return "اكتب رقم واحد على الأقل للفرع";
  const bad = phones.find((p) => !/^\+?[\d\s()-]{8,22}$/.test(p) || !phoneOk(p));
  if (bad) return `الرقم "${bad}" مش مظبوط. اكتبه زي 01012345678 أو +201012345678، وافصل الأرقام بفاصلة إنجليزية.`;
  return "";
}

export function checkSettings(v) {
  if (!phoneOk(v?.orderPhone)) return "رقم استقبال واتساب مش مظبوط. اكتبه زي 01012345678 أو 201012345678، أرقام فقط.";
  const branches = Array.isArray(v?.branches) ? v.branches : [];
  for (const b of branches) {
    const problem = checkBranch(b);
    if (problem) return problem;
  }
  return "";
}

// الإعدادات اللي بتتحفظ هي اللي بتتنشر: رقم الطلب دولي، وكل فرع معاه قائمة أرقام مليانة.
export function normalizeSettings(v) {
  const out = { ...v, orderPhone: internationalPhone(v?.orderPhone) };
  if (Array.isArray(v?.branches)) {
    out.branches = v.branches.map((b) => {
      const phones = branchPhones(b);
      return { ...b, phones, phone: phones[0] || "" };
    });
  }
  return out;
}
