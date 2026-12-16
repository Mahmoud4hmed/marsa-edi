const labels: Record<string, string> = {
  brand: "Marsa|مرسى",
  platform: "International shipping|الشحن الدولي",
  title: "Sign in|تسجيل الدخول",
  welcome: "Sign in to your shipping workspace.|ادخل إلى حسابك لمتابعة عمليات الشحن.",
  language: "العربية|English",
  email: "Email address|البريد الإلكتروني",
  password: "Password|كلمة المرور",
  logout: "Sign out|تسجيل الخروج",
  login: "Sign in again|سجّل الدخول مرة أخرى",
  credentials: "Check your email and password.|راجع البريد الإلكتروني وكلمة المرور.",
  forwarder: "Freight forwarder|وكيل الشحن",
  carrier: "Shipping line|الخط الملاحي",
  customs: "Customs|الجمارك",
  manager: "Operations manager|مدير العمليات",
  menu: "Menu|القائمة",
  home: "Home|الرئيسية",
  booking: "Shipping requests|طلبات الشحن",
  log: "EDI messages|رسائل EDI",
  analytics: "Analytics|التحليلات",
  users: "Users & permissions|المستخدمون والصلاحيات",
  tracking: "Shipment tracking|تتبع الشحنات",
  customsPage: "Customs clearance|التخليص الجمركي",
  carrierPage: "Booking review|مراجعة الحجوزات",
  new: "New shipment|شحنة جديدة",
  details: "Shipment details|بيانات الشحنة",
  current: "Current shipments|الشحنات الحالية",
  ref: "Shipment ID|رقم الشحنة",
  exporter: "Exporter|المصدّر",
  importer: "Importer|المستورد",
  container: "Container number|رقم الحاوية",
  equipment: "Container type|نوع الحاوية",
  weight: "Gross weight (kg)|الوزن الإجمالي (كجم)",
  loading: "Loading port|ميناء الشحن",
  discharge: "Discharge port|ميناء الوصول",
  select: "Select|اختر",
  limit:
    "Enter more than 0 and up to 30,480 kg, with up to 3 decimal places.|أدخل وزناً أكبر من صفر حتى ٣٠٬٤٨٠ كجم بثلاث منازل عشرية كحد أقصى.",
  iso: "Use 3 letters, U, 6 digits and the valid ISO 6346 check digit.|أدخل ٣ حروف ثم U و٦ أرقام ورقم تحقق ISO 6346 صحيح.",
  portCode: "Enter a 5-character port code, e.g. EGALY.|أدخل كود ميناء من ٥ خانات مثل EGALY.",
  typeCode: "Enter a 4-character type, e.g. 22G1.|أدخل نوعاً من ٤ خانات مثل 22G1.",
  nameError: "Use 1–70 printable characters.|استخدم من ١ إلى ٧٠ حرفاً قابلاً للعرض.",
  required: "Required|حقل مطلوب",
  draft: "Draft|مسودة",
  saveDraft: "Save draft|حفظ مسودة",
  generate: "Save & generate EDI|حفظ وتوليد رسالة EDI",
  send: "Send to carrier|إرسال للخط الملاحي",
  preview: "EDI preview|معاينة رسالة EDI",
  previewEmpty:
    "Save and generate to preview the booking here.|احفظ وولّد الرسالة لمعاينة طلب الحجز هنا.",
  raw: "View raw EDI|عرض الكود الخام",
  status: "Status|الحالة",
  ready: "Ready to send|جاهز للإرسال",
  sent: "Booking sent|تم إرسال الحجز",
  confirm: "Confirm booking|تأكيد الحجز",
  confirmed: "Booking confirmed|تم تأكيد الحجز",
  instructions: "Shipping instructions|تعليمات الشحن",
  sendInstructions: "Send instructions|إرسال التعليمات",
  issue: "Issue bill of lading|إصدار بوليصة الشحن",
  issued: "Bill issued|صدرت البوليصة",
  bill: "Bill of lading|بوليصة الشحن",
  sendBill: "Send bill of lading|إرسال البوليصة",
  billSent: "Bill sent|أُرسلت البوليصة",
  submit: "Submit manifest|تقديم البيان المسبق",
  submitted: "Manifest submitted|تم تقديم البيان",
  manifest: "Advance manifest|البيان الجمركي المسبق",
  review: "Record review|تسجيل المراجعة",
  reviewed: "Reviewed|تمت المراجعة",
  clear: "Record clearance|تسجيل الإفراج",
  cleared: "Cleared|تم الإفراج",
  confirmation: "Confirmation ID|مرجع التأكيد",
  issued_at: "Issued at|وقت الإصدار",
  submitted_at: "Submitted at|وقت التقديم",
  cleared_at: "Final clearance|وقت الإفراج النهائي",
  inspection: "Inspection|حالة الفحص",
  pending: "Pending review|بانتظار المراجعة",
  loaded: "Loaded|تم التحميل",
  departed: "Departed|غادرت الميناء",
  arrived: "Arrived|وصلت الميناء",
  track: "Update tracking|تحديث التتبع",
  trackingClosed: "Tracking ends at customs clearance.|لا يمكن تحديث التتبع بعد الإفراج الجمركي.",
  trackingDuplicate: "The container is already at this stage.|الحاوية في هذه المرحلة بالفعل.",
  trackingBackward: "Choose a later tracking stage.|اختر مرحلة تتبع لاحقة للحاوية.",
  history: "Shipment history|سجل الشحنة",
  stage: "Stage|المرحلة",
  time: "Time|التوقيت",
  actor: "User|المستخدم",
  containerStatus: "Container status|حالة الحاوية",
  messages: "EDI message log|سجل رسائل EDI",
  kind: "Message type|نوع الرسالة",
  accepted: "Accepted|معتمدة",
  sender: "Sender|المرسل",
  recipient: "Recipient|المستلم",
  purpose: "Document|المستند",
  sent_at: "Sent at|وقت الإرسال",
  decoded: "Decoded message|بيانات الرسالة المستلمة",
  control: "Message reference|مرجع الرسالة",
  previous: "Replaces|تصحيح للرسالة",
  correct: "Send correction|إرسال تصحيح",
  corrected: "Correction sent|تم إرسال تصحيح",
  noChange: "Change a field before sending.|عدّل البيانات قبل الإرسال.",
  correctNote:
    "Sends a separate replacement and retains the original.|سيُرسل التصحيح في رسالة مستقلة مع الاحتفاظ بالأصل.",
  kpi: "Supply chain efficiency|كفاءة سلاسل الإمداد",
  lead: "Average lead time|متوسط دورة الشحن",
  clearTime: "Customs clearance time|زمن التخليص الجمركي",
  accuracy: "Document accuracy|دقة المستندات",
  hours: "hours|ساعة",
  shipments: "Shipments|الشحنات",
  completed: "Completed shipments|الشحنات المكتملة",
  docs: "Accurate originals|المستندات الأصلية السليمة",
  allDocs: "Original documents excluding tracking|المستندات الأصلية باستثناء التتبع",
  leadNote: "Booking sent to clearance|من إرسال الحجز حتى الإفراج",
  clearNote: "Manifest to clearance|من تقديم البيان حتى الإفراج",
  duration: "Time by shipment|الزمن لكل شحنة",
  perDoc: "Accuracy by shipment|الدقة لكل شحنة",
  role: "Role|الصلاحية",
  name: "Full name|الاسم الكامل",
  active: "Active|نشط",
  inactive: "Inactive|غير نشط",
  last_login: "Last sign-in|آخر دخول",
  create: "Create user|إضافة مستخدم",
  save: "Save|حفظ",
  saved: "Saved successfully|تم الحفظ بنجاح",
  done: "Action completed|تمت العملية بنجاح",
  cancel: "Cancel|إلغاء",
  close: "Close|إغلاق",
  empty: "No records yet|لا توجد سجلات حتى الآن",
  loadingState: "Loading…|جارٍ التحميل…",
  error: "Could not connect. Try again.|تعذر الاتصال، حاول مرة أخرى.",
  invalid: "Check the highlighted fields.|راجع البيانات المطلوبة.",
  forbidden: "You do not have permission.|ليس لديك صلاحية.",
  stale:
    "This shipment has changed. Reopen it before continuing.|تغيرت الشحنة. افتحها مجدداً قبل المتابعة.",
  weak: "Use 8+ characters, including letters, avoiding common passwords and your name.|استخدم ٨ أحرف على الأقل وتجنب الأرقام وحدها والاسم والكلمات الشائعة.",
  duplicate: "Email is already in use.|البريد مسجل بالفعل.",
  emailError: "Enter a valid email.|أدخل بريداً صحيحاً.",
  waitConfirm: "Wait for booking confirmation first.|انتظر تأكيد الحجز أولاً.",
  edi: "Invalid EDI message.|صيغة الرسالة غير صحيحة.",
  immutable: "This message is read-only.|هذه الرسالة للقراءة فقط.",
  missing: "Record unavailable.|السجل غير متاح.",
  back: "Back|رجوع",
  show: "Show password|إظهار كلمة المرور",
  hide: "Hide password|إخفاء كلمة المرور",
  choose: "Select a shipment to review its details.|اختر شحنة لعرض تفاصيلها.",
  unit: "kg|كجم",
  newUser: "New user|مستخدم جديد",
  update: "Edit user|تعديل المستخدم",
  warning: "Issued after confirmation and instructions.|الإصدار متاح بعد التأكيد ووصول التعليمات.",
  draftInfo: "Unsaved changes|تغييرات غير محفوظة",
};
export type Translate = (key: string) => string;
export function translate(ar: boolean): Translate {
  return (key) => labels[key]?.split("|")[ar ? 1 : 0] ?? key;
}
export type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  active: boolean;
  last_login: string;
};
export type Values = Record<string, string>;
export type Message = {
  id: number;
  kind: string;
  sender: string;
  sender_id: number;
  recipient: string;
  raw: string;
  status: string;
  replaces: number | null;
  decoded: Values;
  sent_at: string;
};
export type Shipment = {
  ref: string;
  id: number;
  owner: number;
  carrier: number;
  version: number;
  status: string;
  tracking: string;
  container_status: string;
  preview: string;
  manifest: Values | null;
  submitted_at: string;
  cleared_at: string;
  messages: Message[];
  events: { stage: string; actor: string; timestamp: string }[];
} & Record<
  | "exporter"
  | "importer"
  | "container"
  | "equipment"
  | "loading"
  | "discharge"
  | "weight"
  | "bill"
  | "confirmation"
  | "issued_at",
  string
>;
export type Metrics = {
  lead: number | null;
  customs: number | null;
  accuracy: number | null;
  documents: number;
  accurate: number;
  points: { ref: string; lead: number; customs: number; accuracy: number | null }[];
};
export type State = {
  user: User;
  shipments: Shipment[];
  carriers: { id: number; name: string }[];
  kpi: Metrics;
};
export const fields = [
  "exporter",
  "importer",
  "equipment",
  "container",
  "weight",
  "loading",
  "discharge",
] as const;
