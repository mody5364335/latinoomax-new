import React from "react";
import { arNum } from "../../lib/format.js";
import { StreetZones } from "./StreetZones.jsx";

// تبويب التوصيل: الغلاف بس. المحرر نفسه في StreetZones.
export function ZonesPage({ zones, updateZones, setErr }) {
  const count = zones.zones.length;
  return (
    <div className="page">
      <div className="page-head row">
        <div>
          <p className="eyebrow">التوصيل</p>
          <h1>مناطق التوصيل</h1>
          <p className="lead">
            {count
              ? arNum(count) + " منطقة محددة · الرسوم تُحسب للعميل على الخريطة"
              : "اضغط على الشارع في الخريطة وابدأ أول منطقة"}
          </p>
        </div>
        <div className="head-actions">
          <label className="switch inline">
            <input
              type="checkbox"
              checked={zones.enabled !== false}
              onChange={(e) => updateZones({ ...zones, enabled: e.target.checked })}
            />
            <span>
              <b>حساب الرسوم على الموقع</b>
              <small>{zones.enabled !== false ? "شغال" : "متوقف — العميل بيشوف العنوان بس"}</small>
            </span>
          </label>
        </div>
      </div>
      <StreetZones zones={zones} updateZones={updateZones} setErr={setErr} />
    </div>
  );
}
