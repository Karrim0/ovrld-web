import type { AppLanguage } from "./runtime";

const ARABIC_TEXT = /[\u0600-\u06ff]/u;

const ERROR_TRANSLATIONS: Array<[RegExp, string, string]> = [
  [/invalid login credentials/iu, "الإيميل أو الباسورد مش صح.", "Incorrect email or password."],
  [/email not confirmed/iu, "أكد إيميلك الأول وبعدها سجّل دخول.", "Please confirm your email before signing in."],
  [/user already registered|already been registered|already exists/iu, "الإيميل ده معمول بيه حساب قبل كده.", "An account with this email already exists."],
  [/password should be at least/iu, "الباسورد قصير. خليه 8 حروف على الأقل.", "Password is too short. Use at least 8 characters."],
  [/email rate limit|rate limit|too many requests/iu, "جربت مرات كتير بسرعة. استنى شوية وجرّب تاني.", "Too many attempts. Please wait a moment and try again."],
  [/failed to fetch|network request failed|networkerror|fetch failed/iu, "النت فصل أو السيرفر مش بيرد. اتأكد من الاتصال وجرّب تاني.", "Network connection failed. Check your connection and try again."],
  [/jwt expired|session.*expired|refresh token.*not found|invalid refresh token/iu, "جلسة الدخول انتهت. سجّل دخول من جديد.", "Your session has expired. Please sign in again."],
  [/foreign key constraint|violates foreign key/iu, "فيه بيانات مرتبطة بالحساب محتاجة تتظبط الأول.", "Related account data needs to be updated first."],
  [/duplicate key|unique constraint/iu, "البيانات دي موجودة قبل كده.", "This entry already exists."],
  [/row-level security|permission denied|not authorized|unauthorized/iu, "مش مسموح تعمل الخطوة دي بالحساب الحالي.", "You are not authorized to perform this action."],
  [/storage.*object|bucket/iu, "معرفناش نتعامل مع الملف المرفوع. جرّب ملف تاني.", "Could not process the uploaded file. Try another file."],
  [/quota|insufficient_quota|billing/iu, "الخدمة الذكية مش متاحة دلوقتي. استخدم الاستيراد المجاني بملف Excel أو CSV أو نص.", "AI import is currently unavailable. Use free Excel, CSV, or text import instead."],
];

