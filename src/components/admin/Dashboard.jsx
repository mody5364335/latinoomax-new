import React, { useEffect, useState } from "react";
import { readCount, readDays } from "../../lib/stats.js";
import { arNum, money } from "../../lib/format.js";

function Stat({ label, value, hint, loading }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <b>{loading ? "…" : typeof value === "number" ? arNum(value) : value}</b>
      {hint && <small>{hint}</small>}
    </div>
  );
}

function Bars({ days, loading }) {
  const max = Math.max(1, ...days.map((d) => Math.max(d.visits || 0, d.orders || 0)));
  return (
    <div className="bars">
      {days.map((d) => (
        <div className="bar-day" key={d.day}>
          <div className="bar-pair">
            <i className="bar visits" style={{ height: loading ? 0 : ((d.visits || 0) / max) * 100 + "%" }} />
            <i className="bar orders" style={{ height: loading ? 0 : ((d.orders || 0) / max) * 100 + "%" }} />
          </div>
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Dashboard({ items, zones, onGo }) {
  const [state, setState] = useState({ loading: true, visitsToday: null, ordersToday: null, visitsAll: null, ordersAll: null, days: [] });

  useEffect(() => {
    let alive = true;
    (async () => {
      const [visitsAll, ordersAll, visitDays, orderDays] = await Promise.all([
        readCount("visit", "all"),
        readCount("order", "all"),
        readDays("visit", 7),
        readDays("order", 7),
      ]);
      // اليوم الحالي بياخد رقمه من آخر يوم في القائمة (نفس المفتاح)
      const vd = visitDays[visitDays.length - 1]?.value,
        od = orderDays[orderDays.length - 1]?.value;
      if (!alive) return;
      setState({
        loading: false,
        visitsToday: vd,
        ordersToday: od,
        visitsAll,
        ordersAll,
        days: visitDays.map((d, n) => ({ ...d, visits: d.value, orders: orderDays[n]?.value })),
      });
    })();
    return () => {
      alive = false;
    };
  }, []);

  const hour = new Date().getHours();
  const hello = hour < 12 ? "صباح الخير" : hour < 18 ? "مساء الخير" : "مساء الخير";
  const today = new Date().toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" });
  const available = items.filter((i) => i.available).length;
  const hidden = items.length - available;
  const cats = new Set(items.map((i) => i.category)).size;
  const prices = zones.zones.map((z) => z.price);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{today}</p>
          <h1>{hello} يا محمد</h1>
          <p className="lead">دي نظرة سريعة على الموقع النهاردة.</p>
        </div>
      </div>

      <section className="stats">
        <Stat label="زيارات النهاردة" value={state.visitsToday ?? "—"} loading={state.loading} hint="كل فتحة للمنيو" />
        <Stat
          label="فتح واتساب النهاردة"
          value={state.ordersToday ?? "—"}
          loading={state.loading}
          hint="مش تأكيد إن الطلب اتبعت"
        />
        <Stat label="زيارات إجمالي" value={state.visitsAll ?? "—"} loading={state.loading} />
        <Stat label="فتح واتساب إجمالي" value={state.ordersAll ?? "—"} loading={state.loading} />
      </section>

      <p className="stats-note">الأرقام بتتجمع من أول زيارة، والرقم الصغير في أول يوم طبيعي مش عطل.</p>

      <section className="card wide">
        <div className="card-head">
          <h2>آخر ٧ أيام</h2>
          <div className="legend">
            <span><i className="dot visits" /> زيارات</span>
            <span><i className="dot orders" /> فتح واتساب</span>
          </div>
        </div>
        <Bars days={state.days} loading={state.loading} />
        <p className="foot-note">
          الأرقام من عدّاد خارجي بسيط ومش مربوط بأي بيانات عملاء: الزيارة بتتحسب كل مرة حد يفتح المنيو، والتاني بيتحسب
          لما العميل يفتح واتساب — مش لما يبعت الرسالة فعلاً، وواتساب مش بيرجع تأكيد. العدد تقريبي وممكن يتأخر دقيقة.
        </p>
      </section>

      <div className="two">
        <section className="card">
          <div className="card-head">
            <h2>المنيو</h2>
            <button className="link" onClick={() => onGo("items")}>افتح المنيو ←</button>
          </div>
          <div className="rows">
            <div className="row"><span>أصناف متاحة</span><b>{arNum(available)}</b></div>
            <div className="row"><span>أصناف مخفية</span><b>{arNum(hidden)}</b></div>
            <div className="row"><span>عدد الأقسام</span><b>{arNum(cats)}</b></div>
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <h2>التوصيل</h2>
            <button className="link" onClick={() => onGo("zones")}>افتح المناطق ←</button>
          </div>
          <div className="rows">
            <div className="row"><span>مناطق محددة</span><b>{arNum(zones.zones.length)}</b></div>
            <div className="row">
              <span>أسعار التوصيل</span>
              <b>{prices.length ? money(Math.min(...prices)) + " – " + money(Math.max(...prices)) : "لسه مفيش"}</b>
            </div>
            <div className="row"><span>حساب الرسوم على الموقع</span><b>{zones.enabled && zones.zones.length ? "شغال" : "متوقف"}</b></div>
          </div>
        </section>
      </div>
    </div>
  );
}
