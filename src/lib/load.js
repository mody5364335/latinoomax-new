import { useEffect, useState } from "react";
import { valid } from "./data.js";

// صفحات الموقع في جذر الريبو، ما عدا لوحة التحكم اللي بقت في /admin/.
// كل مسار لملف في الموقع بيتكتب من siteBase() عشان يشتغل من المكانين.
export const siteBase = () =>
  typeof location !== "undefined" && location.pathname.includes("/admin/") ? "../" : "./";

// يجيب items.json المنشور من الموقع نفسه.
export function usePublished() {
  let [state, setState] = useState({ data: null, error: "" });
  useEffect(() => {
    fetch(siteBase() + "items.json", { cache: "no-cache" })
      .then((r) => {
        if (!r.ok) throw Error("تعذر تحميل المنيو");
        return r.json();
      })
      .then((d) => setState({ data: valid(d), error: "" }))
      .catch((e) => setState({ data: null, error: e.message }));
  }, []);
  return state;
}
