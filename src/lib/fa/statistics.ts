/** Statistics screen (StatisticsView.tsx). */
export const faStatistics: Record<string, string> = {
  // Shared goal bar (daily / weekly / monthly)
  '{title} ({targetHours}h)': '{title} ({targetHours} ساعت)',
  '+{duration} ahead ({percent}%)': '+{duration} جلوتر ({percent}٪)',
  '{duration} remaining ({percent}%)': '{duration} باقی‌مانده ({percent}٪)',

  // Daily statistics
  'Daily Statistics': 'آمار روزانه',
  'Daily statistics': 'آمار روزانه',
  'Previous day': 'روز قبل',
  'Next day': 'روز بعد',
  'Select date for daily statistics': 'انتخاب تاریخ برای آمار روزانه',
  'Total Working Time': 'کل زمان کار',
  '{hours} hours': '{hours} ساعت',
  'Number of Sessions': 'تعداد شیفت‌ها',
  'Includes open entrance': 'شامل ورود باز',
  'Recorded shifts': 'شیفت‌های ثبت‌شده',
  'Daily Goal': 'هدف روزانه',
  'No sessions recorded for this day.': 'برای این روز شیفتی ثبت نشده است.',
  'No exit yet': 'هنوز خروج ثبت نشده',
  Open: 'باز',
  'Full: {duration}': 'کل: {duration}',

  // Weekly statistics
  'Weekly Statistics': 'آمار هفتگی',
  'Saturday to Friday': 'شنبه تا جمعه',
  'Previous week': 'هفته قبل',
  'Next week': 'هفته بعد',
  'This week': 'این هفته',
  'Total This Week': 'جمع این هفته',
  '{hours} hrs': '{hours} ساعت',
  'Days Worked': 'روزهای کاری',
  'Out of 7 days': 'از ۷ روز',
  'Total Sessions': 'مجموع شیفت‌ها',
  'Avg / Working Day': 'میانگین هر روز کاری',
  '{hours} hrs/day': '{hours} ساعت/روز',
  'Weekly Goal': 'هدف هفتگی',
  'vs. last week': 'نسبت به هفته گذشته',
  'No data last week': 'داده‌ای برای هفته گذشته نیست',
  '{duration} ({previous} last week)': '{duration} ({previous} هفته گذشته)',
  'Daily distribution this week (tap a bar to inspect the day)':
    'توزیع روزانهٔ این هفته (برای بررسی روز، روی یک میله بزنید)',
  '{hours}h': '{hours}ساعت',

  // Weekday labels under the 7-day chart
  Sun: 'یکشنبه',
  Mon: 'دوشنبه',
  Tue: 'سه‌شنبه',
  Wed: 'چهارشنبه',
  Thu: 'پنجشنبه',
  Fri: 'جمعه',
  Sat: 'شنبه',

  // Monthly statistics
  'Monthly Statistics': 'آمار ماهانه',
  'PDF Report': 'گزارش PDF',
  'Previous month': 'ماه قبل',
  'Next month': 'ماه بعد',
  'Monthly Target': 'هدف ماهانه',
  'Total Working Hours': 'کل ساعت کار',
  'Active calendar days': 'روزهای فعال تقویم',
  'Daily distribution across {month} (tap a bar to inspect day)':
    'توزیع روزانهٔ {month} (برای بررسی روز، روی یک میله بزنید)',
  '/hr': '/ساعت',

  // Income card
  Income: 'درآمد',
  'What they paid for {month}': 'آنچه برای {month} پرداخت شد',
  'Enter what you were paid at the end of {month}':
    'مبلغی را که در پایان {month} گرفتید وارد کنید',
  'Paid for this month': 'مبلغ پرداختی این ماه',
  Currency: 'واحد پول',
  'Amount paid for this month': 'مبلغ پرداختی این ماه',
  'Your real hourly rate': 'نرخ واقعی ساعتی شما',
  'worked in {month}': 'کارکرد در {month}',
  'Work some hours and enter your income to see it.':
    'چند ساعت کار کنید و درآمدتان را وارد کنید تا نمایش داده شود.',

  // Side jobs card
  'Side jobs': 'کارهای جانبی',
  'Work you do on your own — kept out of company pay':
    'کاری که برای خودتان می‌کنید — جدای از درآمد شرکت',
  'Date of side job': 'تاریخ کار جانبی',
  'Side job note': 'یادداشت کار جانبی',
  'Who it was for (optional)': 'برای چه کسی بود (اختیاری)',
  'Side job amount': 'مبلغ کار جانبی',
  'No side income recorded for {month}.':
    'درآمد جانبی برای {month} ثبت نشده است.',
  'Delete side income entry': 'حذف درآمد جانبی',
  'Side jobs total for {month}': 'مجموع کارهای جانبی در {month}',
};
