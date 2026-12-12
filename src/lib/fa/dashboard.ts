/** Dashboard / today screen (DashboardView.tsx, SessionRow.tsx). */
export const faDashboard: Record<string, string> = {
  // --- Unclosed entrance alert ---
  'Unclosed entrance from {date} ({time})': 'ورودِ بسته‌نشده از {date} ({time})',
  "Set the exit time for that day or discard it before logging today's shift.":
    'پیش از ثبت شیفت امروز، ساعت خروج آن روز را وارد کنید یا آن را حذف کنید.',
  'Set Exit Time': 'ثبت ساعت خروج',
  'Confirm Discard': 'تأیید حذف',
  Discard: 'حذف',

  // --- Entrance / exit logger ---
  'Entrance and Exit Logger': 'ثبت ورود و خروج',
  'On break': 'در حال استراحت',
  'Entrance saved': 'ورود ثبت شد',
  'No open shift': 'بدون شیفت باز',
  'Calendar system switcher': 'انتخاب نوع تقویم',
  Gregorian: 'میلادی',
  Jalali: 'شمسی',

  // --- Saved entrance panel ---
  'Break Started': 'شروع استراحت',
  'Saved Entrance Time': 'ساعت ورود ثبت‌شده',
  'Shift Status': 'وضعیت شیفت',
  Today: 'امروز',
  'Time is paused — the clock stopped at break time. Press BACK TO WORK when you return, or FINISH DAY to close out.':
    'زمان متوقف شد — ساعت روی زمان استراحت ایستاد. هنگام بازگشت «بازگشت به کار» را بزنید یا برای بستن روز «پایان روز» را بزنید.',
  'Entrance stored locally. Nothing runs in the background — press END WORK when you leave.':
    'ورود به‌صورت محلی ذخیره شد؛ هیچ چیزی در پس‌زمینه اجرا نمی‌شود — هنگام خروج «پایان کار» را بزنید.',
  'Ready to log arrival': 'آماده ثبت ورود',
  'Press START WORK to save your entrance time, then END WORK when you get out.':
    'برای ذخیره ساعت ورود «شروع کار» را بزنید و هنگام خروج «پایان کار» را.',
  'Optional note for next session': 'یادداشت اختیاری برای شیفت بعدی',
  'Optional note (e.g. Morning shift, remote)': 'یادداشت اختیاری (مثلاً شیفت صبح، دورکاری)',

  // --- Timer / action buttons ---
  'BACK TO WORK': 'بازگشت به کار',
  'Resume the clock': 'ازسرگیری ساعت',
  'FINISH DAY': 'پایان روز',
  'Stop for today': 'پایان کار امروز',
  'TAKE BREAK': 'استراحت',
  'Pause the clock': 'توقف ساعت',
  'START WORK': 'شروع کار',
  'Save entrance time': 'ذخیره ساعت ورود',
  'END WORK': 'پایان کار',
  'Save exit time': 'ذخیره ساعت خروج',
  'Add Missed Session': 'افزودن شیفت جامانده',

  // --- Today's metrics ---
  'Today Summary and Sessions': 'خلاصه امروز و شیفت‌ها',
  'Total Today': 'مجموع امروز',
  '{hours} hrs completed': '{hours} ساعت تکمیل‌شده',
  'Sessions Today': 'شیفت‌های امروز',
  '+ 1 entrance waiting': '+ 1 ورود در انتظار',
  'Completed shifts': 'شیفت‌های تکمیل‌شده',
  'First Entrance': 'نخستین ورود',
  '24-hour local time': 'ساعت محلی ۲۴ ساعته',

  // --- Daily goal ---
  'Daily Goal ({hours}h)': 'هدف روزانه ({hours} ساعت)',
  '+{duration} ahead ({percent}%)': '+{duration} جلوتر ({percent}%)',
  '{duration} remaining ({percent}%)': '{duration} باقی‌مانده ({percent}%)',

  // --- Today's shifts card ---
  "Today's Shifts": 'شیفت‌های امروز',
  'No entrance or exit recorded yet today': 'هنوز ورود یا خروجی برای امروز ثبت نشده است',
  '{count} completed': '{count} تکمیل‌شده',
  '1 open entrance': '1 ورود باز',
  Add: 'افزودن',
  'No shifts recorded for today yet.': 'هنوز شیفتی برای امروز ثبت نشده است.',
  'Tap START WORK to save your entrance time, or add a missed shift manually.':
    'برای ذخیره ساعت ورود «شروع کار» را بزنید یا شیفت جامانده را دستی اضافه کنید.',

  // --- SessionRow ---
  'No exit yet': 'بدون خروج',
  '(+1d)': '(+۱ روز)',
  'Entrance saved — waiting for exit': 'ورود ثبت شد — در انتظار خروج',
  'Completed shift': 'شیفت تکمیل‌شده',
  'Confirm delete session': 'تأیید حذف شیفت',
  'Cancel delete': 'انصراف از حذف',
  'Edit session': 'ویرایش شیفت',
  'Delete session': 'حذف شیفت',

  // --- OfflineIndicator ---
  'Offline Mode — Local storage active': 'حالت آفلاین — ذخیره‌سازی محلی فعال',
};
