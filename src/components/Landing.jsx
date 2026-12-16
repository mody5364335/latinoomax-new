import React, { useEffect, useState } from "react";
import { bullMark } from "../assets/bullMark.js";
import { qodraLockup } from "../assets/qodraLockup.js";
import { defaults, plainPhoneNumbers } from "../lib/defaults.js";
import { socials } from "../lib/socials.js";
import { landingWhatsapp } from "../lib/contact.js";
import { internationalPhone } from "../lib/order.js";
import { Icon } from "./Icon.jsx";
import { MusicPlayer } from "./MusicPlayer.jsx";

// صفحة البداية: اسم المكان، رمز الثور، أرقام التواصل، وبعدهم الأزرار.
// الأرقام والعنوان بيتقروا من settings في items.json، فلو اتغيروا من اللوحة الصفحة بتتغير معاهم.

const SOCIAL = [
  { key: "facebook", label: "فيسبوك" },
  { key: "instagram", label: "انستجرام" },
  { key: "tiktok", label: "تيك توك" },
];

function SocialIcon({ type }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {type === "facebook" && (
        <path d="M14.5 8.5H17V5.6h-2.6c-2.2 0-3.4 1.3-3.4 3.4v1.6H9v2.9h2v7h3v-7h2.3l.4-2.9H14v-1.2c0-.6.1-.9.5-.9z" />
      )}
      {type === "instagram" && (
        <>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <line x1="17.2" y1="6.8" x2="17.21" y2="6.8" />
        </>
      )}
      {type === "tiktok" && (
        <>
          <path d="M14.2 3.5v10.6a3.6 3.6 0 1 1-3.1-3.57" />
          <path d="M14.2 3.5c.5 2.3 2 3.7 4.3 3.95" />
        </>
      )}
    </svg>
  );
}

// نصوص زر الموسيقى، نفس اللي في المنيو.
const T = { musicPlay: "تشغيل الموسيقى", musicPause: "إيقاف الموسيقى" };
const t = (k) => T[k] || k;

const isPlain = (phone) => plainPhoneNumbers.includes(String(phone || "").replace(/[^0-9]/g, ""));

export function Landing() {
  const [s, setS] = useState(defaults);
  useEffect(() => {
    let alive = true;
    fetch("./items.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d && d.settings) setS({ ...defaults, ...d.settings });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const branch = (Array.isArray(s.branches) && s.branches[0]) || defaults.branches[0];
  const phones = (branch.phones || [branch.phone]).filter(Boolean);
  const mobiles = phones.filter((p) => !isPlain(p));
  const landlines = phones.filter(isPlain);
  const address = branch.address || "";
  return (
    <div className="landing">
      <div className="landing-inner">
        <h1 className="landing-name">لاتينو ماكس</h1>
        <img className="landing-mark" src={bullMark} alt="" aria-hidden="true" />
        {mobiles.length > 0 && (
          <p className="landing-numbers" dir="ltr">
            {mobiles.map((p, i) => (
              <React.Fragment key={p}>
                {i > 0 && <span className="dot" aria-hidden="true" />}
                <bdi>{p}</bdi>
              </React.Fragment>
            ))}
          </p>
        )}
        <span className="landing-rule" aria-hidden="true" />
        <nav className="landing-actions" aria-label="لاتينو ماكس">
          <a className="landing-btn primary" href="./menu.html">
            المنيو
          </a>
          <a className="landing-btn ghost" href="./gallery.html">
            الجاليري
          </a>
        </nav>
        <div className="landing-social">
          {SOCIAL.map(({ key, label }) => {
            const url = socials[key];
            const inner = (
              <>
                <SocialIcon type={key} />
                <span>{label}</span>
              </>
            );
            return url ? (
              <a key={key} className="social-btn" href={url} target="_blank" rel="noopener noreferrer">
                {inner}
              </a>
            ) : (
              <span key={key} className="social-btn is-soon" aria-disabled="true">
                {inner}
              </span>
            );
          })}
        </div>
        {SOCIAL.some(({ key }) => !socials[key]) && <p className="landing-soon-note">لينكات الصفحات هتتضاف قريباً</p>}
        <a
          className="landing-btn whatsapp"
          href={"https://wa.me/" + internationalPhone(landingWhatsapp)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon type="chat" />
          <span>اطلب على واتساب</span>
        </a>
        <div className="landing-calls">
          {mobiles.map((p) => (
            <a key={p} className="call-row" href={"tel:" + p.replace(/[^+0-9]/g, "")}>
              <span className="call-label">
                <Icon type="phone" />
                اتصال
              </span>
              <bdi>{p}</bdi>
            </a>
          ))}
          {landlines.map((p) => (
            <div key={p} className="call-row plain">
              <span className="call-label">تليفون</span>
              <bdi>{p}</bdi>
            </div>
          ))}
        </div>
        {address && (
          <p className="landing-address">
            <Icon type="pin" />
            <span>{address}</span>
          </p>
        )}
        <div className="landing-foot">
          <p dir="ltr">LatinooMax Restaurant &amp; Cafe. All Rights Reserved 2026 - 2027</p>
          <p className="landing-dev">
            <span>تطوير</span>
            <img src={qodraLockup} alt="Qodra | قدرة" />
          </p>
          <p className="landing-music">
            موسيقى الخلفية: <span dir="ltr">La Vie Élégante · Jakob Welik</span>
            <br />
            <span dir="ltr">
              Duet Musette · Kevin MacLeod (
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
                CC BY 4.0
              </a>
              )
            </span>
          </p>
        </div>
      </div>
      <MusicPlayer t={t} />
    </div>
  );
}
