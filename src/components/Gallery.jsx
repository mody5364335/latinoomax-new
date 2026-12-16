import React from "react";
import { bullMark } from "../assets/bullMark.js";

// صفحة الجاليري: الهيكل جاهز بنفس شكل صفحة البداية، والمحتوى هيتحدد بعدين.
export function Gallery() {
  return (
    <div className="landing gallery">
      <div className="landing-inner">
        <img className="landing-mark" src={bullMark} alt="" aria-hidden="true" />
        <h1 className="landing-name gallery-title">الجاليري</h1>
        <p className="gallery-note">صور المكان والأكل هتنزل هنا قريباً.</p>
        <a className="landing-btn primary" href="./">
          رجوع للرئيسية
        </a>
      </div>
    </div>
  );
}
