// دمج ثلاثي بين: النسخة اللي المسودة بدأت منها (base)، والمسودة الحالية (draft)، والملف المنشور دلوقتي (published).
// الفكرة: بننشر الفرق اللي إنت عملته في اللوحة بس، مش المسودة كلها.
// أي حاجة اللوحة ما لمستهاش (صورة الشيف، الوصف بتاع المطبخ، إخفاء صنف، تركيب الإضافات،
// وأي خانة جديدة تتضاف للمنيو بعدين) بتفضل زي ما هي في النسخة المنشورة.
const clone = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// المفاتيح اللي بنقارنها لكل صنف: أي مفتاح في المسودة أو في الأساس.
function keysOf(a, b) {
  return new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
}

export function mergeMenu(base, draft, published) {
  if (!base || !Array.isArray(base.items)) throw Error("مفيش نسخة أساس للمسودة، فمش ممكن أتأكد إن النشر مش هيمسح تعديلات الموقع");
  if (!draft || !Array.isArray(draft.items)) throw Error("المسودة مش سليمة");
  if (!published || !Array.isArray(published.items)) throw Error("مش قادر أقرأ المنيو المنشور");

  const merged = clone(published);
  const byId = new Map(merged.items.map((i) => [String(i.id), i]));
  const baseById = new Map(base.items.map((i) => [String(i.id), i]));
  const draftIds = new Set(draft.items.map((i) => String(i.id)));

  const fields = {};
  const skipped = [];
  let added = 0;
  let removed = 0;

  for (const d of draft.items) {
    const id = String(d.id);
    const p = byId.get(id);
    const b = baseById.get(id);
    if (!p) {
      // صنف جديد في المسودة: نضيفه. لو كان في الأساس واتشال من المنشور بعدين، منرجّعوش.
      if (b) {
        // بس لو إنت كنت عدلت فيه، بنقولك إن التعديل ده مش هيتنشر.
        if (!same(d, b)) skipped.push(d.name || id);
        continue;
      }
      const copy = clone(d);
      merged.items.push(copy);
      byId.set(id, copy);
      added++;
      continue;
    }
    if (!b) {
      // في المسودة والمنشور بس مش في الأساس: مش عارف إيه اللي إنت عدلته فيه، فمش بنلمسه.
      skipped.push(d.name || id);
      continue;
    }
    for (const k of keysOf(d, b)) {
      if (same(d[k], b[k])) continue;
      if (k in d) p[k] = clone(d[k]);
      else delete p[k];
      fields[k] = (fields[k] || 0) + 1;
    }
  }

  // أصناف كانت في الأساس واتشالت من المسودة: دي حذف مقصود.
  merged.items = merged.items.filter((i) => {
    const id = String(i.id);
    if (baseById.has(id) && !draftIds.has(id)) {
      removed++;
      return false;
    }
    return true;
  });

  // الإعدادات: بنكتب بس المفاتيح اللي اتغيرت في المسودة.
  const bs = base.settings || {};
  const ds = draft.settings || {};
  let settings = 0;
  if (Object.keys(ds).length) {
    merged.settings = { ...(merged.settings || {}) };
    for (const k of keysOf(ds, bs)) {
      if (same(ds[k], bs[k])) continue;
      if (k in ds) merged.settings[k] = clone(ds[k]);
      else delete merged.settings[k];
      settings++;
    }
  }

  // أي مفاتيح تانية على مستوى الملف (نسخة، عملة، خريطة صور...).
  for (const k of keysOf(draft, base)) {
    if (k === "items" || k === "settings") continue;
    if (same(draft[k], base[k])) continue;
    if (k in draft) merged[k] = clone(draft[k]);
    else delete merged[k];
  }

  const total = Object.values(fields).reduce((a, b) => a + b, 0) + added + removed + settings;
  return { merged, summary: { fields, added, removed, skipped, settings, total } };
}
