import { useEffect, useState } from "react";
import { valid } from "./data.js";

// يجيب items.json المنشور من الموقع نفسه.
export function usePublished() {
  let [state, setState] = useState({ data: null, error: "" });
  useEffect(() => {
    fetch("./items.json", { cache: "no-cache" })
      .then((r) => {
        if (!r.ok) throw Error("تعذر تحميل المنيو");
        return r.json();
      })
      .then((d) => setState({ data: valid(d), error: "" }))
      .catch((e) => setState({ data: null, error: e.message }));
  }, []);
  return state;
}