const INTERNAL_AR_TO_EN: Readonly<Record<string, string>> = {
  "لازم تسجّل دخول الأول.": "Please sign in first.",
  "التمرينة مش موجودة على الجهاز.": "Workout not found on this device.",
  "التمرينة الشغالة مش موجودة على الجهاز.": "Active workout not found on this device.",
  "التمرينة مش متاحة على الجهاز.": "Workout is not available on this device.",
  "التمرين مش موجود.": "Exercise not found.",
  "التمرين مش موجود على الجهاز.": "Exercise not found on this device.",
  "التمرين مش موجود في الجلسة الحالية.": "Exercise not found in the current session.",
  "التمرين ده موجود في اليوم بالفعل.": "This exercise is already in this day.",
  "التمرين البديل موجود في اليوم بالفعل.": "The replacement exercise is already in this day.",
  "التمرين البديل موجود بالفعل في التمرينة.": "The replacement exercise is already in this workout.",
  "التمرين ده مكتمل بالفعل؛ أضف تمرين جديد بدل استبداله.": "This exercise is already completed; add a new exercise instead of replacing it.",
  "السِت دي مش موجودة على الجهاز.": "Set not found on this device.",
  "اكتب وزن صحيح.": "Enter a valid weight.",
  "اكتب عدد عدات صحيح.": "Enter a valid number of reps.",
  "سجّل عدة واحدة على الأقل قبل ما تخلّص السِت.": "Log at least one rep before completing the set.",
  "عدد السِتات لازم يبقى من 1 لـ20.": "Sets must be between 1 and 20.",
  "راجع نطاق العدات المستهدف.": "Check the target rep range.",
  "فيه سِتات مكتملة لازم تفضل محفوظة.": "Completed sets must be preserved.",
  "وصّل النت قبل ما تمسح تمرينة مكتملة.": "Connect to the internet before deleting a completed workout.",
  "ترتيب التمارين اتغيّر. حدّث الصفحة وجرّب تاني.": "Exercise order changed. Refresh and try again.",
  "معرفناش نجهّز التمرين البديل.": "Could not prepare the replacement exercise.",
  "مينفعش تسجّل أكل في تاريخ مستقبلي.": "You cannot log food for a future date.",
  "مينفعش تسجّل قياس جسم في تاريخ مستقبلي.": "You cannot log body measurements for a future date.",
  "راجع السن.": "Check the age value.",
  "راجع الطول.": "Check the height value.",
  "راجع الوزن الحالي.": "Check the current weight value.",
  "راجع عدد أيام التمرين.": "Check the weekly training days.",
  "اختار خطة جاهزة.": "Choose a ready plan.",
  "جهّز مساحة التدريب الأول.": "Prepare your training workspace first.",
  "المساحة الشخصية اتعملت بس بياناتها مرجعتش. جرّب تاني.": "Your workspace was created but could not be loaded. Please try again.",
  "في تغييرات مستنية إعادة المحاولة.": "Some changes are waiting to retry syncing.",
  "معرفناش نزامن بيانات التمرين.": "Could not sync workout data.",
  "اكتب إيميل صحيح.": "Enter a valid email address.",
  "اكتب الباسورد.": "Enter your password.",
  "الباسورد لازم يبقى 8 حروف على الأقل.": "Password must be at least 8 characters.",
  "الباسورد مينفعش يزيد عن 72 حرف.": "Password cannot exceed 72 characters.",
  "الباسوردين مش زي بعض.": "Passwords do not match.",
  "الاسم لازم يبقى حرفين على الأقل.": "Display name must be at least 2 characters.",
  "الاسم مينفعش يزيد عن 40 حرف.": "Display name cannot exceed 40 characters.",
  "كود الدعوة لازم يبقى 8 حروف.": "Invite code must be 8 characters.",
  "مينفعش تختار تاريخ في المستقبل.": "You cannot choose a future date.",
  "راجع سعرات الوجبة.": "Check the meal calories.",
  "اختار ملف صورة.": "Choose an image file.",
  "الصورة لازم تبقى أقل من 2 ميجا.": "Image must be smaller than 2 MB.",
  "أعلى عدد عدات لازم يبقى أكبر من أو يساوي أقل عدد.": "Maximum reps must be greater than or equal to minimum reps.",
  "الجدول لازم يحتوي على أيام الأسبوع السبعة مرة واحدة.": "The plan must include each of the 7 weekdays once.",
  "مينفعش الجدول يبقى فيه أكتر من يومين راحة ورا بعض.": "The plan cannot have more than 2 consecutive rest days.",
  "معرفناش نقرا الجدول.": "Could not parse the workout plan.",
  "معرفناش نأكد الطلب. ممكن يكون اللينك انتهت صلاحيته.": "Could not verify the request. The link may have expired.",
  "مفيش وجبات مسجلة في يوم إمبارح عشان تتكرر.": "No meals logged yesterday to repeat.",
  "راجع بروتين الوجبة.": "Check the meal protein value.",
  "سجّل سعرات أو بروتين على الأقل.": "Enter calories or protein at least.",
  "اكتب اسم للوجبة المحفوظة.": "Enter a name for the saved meal.",
  "مينفعش تسجّل وجبة في تاريخ مستقبلي.": "You cannot log a meal for a future date.",
  "راجع الوزن.": "Check the weight value.",
  "راجع القياسات.": "Check the body measurements.",
};

export function getLocalizedErrorMessage(
  error: unknown,
  language: AppLanguage,
  fallbackAr: string,
  fallbackEn?: string,
): string {
  const fallback = language === "ar" ? fallbackAr : (fallbackEn ?? fallbackAr);
  const message = error instanceof Error
    ? error.message.trim()
    : typeof error === "string"
      ? error.trim()
      : "";

  if (!message) return fallback;

  if (language === "en") {
    const mapped = INTERNAL_AR_TO_EN[message];
    if (mapped) return mapped;
    for (const [pattern, , en] of ERROR_TRANSLATIONS) {
      if (pattern.test(message)) return en;
    }
    if (!ARABIC_TEXT.test(message)) return message;
    return fallback;
  }

  if (ARABIC_TEXT.test(message)) return message;
  for (const [pattern, ar] of ERROR_TRANSLATIONS) {
    if (pattern.test(message)) return ar;
  }
  return fallback;
}

export function getArabicErrorMessage(error: unknown, fallback: string): string {
  return getLocalizedErrorMessage(error, "ar", fallback, fallback);
}
