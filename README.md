# مِداد ستوديو

استوديو عربي (RTL) لتأليف الملازم والكتب الدراسية، مبني بالكامل بـ **HTML5 + CSS3 + JavaScript خالص** — ملف واحد مكتفٍ بذاته: `midad-app.html`.

الواجهة والمحرر والتخزين والتصدير كلها JavaScript محلي، بلا أي طبقة وسيطة، وبلا أي طلب شبكة وقت التشغيل. الخطوط (Cairo وAmiri وIBM Plex Mono) مضمَّنة داخل الملف بصيغة WOFF2/base64.

## التشغيل
- افتح `midad-app.html` في المتصفح، أو
- شغّل غلاف Electron: `cd midad-desktop && npm install && npm start`.

## البناء من المصادر
المصادر مفصولة في مجلدات، و`build.mjs` يدمجها في ملف HTML واحد:

```
src/        وحدات JavaScript (core / io / ui) بصيغة ESM
styles/     ملفات CSS (tokens ثم app)
assets/fonts/  خطوط WOFF2 وranges.json
template.html  قالب DOM وSVG بلا منطق
```

```bash
node build.mjs        # يبني midad-app.html + نسختَي سطح المكتب
node --test tests/    # اختبارات الوحدة والدخان
node verify.mjs       # بوابة الجودة (TOTAL_FAIL=0)
```

لا تعدّل `midad-app.html` يدوياً؛ عدّل المصادر ثم أعد البناء.

## البنية
- `midad-app.html` — التطبيق الكامل (الواجهة، المحرر، القوالب، التصدير).
- `midad-desktop/` — غلاف Electron يحمّل ملف HTML مباشرةً عبر `loadFile`.
- `android-icons/` — أيقونات الحزم.
- `.github/workflows/` — بناء ونشر حزم سطح المكتب.

مفتاح التخزين المحلي: `midad.studio.v1`. الطباعة PDF تبقى A4 افتراضياً مع احترام مقاس كل مستند واتجاهه.

## الترخيص
MIT — انظر `LICENSE`.
