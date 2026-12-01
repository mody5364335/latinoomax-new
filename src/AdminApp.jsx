import React from "react";
import { usePublished } from "./lib/load.js";
import { Admin } from "./components/Admin.jsx";

// صفحة المحرر بس (admin.html). مفيش أي رابط ليها من المنيو.
export function AdminApp() {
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
        بنجهز المحرر...
      </div>
    );
  return <Admin published={data} />;
}
