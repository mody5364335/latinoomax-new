import React from "react";
import { DRAFT, read } from "./lib/storage.js";
import { valid } from "./lib/data.js";
import { usePublished } from "./lib/load.js";
import { Menu } from "./components/Menu.jsx";

// صفحة المنيو بس. المحرر اتنقل لملف منفصل (AdminApp) عشان كود اللوحة ميتنزّلش للزباين.
export function App() {
  let { data, error } = usePublished();
  if (error)
    return (
      <main className="empty">
        <h1>{error}</h1>
        <button onClick={() => location.reload()}>حاول تاني</button>
      </main>
    );
  if (!data)
    return (
      <div className="loading">
        LATINOO MAX
        <br />
        بنجهز المنيو...
      </div>
    );
  let shown = data;
  if (new URLSearchParams(location.search).has("preview")) {
    try {
      shown = valid(read(DRAFT, data));
    } catch {
      shown = data;
    }
  }
  return <Menu data={shown} />;
}
