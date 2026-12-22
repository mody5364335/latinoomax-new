import React from "react";

const NAV = [
  ["home", "نظرة عامة", "M3 11l9-8 9 8M5 10v10h14V10"],
  ["items", "المنيو", "M4 6h16M4 12h16M4 18h10"],
  ["zones", "التوصيل", "M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"],
  ["tools", "الإعدادات", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12c0-.5 0-1-.1-1.4l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.4-1.4L14 3h-4l-.2 2.3c-.9.3-1.7.8-2.4 1.4l-2.3-1-2 3.4 2 1.5c-.1.4-.1.9-.1 1.4s0 1 .1 1.4l-2 1.5 2 3.4 2.3-1c.7.6 1.5 1.1 2.4 1.4L10 21h4l.2-2.3c.9-.3 1.7-.8 2.4-1.4l2.3 1 2-3.4-2-1.5c.1-.4.1-.9.1-1.4z"],
];

export function Shell({ tab, setTab, dirty, onPublish, busy, onLock, children }) {
  const anyDirty = dirty.items || dirty.zones;
  return (
    <div className="shell">
      <aside className="nav">
        <div className="nav-brand">
          <span className="logo">L✳</span>
          <div>
            <b>لاتينو ماكس</b>
            <small>لوحة التحكم</small>
          </div>
        </div>

        <nav>
          {NAV.map(([id, label, path]) => (
            <button key={id} className={"nav-item" + (tab === id ? " active" : "")} onClick={() => setTab(id)}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={path} />
              </svg>
              {label}
              {id === "items" && dirty.items && <i className="dot-live" />}
              {id === "zones" && dirty.zones && <i className="dot-live" />}
            </button>
          ))}
        </nav>

        <div className="nav-foot">
          <button className="primary full" onClick={onPublish} disabled={!!busy || !anyDirty}>
            {busy ? busy : anyDirty ? "نشر التعديلات" : "كل حاجة منشورة"}
          </button>
          <a className="nav-link" href="../menu.html" target="_blank" rel="noopener">
            شوف المنيو ↗
          </a>
          <button className="nav-link" onClick={onLock}>
            قفل اللوحة
          </button>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
