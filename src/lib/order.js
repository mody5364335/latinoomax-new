import { money } from "./format.js";
import { defaults } from "./defaults.js";

const RLM = "\u200F";
const SERVICE_PERCENT = 12;
// "table" charges only dine-in table orders; "all" also charges delivery/takeaway.
const SERVICE_SCOPE = "table";
export const SERVICE_LABEL = `Service ${SERVICE_PERCENT}%`;

export function orderTotals(subtotal, { type, table }) {
  if (SERVICE_SCOPE !== "all" && !(type === "dineIn" && table)) return { service: null, grandTotal: subtotal };
  // The amount is charged once on the items subtotal, rounded to the nearest piastre.
  const subtotalPiastres = Math.round(subtotal * 100);
  const servicePiastres = Math.round((subtotalPiastres * SERVICE_PERCENT) / 100);
  return { service: servicePiastres / 100, grandTotal: (subtotalPiastres + servicePiastres) / 100 };
}

// اسم الصنف في الرسالة = نفس الاسم اللي العميل شايفه في المنيو.
// المنيو بيعرض اسم المجموعة (group) + الحجم للبيتزا، بينما الحقل name في items.json اسم قديم بترتيب مقلوب
// ("استيك مشوى البيتزا وسط"). الرسالة كانت بتاخد name الخام فتطلع بترتيب مختلف عن المنيو.
export function orderItemName(item) {
  if (!item.group) return item.name;
  const size = item.size || "";
  return size && !item.group.trim().endsWith(size) ? `${item.group} ${size}` : item.group;
}

// سطر الصنف بيبدأ بعلامة RTL، وأي كلمة لاتينية جواه (burger, ranch...) بتتقفل بعلامة RTL
// عشان الأقواس ورقم الترتيب وكلمة (حار) متتنقلش من مكانها لو الاسم فيه لاتيني.
export function bidiSafeLine(text) {
  return RLM + text.replace(/[A-Za-z][A-Za-z0-9 .'&-]*[A-Za-z0-9]|[A-Za-z]/g, (m) => m + RLM);
}

// رسالة الطلب على واتساب تكتب بالعربي في الحالتين، حتى لو الواجهة إنجليزي (قرار محمد 26 نوفمبر 2026).
// اختيار الشطة يظهر على سطر الصنف: (حار) أو (عادي) للأصناف اللي عليها الاختيار.
export function orderText(s, customer, lines, total, delivery = {}) {
  const { service, grandTotal } = orderTotals(total, customer);
  // رسوم التوصيل بتيجي من منطقة العميل على الخريطة (zones.json). لو مش معروفة، السطر بيقول إنها تتأكد مع الفرع.
  const fee = customer.type === "delivery" && !customer.table && Number.isFinite(delivery.fee) ? delivery.fee : null;
  const final = fee === null ? null : Math.round((grandTotal + fee) * 100) / 100;
  const spice = (l) => (l.spice == null ? "" : l.spice ? " (حار)" : " (عادي)");
  return [
    s.whatsappTitle,
    "نوع الطلب: " + (customer.type === "dineIn" ? s.dineInLabel : s.deliveryLabel),
    s.nameLabel + ": " + customer.name,
    ...(customer.table ? ["طاولة: " + customer.table] : [s.addressLabel + ": " + customer.address]),
    s.phoneLabel + ": " + customer.phone,
    "",
    ...lines.flatMap((l, n) => [
      bidiSafeLine(`${n + 1}. ${orderItemName(l.item)}${l.item.variant ? " (" + l.item.variant + ")" : ""}${spice(l)}`),
      ...(l.half ? [`  نص أول: ${l.half.a} | نص تاني: ${l.half.b}`] : []),
      `الكمية: ${l.qty} × سعر الصنف: ${money(l.item.price)}`,
      ...l.addons.map((a) => `  + ${a.name}: ${l.qty} × ${money(a.price)} = ${money(a.price * l.qty)}`),
      `سعر الوحدة بالإضافات: ${money(l.unit)} | إجمالي البند: ${money(l.unit * l.qty)}`,
      "",
    ]),
    `إجمالي الأصناف: ${money(total)}`,
    ...(service === null ? [] : [`${SERVICE_LABEL}: ${money(service)}`, `الإجمالي بعد الخدمة: ${money(grandTotal)}`]),
    ...(customer.type !== "delivery" || customer.table
      ? []
      : [
          fee === null
            ? "رسوم التوصيل: تتأكد مع الفرع"
            : `رسوم التوصيل${delivery.zone ? " (" + delivery.zone + ")" : ""}: ${money(fee)}`,
        ]),
    ...(final === null ? [] : [`الإجمالي النهائي: ${money(final)}`]),
    s.notesEnabled ? `${s.notesLabel}: ${customer.notes || "لا توجد"}` : "",
    "",
    customer.table || fee !== null ? "" : s.deliveryDisclaimer || defaults.deliveryDisclaimer,
  ]
    .filter((x) => x !== null)
    .join("\n");
}

export function internationalPhone(value) {
  let n = String(value || "").replace(/[^0-9]/g, "");
  if (n.startsWith("00")) n = n.slice(2);
  else if (n.startsWith("0")) n = "20" + n.slice(1);
  return n;
}
