import React from "react";
import { defaults } from "../../lib/defaults.js";
import { forgetToken, hasToken } from "../../lib/adminTools.js";

export function ToolsPage({ s, onSettings, onExport, onImport, onRestore, msg, err, dirty, onPublish, busy, draftAt, backupAt, onExportBackup }) {
  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">الإعدادات</p>
        <h1>إعدادات الموقع والأدوات</h1>
        <p className="lead">كل حاجة هنا بتتنشر بنفس زرار "نشر التعديلات".</p>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>الواجهة والطلب</h2>
        </div>
        <div className="rows">
          <div className="row"><span>رقم واتساب الطلبات</span><b dir="ltr">{s.orderPhone}</b></div>
          <div className="row"><span>اسم المطعم</span><b>{s.brand}</b></div>
          <div className="row"><span>الدليفري</span><b>{s.deliveryEnabled ? "مفعّل" : "متوقف"}</b></div>
          <div className="row"><span>الصالة</span><b>{s.dineInEnabled ? "مفعّل" : "متوقف"}</b></div>
          <div className="row"><span>الفروع والأرقام</span><b>{(s.branches || []).length}</b></div>
        </div>
        <button className="secondary" onClick={onSettings}>تعديل الواجهة والطلب والفروع</button>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>النسخ والنشر</h2>
        </div>
        <div className="tools">
          <button className="secondary" onClick={onPublish} disabled={!!busy || !(dirty.items || dirty.zones)}>
            نشر التعديلات على الموقع
          </button>
          <button className="secondary" onClick={onExport}>تصدير نسخة items.json</button>
          <label className="secondary file">
            استيراد Excel / JSON
            <input type="file" accept=".xlsx,.xls,.csv,.json" onChange={onImport} />
          </label>
          <button className="secondary" onClick={onRestore}>استرجاع النسخة المنشورة</button>
          <button className="secondary" onClick={() => { forgetToken(); location.reload(); }}>
            مسح توكن GitHub من الجهاز
          </button>
        </div>
        <p className="foot-note">
          النشر بيبعت التعديلات اللي إنت عملتها في اللوحة بس، وبيحطها على آخر نسخة منشورة. حاجة زي صور الأصناف
          وأوصافها اللي جاية من الموقع مش بتتلمس إلا لو إنت عدلتها بنفسك. لو المسودة قديمة على الجهاز ده،
          اللوحة بتطلب منك ترجع للنسخة المنشورة الأول.
          {draftAt ? " المسودة دي مبنية على نسخة الموقع من " + draftAt + "." : ""}
        </p>
        <p className="foot-note">
          النشر محتاج GitHub token مرة واحدة في التاب ده ({hasToken() ? "محفوظ في التاب" : "لسه مش محفوظ"}). التوكن
          بيتمسح أول ما تقفل التاب. القفل المحلي للوحة مش حماية سيرفر: أي حد عنده التوكن ووصول للريبو هو اللي بينشر.
        </p>
      </section>

      {backupAt && (
        <section className="card">
          <div className="card-head">
            <h2>نسخة احتياطية</h2>
          </div>
          <p className="muted">
            مسودة قديمة محفوظة على الجهاز من {backupAt}. مش بتتنشر ومش بتأثر على المنيو، وبتفضل هنا لحد ما تمحيها.
          </p>
          <button className="secondary" onClick={onExportBackup}>
            تصدير المسودة القديمة
          </button>
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h2>ملاحظات</h2>
        </div>
        <p className="muted">
          المنيو ({defaults.brand}) بيتحفظ في <code>items.json</code>، ومناطق التوصيل في <code>zones.json</code>،
          والاتنين بيتنشروا في نفس الريبو اللي بيخدمه الموقع. لوحة التحكم على رابط لوحدها (<code>/admin/</code>) ومش
          مربوطة بأي زرار في الموقع.
        </p>
        {msg && <p className="notice">{msg}</p>}
        {err && <p className="error">{err}</p>}
      </section>
    </div>
  );
}
