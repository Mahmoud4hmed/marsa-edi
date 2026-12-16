# Marsa EDI · لجنة مشروع التخرج

> يوثّق هذا التقرير اختبارات نسخة المشروع المحلية السابقة. ابدأ من [تعليمات تشغيل النسخة المنشورة](README.md) عند تثبيت المشروع من GitHub.

## تشغيل Docker والتحقق منه · 14 ديسمبر 2026

ابدأ من [دليل الطلاب](README.md). من مجلد `compose.yaml` استخدم `docker compose up --build` أول مرة ثم `docker compose up`. رابط العرض [http://localhost:3000](http://localhost:3000). شغّل نسخة واحدة فقط على المنفذ 3000. الأقسام التالية لهذا الاختبار توثّق أيضًا النسخة المحلية السابقة بقاعدة تطوير مستقلة.

| الفحص | النتيجة المقاسة على Windows وDocker Desktop |
|---|---|
| التكوين والبناء | نجح `docker compose config --quiet`. استغرق أول بناء للصورتين 172.99 ثانية شاملة التنزيل، ثم 20.30 ثانية من بدء التشغيل حتى ظهور `healthy` للخدمتين في مشروع الاختبار. أظهر `docker image ls` استخدام 273 MB على القرص لـ Django و382 MB لـ Next.js، وحجم محتوى 60.5 و93 MB على الترتيب. |
| العزل والتوجيه | أوقفنا خوادم التطوير قبل الاختبار. المنفذ المنشور الوحيد هو `127.0.0.1:3000`. تحقّقنا من توجيه `/api` إلى `http://backend:8000` داخل خادم Next.js. الخدمتان تعملان بمستخدمين غير جذر. أوقفنا مقبس التحكّم الاختياري لـ Gunicorn بعد خطأ صلاحيات، والسجل النهائي خالٍ من الخطأ. |
| التهيئة | أنشأ كل من `marsa-qa` و`marsa` مساحة SQLite جديدة منفصلة. نُفِّذت الترحيلات تلقائيًا، ثم أُنشئت 4 حسابات و6 شحنات مُفرج عنها و55 حدثًا و43 رسالة نجح تحليلها جميعًا. لا توجد ملفات ثابتة يتعيّن جمعها من Django. |
| المتصفح | في Chromium 156 اختبرنا الحسابات الأربعة في جلسات مستقلة، والخروج وإعادة التحميل والعربية والإنجليزية والموبايل و[المشهد التفاعلي](docs/qa/compose-interactive.png). تحقّقنا من إرسال CSRF في الدخول والخروج، ولم تُسجّل أخطاء بالمتصفح أو طلبات خارجية. |
| رحلة العرض | في `marsa-qa` أنشأنا الشحنة `SH-072B17D7` بالحاوية `CSQU3054383` وبيانات الدليل. طابقت المعاينة رسالة الحجز المستلمة. نجح التأكيد والتعليمات وإصدار وإرسال البوليصة وتقديم البيان والمراجعة والإفراج. تأكدنا من فكّ الرسائل وتحديث الشاشات تلقائيًا خلال 506–1036 مللي ثانية. [نتائج الرحلة](docs/qa/compose-result.json) |
| الحسابات | تغيّر متوسط الدورة من 70 إلى 60 ساعة والتخليص من 13 إلى 11.14 ساعة ودقة المستندات من 23/24 إلى 27/28 أي 96.43%. تطابقت حسابات الخادم مع [شاشة المدير](docs/qa/compose-after.png). |
| استمرارية البيانات | أضفنا حسابًا وعدّلنا اسمه وكلمة مروره في مساحة الاختبار. تطابقت بصمات SHA-256 لصفوف 5 حسابات و7 شحنات و65 حدثًا و50 رسالة بعد الإيقاف والتشغيل، ثم `down` وإعادة الإنشاء، ثم إعادة البناء مع `--force-recreate`. تخطى أمر التهيئة القاعدة الممتلئة. [قبل](docs/qa/snapshot-original.txt) · [بعد الإيقاف](docs/qa/snapshot-stopped.txt) · [بعد الإنشاء](docs/qa/snapshot-recreated.txt) · [بعد البناء](docs/qa/snapshot-rebuilt.txt) |
| النسخة النهائية | أوقفنا مشروع الاختبار واحتفظنا بمساحته المنفصلة. شغّلنا `docker compose up --build` من الجذر وتحققنا من الصحة ومن حساب المدير ومؤشرات الشحنات الست بعد تحديث المتصفح. نجح `migrate --check` و17 اختبار Django داخل Docker ومحليًا، ونجحت فحوص ESLint وTypeScript والبناء المحلي واتصال Next.js المحلي بـ Django. لم تتغير بصمة `backend/db.sqlite3`. |

لم نُعد تشغيل الكمبيوتر أو Docker Desktop لاختبار انقطاع كامل، ولم نختبر على جهاز ثانٍ. التوقيت مرتبط بالجهاز وسرعة التنزيل.

## مراجعة الإصلاحات النهائية · 14 ديسمبر 2026، الساعة 02:16 بتوقيت القاهرة

النتائج التالية تخص آخر نسخة. قسم الأدلة الأصلي في نهاية الملف يصف الاختبارات السابقة للمراجعة المستقلة.

|المشكلة|السبب والتعديل|دليل التحقق|
|---|---|---|
|01 · التتبع بعد الإفراج|كان الخادم يقبل التتبع بمجرد وجود تأكيد، وكانت الواجهة تعتمد على آخر حدث. أصبح الإفراج نهائياً في الخادم والتقرير، وتختفي أدوات التتبع للخط والمدير. تصحيح المستندات مستقل.|رفض طلب حديث وطلب بإصدار قديم برمز 409. لم تتغير السجلات أو أوقات الإفراج أو المؤشرات. [الشحنة الفعلية بالعربية](docs/qa/fix-live-ar.png) و[بالإنجليزية](docs/qa/fix-live-en.png).|
|02 · التكرار والرجوع|لم تكن هناك مقارنة بآخر مرحلة تشغيلية. يقارن الخادم بأبعد مرحلة مسجلة داخل معاملة SQLite الفورية مع فحص الإصدار الحالي. يبدأ الاختيار بالحالة الفعلية أو باختيار فارغ، ويُعطّل الإرسال حتى اختيار تقدّم صالح.|طلبان متزامنان لنفس المغادرة أعطيا 200 و409. سُجّل حدث واحد ورسالة IFTSTA واحدة لكل من التحميل والمغادرة والوصول. رفض الخادم التكرار والرجوع حتى بعد تقديم البيان. [الاختيار الحالي](docs/qa/fix-tracking.png).|
|03 · الوزن بالأرقام العربية|كانت المدخلات تصل مباشرة إلى التحقق المقيّد بالأرقام الغربية. توحّد الواجهة والخادم الأرقام ٠–٩ والفاصل ٫ قبل التحقق، في المسودة والحجز والتصحيح. تظل القاعدة أكبر من صفر وحتى 30,480 كجم بثلاث منازل عشرية كحد أقصى.|نجحت القيم الخمس المطلوبة، ورُفضت الأصفار والسوالب وتجاوز الحد والدقة والنصوص والفواصل غير السليمة. ظهرت ١٨٥٠٠٫١٢٥ في [معاينة EDI](docs/qa/fix-preview.png) بصيغة 18500.125. وصل تصحيح مستقل بوزن 18501.25 مع بقاء الرسالة الأصلية.|

**حالة بيانات العرض** — الشحنة SH-DC0D278E أُفرج عنها الساعة 01:59:05 بتوقيت القاهرة ثم سُجل التحميل والوصول بعدها. الحالة الحالية للحاوية محسوبة، لذا كفى تصحيح حسابها دون تعديل قاعدة البيانات. تحققنا بعد إعادة التحميل على المنفذ 3000 من ظهور الإفراج للشحنة والحاوية وبقاء 19 حدثاً و14 رسالة للشحنة. تطابقت بصمات SHA-256 لجميع صفوف جداول الشحنات التسع والأحداث الـ94 والرسائل الـ71 قبل الاختبار وبعده.

**الاختبارات** — فشلت الاختبارات الخمسة الجديدة قبل الإصلاح، ثم نجحت كل اختبارات Django وعددها 17. نجحت فحوص check وmakemigrations --check --dry-run وmigrate --check وESLint وtsc --noEmit وnext build وgit diff --check. لم يلزم ترحيل جديد.

**المتصفح** — استُخدمت أربع جلسات Chromium مستقلة ببيانات الحسابات التجريبية على نسخة مؤقتة من SQLite. وُجهت طلبات واجهة الاختبار إلى Django المعزول. أكملت الشحنة SH-B90710B9 دورة المسودة وتعديلها ثم إعادة التحميل والحجز والتأكيد والتعليمات والإصدار والإرسال والبيان والمراجعة والإفراج والتصحيح. تم التحقق من صلاحيات 403، وتطابق المعاينة والاستلام، وحالتي RTL وLTR، وعرض 1366×800 و390×844. تغيّر متوسط الدورة من 46.67 إلى 42.01 ساعة على النسخة المؤقتة. [نتائج المتصفح](docs/qa/fix-results.json) و[عرض الهاتف](docs/qa/fix-mobile-final.png). شغّلنا النسخة الفعلية بعد البناء وأعدنا فحص الشحنة الأصلية في المتصفح دون عمليات شحن جديدة.

## تشغيل النسخة المحلية

للمطورين فقط، أوقف نسخة Docker قبل تشغيل النسخة المحلية على [واجهة الشحن](http://127.0.0.1:3000) و[حالة جلسة Django](http://127.0.0.1:8000/api/session). الرابط الثاني يعرض JSON. عند إعادة التشغيل، استخدم نافذتي PowerShell منفصلتين. بيئة Python الموجودة مبنية بواسطة MSYS2، لذا مسارها هنا هو bin.

```powershell
Set-Location '.\backend'
& '.\venv\bin\python.exe' manage.py migrate
& '.\venv\bin\python.exe' manage.py seed_demo
& '.\venv\bin\python.exe' manage.py runserver 127.0.0.1:8000 --noreload
```

```powershell
Set-Location '.\frontend'
npm.cmd run build
npm.cmd run start -- --hostname 127.0.0.1
```

الاعتماديات والبناء موجودان بالفعل. عند نقل المشروع لنسخة نظيفة على جهاز Windows ببايثون عادي 3.14 وNode 24، أنشئ البيئة من داخل backend بالأمرين التاليين واستخدم مسار Scripts بدل bin في أوامر Django. في frontend استخدم `npm.cmd ci` قبل البناء في النسخة الجديدة فقط.

```powershell
py -3.14 -m venv venv
& '.\venv\Scripts\python.exe' -m pip install -r requirements.txt
```

|الدور|البريد|
|---|---|
|وكيل الشحن|forwarder@port.test|
|الخط الملاحي|carrier@port.test|
|الجمارك|customs@port.test|
|مدير العمليات|manager@port.test|

راجع قسم «حسابات العرض» في [دليل التشغيل](README.md) لمعرفة كلمة مرور نسختك المحلية. تستخدم الجلسات ملفات تعريف الارتباط. استخدم ملفات متصفح منفصلة للأدوار، أو سجّل الخروج قبل تبديل الدور. إعادة التجهيز لا تعيد تعيين كلمات مرور ولا تعدّل السجلات القائمة.

## عرض اللجنة

1. افتح تحليلات المدير لملاحظة المؤشرات قبل بدء الحجز. انقر أي مؤشر لتغيير الرسم.
2. أدخل عند الوكيل اسم المصدّر والمستورد، والخط، والنوع `22G1` والحاوية `CSQU3054383` ووزن `18500` كجم والميناءين `EGALY` و`NLRTM`. جرّب الرقم الأخير 4 لإظهار الخطأ ثم أعده إلى 3. احفظ مسودة، ولّد الرسالة وراجع الكود، ثم أرسل.
3. افتح رقم الشحنة عند الخط وانقر IFTMBF لمراجعة القيم المستلمة ثم عُد وأكّد. افتح رقم الشحنة عند الوكيل وأرسل التعليمات. يُصدر الخط البوليصة. يرسل الوكيل البوليصة. يظهر الغرض المختلف لكل رسالة IFTMIN في السجل.
4. يُقدّم الخط البيان. تراجع الجمارك بياناته وتسجل المراجعة ثم الإفراج. راقب تاريخ الشحنة وIFTSTA وتغيّر الرسم عند المدير تلقائياً.

## Source and acceptance checklist · 14 December 2026

D refers to the supplied DOCX sections. P refers to the supplied PDF pages. Implementation paths below use backend/supplychain and frontend/app. Test names refer to Journey in tests.py. The five workflow clarifications in the conversation govern missing or conflicting definitions. Evidence was collected on the local simulation.

|Source and scope|Responsible actor|Implementation|Observed acceptance|
|---|---|---|---|
|D1.1–1.4, P1–3,7–8,12 · four modules and port-to-port boundary|All|Next page, Django views/workflow/edi/reports, local SQLite|Browser journey used four real accounts. No external transport or financial integrations. P13 is blank.|
|D2.1 FR-01, P4,11 · access and role entry|All, manager administers roles|models.User, views.account/api, page, widgets.Account|test_entry, test_manager, test_scope_and_retry. Four separate browser contexts reached the expected views.|
|D2.1 FR-02, D2.4 UC1, P5–6,10–11 · booking|Forwarder or manager|workflow.booking/act, widgets.Inputs, page|TC-01, draft reload, generate, raw preview, send, status, current list. Carrier saw no draft.|
|D2.1 FR-03, D4.3, P2,4,6 · encode/decode|All within scope|edi.generate/parse, workflow.deliver, reports.detail|TC-01, test_invalid_payload, test_repeated_round_trips, test_seed_round_trip. Both IFTMIN purposes checked separately.|
|D2.1 FR-04, D2.4 UC2, P4–6,11 · confirmation and bill|Carrier confirms and issues. Manager may confirm. Forwarder or manager sends instructions and bill.|workflow.TRANSITIONS/advance, page.actions|TC-03, test_manager, browser booking through issued bill. Manager issuance refused.|
|D2.1 FR-04, D2.4 UC3, P4–6,11 · manifest, status, clearance|Carrier submits, customs or manager reviews and clears. Carrier or manager updates tracking.|workflow.advance, reports.serialize, page details|TC-04/05, test_scoped_customs_log, test_manager. Submitted snapshot, review, clearance, IFTSTA and timestamps persisted.|
|D2.1 FR-05, D2.4 UC4, D3.3, P6,11 · efficiency report|Manager all, forwarder own|reports.metrics, widgets.Chart|TC-04, test_session_and_empty_metrics, charts before/after, independent arithmetic below.|
|D2.2 NFR-01, P4 · ≤2 s|All|docs/qa/journey.cjs and audit.py|17 browser operations, 5 cross-session observations and 57 backend samples below.|
|D2.2 NFR-02, P4 · confidentiality|All|Django sessions, CSRF, password hashing, workflow.visible/ROLES, views|TC-05, test_scope_and_retry, test_scoped_customs_log. Other carrier, other owner and pre-manifest customs denied shipment and raw message.|
|D2.2 NFR-03, P4,10 · usability|All|labels.ts, globals.css, widgets, page|Arabic RTL and English LTR, focus via Tab, modal details, 1366×800 and 390×844. Browser checks only. No student usability study.|
|D2.2 NFR-04, P4 · integrity|Participants|edi, atomic workflow, version field|10 consecutive bookings, 43 seeded messages and final stored-field reconciliation. Stale resend denied.|
|D2.3 BR1, P5|Carrier|workflow.advance|test_tc03_04_05 rejects before IFTMBC and before instructions, then permits issue.|
|D2.3 BR2, P5,10|Booking author|edi.validate/digit, workflow.booking|test_tc02_invalid covers missing digits, wrong check digit, zero, negative and excess weight. Inclusive upper boundary exercised by TC-01.|
|D2.3 BR3, P5–6|Carrier|workflow.advance|test_tc03_04_05 identifies missing importer and bill, prevents submission.|
|D2.3 BR4, P5|Original sender|models.Message, workflow.correction, views.api|test_correction rejects PUT, PATCH and DELETE. Replacement references the original and preserves its raw content.|
|D3.1–3.2, P7–9, D4.1–4.2|All|models.py, migrations/0001_initial.py, management/commands/seed_demo.py|Django checks, migration consistency, migrate and repeated seed. Six created, zero added on repeat.|
|D3.3, P10–11 §3.4 · booking UI, confirmation and clearance, charts|All by matrix|page, widgets, labels|[Booking](docs/qa/preview.png), [decoded bill](docs/qa/decoded-IFTMIN.png), [manifest](docs/qa/manifest.png), [Arabic](docs/qa/arabic.png), [mobile](docs/qa/mobile-final.png).|
|P11 §3.5 · efficiency, message and status report columns|Manager all, owner own, assigned line log/tracking, customs manifest scope|reports.report/serialize, page tables, widgets.Chart|Lead, customs hours and accuracy. Shipment ID, message type, time, acceptance. Container, ports, inspection and final clearance time. Additional sender, recipient and purpose distinguish the two IFTMINs.|
|P11 §3.5 · five permission rows|Manager user management, booking/bill send with forwarder, confirm/track with carrier, review/clear with customs, reports scoped as agreed|views.account, workflow.ROLES/visible, reports, page|test_manager, test_scope_and_retry, test_scoped_customs_log, TC-05. Issuance and manifest submission reserved to assigned carrier.|
|D5.1–5.2 · TC-01 / TC-02|Forwarder and line|test_tc01_delivery / test_tc02_invalid|Successful parsed booking and no invalid saved booking or message.|
|D5.1–5.2 · TC-03 / TC-04 / TC-05|Carrier, customs, manager, forwarder|test_tc03_04_05, test_entry|Issue guard, 48 h and 7 h fixture, clearance and KPI history, 403 on customs screen and action.|

## Agreed definitions and implementation choices

- Positive gross mass up to 30,480 kg inclusive. Up to three decimal places in kg. Five-character port codes and four-character equipment codes accept typed values as well as examples. ISO 6346 check digit and freight category U, without a live owner registry. See [ISO Annex A](https://kis.vmtp.ru/WebPortalVCT/Insructions/ISO_6346_1995.pdf#page=14).
- Sent booking → confirmation → instructions → carrier issuance → bill sent back to carrier → internal advance manifest → review → clearance. The snapshot holds shipment fields, confirmation, bill and issue time. Loaded, departed and arrived are manual container status labels. Status messages carry tracking only. Submitted manifests retain their historical values. Later document corrections append messages and do not amend a submitted manifest.
- Lead time starts at booking send. Customs time starts at manifest submission. Both end at clearance and exclude incomplete durations. Accuracy counts uncorrected original exchanged EDI documents divided by original exchanged EDI documents, excluding replacements and IFTSTA. The internal manifest is a shipment snapshot. Empty metrics show a dash. The real-time display polls every 900 ms.
- The four logical entities map to an AbstractUser subclass, Shipment, Message and Event. Django also maintains framework auth, session and migration tables. Shipment adds owner/carrier routing, draft preview, revision, partners, equipment, references, snapshot and times. Message adds recipient, purpose and replacement link. Event adds actor, stage duration, lead hours and nullable accuracy. Acceptance is automatic after successful validation and routing to the account. Server time is UTC, rendered in the browser's local time.
- Academic D.99B profile with one message per interchange. UNOA:2 for the sample repertoire and UNOY:4 for Unicode. Segment counts run from UNH through UNT inclusive, correcting the sample count. References and escaped delimiters are checked by decoding and canonical reconstruction. The parser also reads the earlier sample-style envelopes retained during verification. Only this profile is supported. No international certification or live exchange. Directory references for [IFTMBF](https://service.unece.org/trade/untdid/d99b/trmd/iftmbf_c.htm), [IFTMBC](https://service.unece.org/trade/untdid/d99b/trmd/iftmbc_c.htm), [IFTMIN](https://service.unece.org/trade/untdid/d99b/trmd/iftmin_c.htm) and [IFTSTA](https://service.unece.org/trade/untdid/d99b/trmd/iftsta_c.htm).

## Evidence

Windows 11 build 26300, Python 3.14.5, Django 6.1.4, SQLite, Node 24.13.1, Next 16.5.1 production build, Chromium 156.0.8078.4 headless. No product packages added. The local Superpowers checkout was available as skill files under .codex/.tmp/plugins. No dedicated invocation tool was exposed. Used the local guidance inline.

- Additional browser checks covered [Arabic validation](docs/qa/validation.png) with expected HTTP 400, disabled send, English error text, sign-out, [manager user list](docs/qa/users.png), [accuracy chart](docs/qa/accuracy.png) and [narrow RTL dashboard](docs/qa/manager-mobile.png). Wide tables scroll within their panels.

- [Browser measurements](docs/qa/result.json) for SH-1D615F9F. Four independent sessions. 17 click-to-visible operations through two animation frames, maximum 413 ms. Five observations from action click until another session displayed the change, maximum 1,263 ms. Decode timings include rendering values pre-parsed by the state request. No console or network failures recorded during the final journey. A polling connection closed when Chromium exited. Reload preserved the shipment. SH-DD37DB74 remained visible after restarting both servers.
- [Backend audit](docs/qa/audit.txt) across 57 messages, maximum parse 3.49 ms and generation plus validation 0.33 ms. 456/456 core field comparisons matched the stored business data, including the historical pre-correction value. These are local observations under demo load.
- [Before](docs/qa/before.png) and [after](docs/qa/after.png) the final transaction, seven to eight cleared shipments. Independent event arithmetic gave 52.50149 h and 9.75006 h. Independent message count gave 31/32 or 96.875%, displayed as 96.88%. Six seeded shipments plus two browser demonstrations remain. Re-running the browser journey creates another shipment.
- 12 Django tests passed. Django check, makemigrations --check --dry-run, migrate, npm lint, TypeScript noEmit, production build and frontend git diff --check succeeded.  The original documents were left unchanged.

```powershell
Set-Location '.\backend'
& '.\venv\bin\python.exe' manage.py check
& '.\venv\bin\python.exe' manage.py makemigrations --check --dry-run
& '.\venv\bin\python.exe' manage.py test supplychain -v 2
Set-Location '..\frontend'
npm.cmd run lint
& '.\node_modules\.bin\tsc.cmd' --noEmit
npm.cmd run build
```
