// node tests/order-names.mjs : يبني رسالة واتساب لكل صنف ويقارن الاسم اللي وصل بالاسم اللي في المنيو
import fs from "node:fs";
import { orderText, orderItemName } from "../src/lib/order.js";
const d = JSON.parse(fs.readFileSync(new URL("../items.json", import.meta.url), "utf8"));
const s = {
  whatsappTitle: "t",
  dineInLabel: "صالة",
  deliveryLabel: "ديلفري",
  nameLabel: "الاسم",
  addressLabel: "العنوان",
  phoneLabel: "ت",
  notesLabel: "م",
  notesEnabled: false,
  deliveryDisclaimer: "",
};
const strip = (x) => x.replace(/\u200F/g, "");
let bad = 0,
  changedVsData = [];
for (const it of d.items) {
  const shown = it.group ? `${it.group} ${it.size}` : it.name; // اللي المنيو بيعرضه
  for (const spice of [null, true, false]) {
    const msg = orderText(
      s,
      { type: "delivery", name: "a", address: "b", phone: "1" },
      [{ item: it, qty: 1, addons: [], unit: it.price, spice }],
      it.price
    );
    const line = strip(msg.split("\n").find((l) => l.includes("1. ")));
    const tail = spice == null ? "" : spice ? " (حار)" : " (عادي)";
    const expect = `1. ${orderItemName(it)}${it.variant ? " (" + it.variant + ")" : ""}${tail}`;
    if (line !== expect) {
      bad++;
      console.log("MISMATCH", it.id, line, "!=", expect);
    }
  }
  const nm = strip(orderItemName(it));
  // كل بيتزا لازم اسمها يبدأ بكلمة بيتزا (قاعدة يوسف)، ما عدا عرض 11/11 "1 بيتزا عرض"
  if ((/بيتزا/.test(nm) || /^بيتزا /.test(it.category)) && !nm.startsWith("بيتزا") && !it.offer) {
    bad++;
    console.log("PIZZA NAME", it.id, nm);
  }
  const menu = it.group ? [it.group, `${it.group} ${it.size}`] : [it.name];
  if (!menu.includes(nm)) {
    bad++;
    console.log("NOT MENU NAME", it.id, nm);
  }
  if (nm !== it.name) changedVsData.push(`${it.id}: ${it.name} -> ${nm}`);
}
// Latin/mixed
for (const name of ["Zinger Burger", "برجر Ranch", "Chicken ranch وسط", "v cola"]) {
  const m = orderText(
    s,
    { type: "delivery", name: "a", address: "b", phone: "1" },
    [{ item: { name, variant: "", price: 1 }, qty: 1, addons: [], unit: 1, spice: true }],
    1
  );
  const l = m.split("\n").find((x) => x.includes("1. "));
  if (!l.startsWith("\u200F") || strip(l) !== `1. ${name} (حار)`) {
    bad++;
    console.log("LATIN FAIL", name);
  }
}
console.log(
  `items checked: ${d.items.length}; name differs from items.json name: ${changedVsData.length}; failures: ${bad}`
);
console.log(changedVsData.join("\n"));
process.exit(bad ? 1 : 0);
