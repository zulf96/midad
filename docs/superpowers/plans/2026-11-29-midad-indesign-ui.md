# واجهة InDesign الاحترافية Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** بناء شريط قوائم منسدل يعمل، وشريط تحكم، وعمود أدوات رفيع، ورصيف لوحات، وشريط حالة بنمط InDesign.

**Architecture:** تُضاف بنية DOM جديدة في template.html، وتُعاد توجيه عناصر موجودة عبر CSS، وتُضاف طبقة تفويض أحداث صغيرة في src/app.js tanpa تغيير منطق المحرر.

**Tech Stack:** HTML5/CSS3/JS خالص، Node المدمج، نفس نظام البناء.

**Spec:** docs/superpowers/specs/2026-11-29-midad-indesign-ui-design.md

## Global Constraints
- عربية RTL، ملف واحد بلا CDN، الوضع الليلي و Adobe للواجهة فقط، ورقة المستند بيضاء.
- كل الأزرار الحالية ومعرّفاتها ووظائفها تبقى صالحة؛ لا تغيير في التخزين أو الطباعة.
- node build.mjs يكتب النسخ الثلاث؛ node --test tests/ و node verify.mjs يجب أن يمرّا.

## Review Focus
1. قوائم لا تُفتح → اختبار menu_bar_present + فحص ضغط فعلي على كل قائمة.
2. قوائم تفتح خارج الشاشة → قواعد القوائم تستخدم top:100% و left:0 والتحقق من موضعها.
3. أوامر القوائم لا تنفّذ → تفويض إلى عناصر موجودة بـ data-action-target.
4. اللوحة تغطي الصفحة → تخطيط بـ grid/مساحات محسوبة.
5. الوضع الليلي يكسر التباين → فحص بصري نهاري/ليلي.

---

### Task 1: شريط القوائم والاختبارات
**Files:** Modify template.html, styles/app.css, src/app.js, tests/menu.test.mjs
- [x] Step 1: اكتب اختبارات فشل: menu_bar_present، menu_actions_delegated، menu_dropdowns_in_viewport_css.
- [x] Step 2: شغّلها وتأكد من الفشل.
- [x] Step 3: أضف nav#menuBar بثمانية قوائم وقوائم منسدلة بأوامر data-action-target، وأضف CSS موضع القوائم، وأضف منطق الفتح والإغلاق والتفويض في src/app.js.
- [x] Step 4: شغّل الاختبارات وتأكد من النجاح.

### Task 2: شريط التحكم وال أدوات واللوحات
**Files:** Modify template.html, styles/app.css
- [x] Step 1: حوّل quickBar إلى شريط تحكم أفقي أسفل القوائم.
- [x] Step 2: اجعل editorToolbar عموداً رفيعاً على اليسار بـ44px مع قوائم فرعية تُفتح إلى اليمين.
- [x] Step 3: نسّق editorSidebar كلوحة يمنى بتبويبات صفحات/خصائص/ألوان.
- [x] Step 4: تحقق بصرياً من عدم تغطية الورقة.

### Task 3: شريط الحالة والتحقق النهائي
**Files:** Modify template.html, styles/app.css
- [x] Step 1: انقل docStatsBar إلى footer#appStatusBar مع رقم الصفحة والمقاس والتكبير.
- [x] Step 2: شغّل node build.mjs و node --test tests/ و node verify.mjs.
- [x] Step 3: جولة متصفح: اضغط كل قائمة وتأكد من ظهورها وتنفيذ أمرها، ثم الوضع الليلي.
- [x] Step 4: Commit وادفع على main.
