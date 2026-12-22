import React, { useState } from "react";
import { MapCanvas } from "./admin/MapCanvas.jsx";
import { Modal } from "./Modal.jsx";
import { zoneAt, zoneColors } from "../lib/zones.js";
import { makeT, getLang, fmtMoney } from "../lib/i18n.js";

// نافذة تحديد مكان العميل: بيدوس على الخريطة، وبنحسب منطقته ورسوم التوصيل على طول.
// لو مكانه برّه المناطق، مبنمنعش الطلب: الرسوم بتفضل مفتوحة والفرع بيتفق معاه.
export function MapPicker({ shop, zones, value, onPick, onClose }) {
  const lang = getLang();
  const t = makeT(lang);
  const money = (n) => fmtMoney(lang, n);
  const [pin, setPin] = useState(value || null);
  const zone = pin ? zoneAt(pin, zones) : null;

  return (
    <Modal title={t("mapTitle")} onClose={onClose} className="map-dialog">
      <p className="muted">{t("mapHelp")}</p>
      <MapCanvas
        center={pin || [shop.lat, shop.lng]}
        zoom={pin ? 16 : 13}
        height={340}
        polygons={zones.map((z, n) => ({
          ...z,
          color: z.color || zoneColors[n % zoneColors.length],
          active: zone?.id === z.id,
        }))}
        markers={[
          { lat: shop.lat, lng: shop.lng, kind: "shop", label: shop.label },
          ...(pin ? [{ lat: pin[0], lng: pin[1], kind: "me" }] : []),
        ]}
        onPick={setPin}
        drawing
      />
      <div className="map-status">
        {!pin && <span className="muted">{t("zoneHint")}</span>}
        {pin && zone && (
          <span className="zone-chip">
            {zone.name} · {money(zone.price)}
          </span>
        )}
        {pin && !zone && <span className="warn">{t("outsideHint")}</span>}
      </div>
      <button className="primary full" disabled={!pin} onClick={() => onPick(pin)}>
        {t("mapConfirm")}
      </button>
    </Modal>
  );
}
