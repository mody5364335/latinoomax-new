import React from "react";

// أرقام عربية-هندية زي باقي اللوحة، والقيمة اللي بتتحفظ بتفضل أرقام لاتينية.
const AR = "٠١٢٣٤٥٦٧٨٩";
export const toArabicDigits = (v) => String(v ?? "").replace(/[0-9]/g, (d) => AR[+d]);
export const toLatinDigits = (v) =>
  String(v ?? "")
    .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)))
    .replace(/[^\d.]/g, "");

export function MoneyInput({ value, onChange, ...rest }) {
  return (
    <input
      type="text"
      inputMode="decimal"
      value={toArabicDigits(value)}
      onChange={(e) => onChange(toLatinDigits(e.target.value))}
      {...rest}
    />
  );
}
