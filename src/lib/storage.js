export const DRAFT = "latino-draft-v1";
export const DRAFT_BASE = "latino-draft-base-v1";
// اللقطة اللي المسودة بدأت منها (نص items.json المنشور وقتها). النشر بيدمج تعديلات المسودة عليها
// بدل ما يكتب المسودة كلها، فحاجة اللوحة ما شايفهاش (زي الصور والأوصاف اللي جاية من الموقع) بتفضل زي ما هي.
export const DRAFT_SNAPSHOT = "latino-draft-snapshot-v1";
// مسودة قديمة بتتحفظ هنا قبل ما "استرجاع النسخة المنشورة" يشيلها، عشان مفيش شغل يضيع.
export const DRAFT_BACKUP = "latino-draft-backup-v1";
export const LOCK = "latino-editor-lock-v1";
export const CART = "latino-react-cart-v2";
export const ORDER_BACKUP = "latino-order-backup-v1";
export const read = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
export const store = (k, v) => {
  localStorage.setItem(k, JSON.stringify(v));
};
