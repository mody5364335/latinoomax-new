import React, { useEffect, useState } from "react";
import { bullMark } from "../assets/bullMark.js";
import { qodraLockup } from "../assets/qodraLockup.js";
import { defaults, plainPhoneNumbers } from "../lib/defaults.js";
import { socials } from "../lib/socials.js";
import { socialMarks } from "../lib/socialMarks.js";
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

// مقاس كل علامة مضبوط على وزنها البصري، مش على صندوق واحد: قرص فيسبوك تقيل،
// وانستجرام خطوط، وتيك توك أخف واحد، فكل واحدة ليها مقاسها عشان يبانوا نفس الحجم.
const MARK_SIZE = { facebook: 19.5, instagram: 22, tiktok: 23 };

function SocialMark({ type }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      style={{ width: MARK_SIZE[type], height: MARK_SIZE[type] }}
    >
      <path d={socialMarks[type]} />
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
                <span className="social-mark">
                  <SocialMark type={key} />
                </span>
                <span className="social-label">{label}</span>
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
