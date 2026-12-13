import { test, expect } from "@playwright/test";
import { branchPhones, checkSettings, normalizeSettings } from "../src/lib/settings.js";

const branch = (o) => ({ name: "فرع", address: "", ...o });

test("a branch with an empty phones list still counts its single phone", () => {
  expect(branchPhones(branch({ phones: [], phone: "01068189818" }))).toEqual(["01068189818"]);
  expect(branchPhones(branch({ phones: [" ", ""], phone: "01068189818" }))).toEqual(["01068189818"]);
  expect(branchPhones(branch({ phones: ["01000241182"], phone: "01068189818" }))).toEqual(["01000241182"]);
});

test("settings accept a local order number and save it in international form", () => {
  const v = { orderPhone: "01068189818", branches: [branch({ phones: ["01068189818", "+201000241182"] })] };
  expect(checkSettings(v)).toBe("");
  expect(normalizeSettings(v).orderPhone).toBe("201068189818");
  expect(normalizeSettings(v).branches[0].phones).toEqual(["01068189818", "+201000241182"]);
  expect(normalizeSettings(v).branches[0].phone).toBe("01068189818");
});

test("a bad order number is refused with a readable message", () => {
  expect(checkSettings({ orderPhone: "0106818" })).toMatch(/رقم استقبال واتساب/);
  expect(checkSettings({ orderPhone: "01068189818", branches: [branch({ phones: [] })] })).toMatch(/رقم واحد/);
  expect(checkSettings({ orderPhone: "01068189818", branches: [branch({ phones: ["abc"] })] })).toMatch(/مش مظبوط/);
  expect(checkSettings({ orderPhone: "01068189818", branches: [{ name: "", phones: ["01068189818"] }] })).toMatch(
    /اسم الفرع/
  );
});

test("a branch given as phone only is published with a filled phones list", () => {
  const out = normalizeSettings({ orderPhone: "201040580225", branches: [{ name: "فرع", phone: "0553967280" }] });
  expect(out.branches[0].phones).toEqual(["0553967280"]);
});
