/** Dialogs: session editor, backup/export, PWA install, offline banner. */
export const faModals: Record<string, string> = {
  Close: 'بستن',
  'Install App': 'نصب برنامه',
  'Install on iOS': 'نصب در iOS',
  'Install WorkLedger on iOS': 'نصب WorkLedger در iOS',
  'Tap the Share button in Safari.': 'در Safari روی دکمه اشتراک بزنید.',
  'Scroll down and tap Add to Home Screen.':
    'به پایین بروید و «Add to Home Screen» را بزنید.',
  'Launch WorkLedger offline anytime.':
    'WorkLedger را هر وقت بخواهید آفلاین باز کنید.',
  // ── SessionModal ────────────────────────────────────────────────
  'Add Work Session': 'افزودن جلسه کاری',
  'Set Forgotten Exit Time': 'ثبت ساعت خروج فراموش‌شده',
  'Edit Saved Entrance': 'ویرایش ساعت ورود ثبت‌شده',
  'Edit Work Session': 'ویرایش جلسه کاری',
  'Solar Hijri (Jalali) dates': 'تاریخ هجری شمسی (جلالی)',
  'Gregorian dates': 'تاریخ میلادی',
  '24-hour time': 'ساعت ۲۴‌ساعته',
  'Close modal': 'بستن پنجره',

  'Please enter a valid start date and 24-hour time.':
    'لطفاً تاریخ شروع و ساعت معتبر به‌صورت ۲۴ ساعته وارد کنید.',
  'Please enter a valid end date and 24-hour time.':
    'لطفاً تاریخ پایان و ساعت معتبر به‌صورت ۲۴ ساعته وارد کنید.',
  'Please provide a valid start date and time.': 'لطفاً تاریخ و ساعت شروع معتبر وارد کنید.',
  'Please provide an end date and time.': 'لطفاً تاریخ و ساعت پایان را وارد کنید.',
  'Please provide a valid end date and time.': 'لطفاً تاریخ و ساعت پایان معتبر وارد کنید.',
  'End time cannot be earlier than start time.':
    'ساعت پایان نمی‌تواند قبل از ساعت شروع باشد.',
  'End time must be after start time.': 'ساعت پایان باید بعد از ساعت شروع باشد.',
  'End time is required for manual sessions.': 'برای جلسه‌های دستی، ساعت پایان الزامی است.',

  'Start Date': 'تاریخ شروع',
  'Start Date (Jalali)': 'تاریخ شروع (جلالی)',
  'End Date': 'تاریخ پایان',
  'End Date (Jalali)': 'تاریخ پایان (جلالی)',
  'Entrance Time (24h)': 'ساعت ورود (۲۴ ساعته)',
  'Exit Time (24h)': 'ساعت خروج (۲۴ ساعته)',
  Start: 'شروع',
  End: 'پایان',
  'Note (optional)': 'یادداشت (اختیاری)',
  'e.g. Morning shift, evening shift': 'مثلاً شیفت صبح، شیفت عصر',
  'This entrance is waiting for your exit time. Press END WORK when you leave to complete it.':
    'این ساعت ورود در انتظار ساعت خروج شماست؛ هنگام خروج «پایان کار» را بزنید تا تکمیل شود.',

  Cancel: 'انصراف',
  'Add Session': 'افزودن جلسه',
  'Complete Shift': 'تکمیل شیفت',
  'Save Changes': 'ذخیره تغییرات',

  // ── BackupExportModal ───────────────────────────────────────────
  'Backup & Export': 'پشتیبان‌گیری و خروجی',
  'All records are stored locally on your device.':
    'همه سوابق به‌صورت محلی روی دستگاه شما ذخیره می‌شوند.',
  'Close backup modal': 'بستن پنجره پشتیبان‌گیری',

  'Saved {filename} to your Documents folder.': 'فایل {filename} در پوشهٔ اسناد شما ذخیره شد.',
  'Exported {count} {unit} to CSV ({note}).': '{count} جلسه به CSV خروجی گرفته شد ({note}).',
  'Downloaded JSON backup with {count} {unit}.': 'پشتیبان JSON با {count} جلسه دانلود شد.',
  session: 'جلسه',
  sessions: 'جلسه',
  'with Jalali + Gregorian dates': 'با تاریخ جلالی و میلادی',
  'Excel-ready': 'آمادهٔ اکسل',
  'Could not save the file: {message}': 'ذخیره فایل ممکن نشد: {message}',
  'unknown error': 'خطای ناشناخته',

  'Added {count} new': '{count} مورد جدید اضافه شد',
  'skipped {count} duplicates': '{count} مورد تکراری نادیده گرفته شد',
  'ignored {count} invalid': '{count} مورد نامعتبر نادیده گرفته شد',
  ', ': '، ',
  'Restore complete: {parts}.': 'بازیابی کامل شد: {parts}.',
  'Could not read backup file. Please select a valid WorkLedger JSON backup.':
    'خواندن فایل پشتیبان ممکن نشد. لطفاً یک پشتیبان JSON معتبر WorkLedger انتخاب کنید.',
  'Invalid backup file format. Expected a WorkLedger JSON backup.':
    'قالب فایل پشتیبان نامعتبر است؛ انتظار می‌رود یک پشتیبان JSON از WorkLedger باشد.',

  'Monthly Report (Print / PDF)': 'گزارش ماهانه (چاپ / PDF)',
  'Clean 1-page printable timesheet for your selected calendar':
    'برگهٔ ثبت ساعت تمیز و تک‌صفحه‌ای برای چاپ، مطابق تقویم انتخاب‌شدهٔ شما',
  'Export CSV (Excel)': 'خروجی CSV (اکسل)',
  'Download spreadsheet of all {count} work sessions':
    'دانلود فایل اکسل از همهٔ {count} جلسهٔ کاری',
  'Download JSON Backup': 'دانلود پشتیبان JSON',
  'Save full local database for safekeeping or phone transfer':
    'ذخیرهٔ پایگاه‌دادهٔ کامل برای نگهداری یا انتقال به گوشی دیگر',
  'Restore from JSON Backup': 'بازیابی از پشتیبان JSON',
  'Merges sessions safely and prevents duplicate records':
    'جلسه‌ها را به‌صورت امن ادغام می‌کند و از رکوردهای تکراری جلوگیری می‌کند',

  'Install on Android': 'نصب روی اندروید',
  'Open this app in Chrome on Android and tap Install App (or browser menu → Add to Home screen) to run completely offline. You can also build a native APK using the included GitHub Actions workflow.':
    'این برنامه را در Chrome روی اندروید باز کنید و روی «نصب برنامه» (یا منوی مرورگر → افزودن به صفحهٔ اصلی) بزنید تا کاملاً آفلاین اجرا شود. همچنین می‌توانید با فایل GitHub Actions موجود، یک APK بسازید.',
};
