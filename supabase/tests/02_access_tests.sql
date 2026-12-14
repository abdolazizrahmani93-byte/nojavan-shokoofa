\set ON_ERROR_STOP 0
\set QUIET 1
-- u01 شاخه | u02 مدیرA | u03 مدیرB | u04 مربیA1 (کلاس cA1: sA1,sA3) | u05 مربیA2 (cA2: sA2)
-- u06 دانش‌آموز sA1 | u07 دانش‌آموز sA2 | u08 دانش‌آموز sB1 | u09 ولی sA1 | u10 ولی sA2 | u11 ولی sB1
-- u12 مربی غیرفعال | u13 مدیر کل | u14 معاونت
set role authenticated;

-- ===== دسترسی مستقیم به جدول‌ها بسته است =====
select as_user(13);
do $$ begin perform count(*) from app_records; perform t('جدول app_records مستقیماً قابل خواندن نیست', 0, 1);
exception when insufficient_privilege then perform t('جدول app_records مستقیماً قابل خواندن نیست', 1, 1); end $$;
do $$ begin perform count(*) from app_users; perform t('جدول app_users مستقیماً قابل خواندن نیست', 0, 1);
exception when insufficient_privilege then perform t('جدول app_users مستقیماً قابل خواندن نیست', 1, 1); end $$;
do $$ begin insert into app_notifications(batch_id, recipient_id, title, body) values (gen_random_uuid(), 'u09', 'x', 'y'); perform t('درج مستقیم اعلان ممکن نیست', 0, 1);
exception when insufficient_privilege then perform t('درج مستقیم اعلان ممکن نیست', 1, 1); end $$;

-- ===== دانش‌آموز A1 =====
select as_user(6);
select t('دانش‌آموز: فقط پرونده خودش', pc('students'), 1);
select t('دانش‌آموز: فقط کلاس خودش', pc('classes'), 1);
select t('دانش‌آموز: در کلاس فقط نام خودش در فهرست اعضا', jsonb_array_length(prec('classes','cA1')->'data'->'enrolledStudentIds'), 1);
select t('دانش‌آموز: کارنامه تأییدنشده دیده نمی‌شود', pc('reportCards'), 1);
select t('دانش‌آموز: نمره آزمون هم‌کلاسی دیده نمی‌شود', jsonb_array_length(prec('exams','exA1')->'data'->'results'), 1);
select tb('دانش‌آموز: کلید پاسخ آزمون دیده نمی‌شود', not (prec('exams','exA1')->'data'->'questions'->0 ? 'correctAnswer'));
select t('دانش‌آموز: پاسخ تکلیف هم‌کلاسی دیده نمی‌شود', jsonb_array_length(prec('assignments','asA1')->'data'->'submissions'), 0);
select t('دانش‌آموز: شهریه و رضایت‌نامه (فقط برای ولی)', pc('studentFees') + pc('consents'), 0);
select t('دانش‌آموز: مالی، بازدید، جلسات کادر', pc('finances') + pc('inspections') + pc('staffMeetings') + pc('coachAttendance'), 0);
select t('دانش‌آموز: رفتار هم‌کلاسی دیده نمی‌شود', pc('behaviorRecords'), 1);
select t('دانش‌آموز: فقط مربی کلاس خودش', pc('coaches'), 1);
select tb('دانش‌آموز: کد ملی مربی دیده نمی‌شود', not (prec('coaches','coA1')->'data' ? 'nationalId'));
select t('دانش‌آموز: اردوی واحد ب دیده نمی‌شود', pc('events'), 1);
select t('دانش‌آموز: در اردو فقط نام خودش', jsonb_array_length(prec('events','evA')->'data'->'registeredStudentIds'), 1);
select t('دانش‌آموز: کتابخانه (خانواده + عمومی، نه کادر)', pc('library'), 2);
select tb('دانش‌آموز: ویرایش پرونده خودش رد شود', not upd('students','sA1','{"fullName":"x"}'));
select tb('دانش‌آموز: ساخت حضور و غیاب رد شود', not svok('attendance','x1','{"sessionId":"ses1","classId":"cA1","studentId":"sA1","status":"present"}', null));
select tb('دانش‌آموز: ارسال پاسخ تکلیف مجاز', (app_submit_assignment('asA1','پاسخ من')->>'ok')::boolean);
select t('دانش‌آموز: پس از ارسال فقط پاسخ خودش را می‌بیند', jsonb_array_length(prec('assignments','asA1')->'data'->'submissions'), 1);
do $$ begin perform app_send_notification('t','b',array['student']); perform t('دانش‌آموز: ارسال اعلان رد شود', 0, 1);
exception when others then perform t('دانش‌آموز: ارسال اعلان رد شود', 1, 1); end $$;
do $$ begin perform app_send_message('u02','s','b'); perform t('دانش‌آموز: ارسال پیام مستقیم رد شود', 0, 1);
exception when others then perform t('دانش‌آموز: ارسال پیام مستقیم رد شود', 1, 1); end $$;
select t('دانش‌آموز: فهرست کاربران (خودش، ولی، مربی کلاس، مدیر واحد)', jsonb_array_length(app_list_users()), 4);
select tb('دانش‌آموز: کد ملی مربی در فهرست کاربران خالی است',
  (select u->>'nationalId' = '' from jsonb_array_elements(app_list_users()) u where u->>'id' = 'u04'));

-- ===== ولی A1 =====
select as_user(9);
select t('ولی: فقط فرزند خودش', pc('students'), 1);
select t('ولی: فقط کارنامه تأییدشده فرزند', pc('reportCards'), 1);
select t('ولی: فقط شهریه فرزند خودش', pc('studentFees'), 1);
select t('ولی: فقط رضایت‌نامه فرزند خودش', pc('consents'), 1);
select tb('ولی: پاسخ به رضایت‌نامه فرزند خودش', (app_respond_consent('consA1','approved')->>'ok')::boolean);
do $$ begin perform app_respond_consent('consA2','approved'); perform t('ولی: پاسخ به رضایت‌نامه فرزند دیگر رد شود', 0, 1);
exception when others then perform t('ولی: پاسخ به رضایت‌نامه فرزند دیگر رد شود', 1, 1); end $$;
do $$ begin perform app_add_fee_payment('feeA1','{"amount":50}'); perform t('ولی: پرداخت بدون فیش رد شود', 0, 1);
exception when others then perform t('ولی: پرداخت بدون فیش رد شود', 1, 1); end $$;
do $$ declare f text; begin
  f := app_register_file('receipt', null, 'sA1');
  perform app_add_fee_payment('feeA1', jsonb_build_object('amount', 50, 'receiptFileId', f, 'status', 'confirmed'));
  perform tb('ولی: پرداخت با فیش ثبت می‌شود و وضعیتش «در انتظار» است',
    (select prec('studentFees','feeA1')->'data'->'payments'->0->>'status') = 'pending');
  perform tb('ولی: فیش خودش را می‌تواند بخواند', app_can_read_file(f));
  perform set_config('test.receipt', f, false);
exception when others then perform t('ولی: پرداخت با فیش ثبت می‌شود: ' || sqlerrm, 0, 1); end $$;
do $$ begin perform app_register_file('receipt', null, 'sA2'); perform t('ولی: ثبت فیش برای فرزند دیگران رد شود', 0, 1);
exception when others then perform t('ولی: ثبت فیش برای فرزند دیگران رد شود', 1, 1); end $$;
do $$ begin perform app_add_fee_payment('feeA2','{"amount":10}'); perform t('ولی: پرداخت برای فرزند دیگری رد شود', 0, 1);
exception when others then perform t('ولی: پرداخت برای فرزند دیگری رد شود', 1, 1); end $$;
select tb('ولی: ویرایش اطلاعات سلامت فرزند خودش', (app_update_student_health('sA1','{"allergies":"گردو"}')->>'ok')::boolean);
do $$ begin perform app_update_student_health('sA2','{"allergies":"x"}'); perform t('ولی: ویرایش سلامت فرزند دیگری رد شود', 0, 1);
exception when others then perform t('ولی: ویرایش سلامت فرزند دیگری رد شود', 1, 1); end $$;
select tb('ولی: پیام به مربی کلاس فرزند مجاز', (app_send_message('u04','سلام','متن')->>'ok')::boolean);
do $$ begin perform app_send_message('u05','s','b'); perform t('ولی: پیام به مربی کلاس دیگر رد شود', 0, 1);
exception when others then perform t('ولی: پیام به مربی کلاس دیگر رد شود', 1, 1); end $$;
select t('ولی: پیام ارسالی خودش را می‌بیند', pc('messages'), 1);
select t('ولی A1: اعلان‌های دریافتی (رضایت‌نامه)', jsonb_array_length(app_pull()->'inbox'), 1);

-- ===== مربی A1 =====
select as_user(4);
select t('مربی: فقط دانش‌آموزان کلاس خودش (sA1, sA3)', pc('students'), 2);
select t('مربی: فقط کلاس خودش', pc('classes'), 1);
select t('مربی: اولیای دانش‌آموزان کلاس خودش', pc('parents'), 2);
select t('مربی: کارنامه‌های دانش‌آموزان کلاس خودش', pc('reportCards'), 3);
select t('مربی: شهریه، رضایت‌نامه، مالی، بازدید، حضور مربیان را نمی‌بیند', pc('studentFees') + pc('consents') + pc('finances') + pc('inspections') + pc('coachAttendance'), 0);
select t('مربی: جلسه شاخه که در آن حضور دارد', pc('staffMeetings'), 1);
select tb('مربی: پیام دریافتی از ولی', pc('messages') = 1);
select tb('مربی: ثبت حضور در کلاس خودش', svok('attendance','at1','{"sessionId":"ses1","classId":"cA1","studentId":"sA1","status":"present"}', null));
select tb('مربی: ثبت حضور برای دانش‌آموز غیرعضو کلاس رد شود', not svok('attendance','at2','{"sessionId":"ses1","classId":"cA1","studentId":"sA2","status":"present"}', null));
select tb('مربی: ثبت حضور در کلاس مربی دیگر رد شود', not svok('attendance','at3','{"sessionId":"sesA2","classId":"cA2","studentId":"sA2","status":"present"}', null));
select tb('مربی: جلسه کلاس دیگر با شناسه کلاس خودش رد شود', not svok('attendance','at4','{"sessionId":"sesA2","classId":"cA1","studentId":"sA1","status":"present"}', null));
select tb('مربی: به‌روزرسانی شمارنده غیبت دانش‌آموز کلاسش', upd('students','sA1','{"totalAbsences":1}'));
select tb('مربی: تغییر نام دانش‌آموز رد شود', not upd('students','sA1','{"fullName":"x"}'));
select tb('مربی: ساخت کارنامه تأییدنشده', svok('reportCards','rcNew','{"studentId":"sA3","unitManagerApproval":false}', null));
select tb('مربی: تأیید کارنامه رد شود', not upd('reportCards','rcA3','{"unitManagerApproval":true}'));
select tb('مربی: تغییر کارنامه تأییدشده رد شود', not upd('reportCards','rcA1','{"averageScore":20}'));
select tb('مربی: ساخت کلاس رد شود', not svok('classes','cNew','{"unitId":"A","coachIds":[]}', null));
select tb('مربی: نمره‌دهی تکلیف کلاس خودش', upd('assignments','asA1','{"title":"تکلیف ۱"}'));
select tb('مربی: تعارض نسخه تشخیص داده شود', (sv('assignments','asA1','{"title":"x","classId":"cA1"}', 1)->>'conflict')::boolean);
select t('مربی: اعلان به دانش‌آموزان و اولیای کلاس خودش (sA1 + ولی A1؛ sA3 حساب ندارد)',
  (app_send_notification('جلسه','متن',array['student','parent'])->>'recipients')::bigint, 2);
do $$ begin perform app_send_notification('t','b',array['parent'],null,array['cA2']); perform t('مربی: اعلان برای کلاس مربی دیگر رد شود', 0, 1);
exception when others then perform t('مربی: اعلان برای کلاس مربی دیگر رد شود', 1, 1); end $$;
do $$ begin perform app_send_notification('t','b',array['coach']); perform t('مربی: اعلان به مربیان رد شود', 0, 1);
exception when others then perform t('مربی: اعلان به مربیان رد شود', 1, 1); end $$;
select t('مربی: کتابخانه (کادر + عمومی)', pc('library'), 2);

-- ===== مدیر واحد A =====
select as_user(2);
select t('مدیر واحد: همه دانش‌آموزان واحد خودش', pc('students'), 3);
select t('مدیر واحد: هیچ دانش‌آموزی از واحد ب', (select count(*) from jsonb_array_elements(app_pull()->'records') r where r->>'collection' = 'students' and r->'data'->>'unitId' = 'B'), 0);
select t('مدیر واحد: مالی فقط واحد خودش', pc('finances'), 1);
select t('مدیر واحد: جلسه واحد ب دیده نمی‌شود (فقط جلسه شاخه)', pc('staffMeetings'), 1);
select t('مدیر واحد: حضور مربیان واحد خودش', pc('coachAttendance'), 1);
select tb('مدیر واحد: ثبت حضور و غیاب رد شود (فقط مشاهده)', not svok('attendance','at5','{"sessionId":"ses2","classId":"cA1","studentId":"sA1","status":"present"}', null));
select tb('مدیر واحد: ساخت کلاس در واحد خودش', svok('classes','cA9','{"title":"جدید","unitId":"A","coachIds":[],"enrolledStudentIds":[]}', null));
select tb('مدیر واحد: ساخت کلاس در واحد دیگر رد شود', not svok('classes','cB9','{"unitId":"B","coachIds":[]}', null));
select tb('مدیر واحد: انتقال دانش‌آموز همراه با تغییر نام رد شود', not upd('students','sA2','{"unitId":"B","enrolledClassIds":[],"fullName":"x"}'));
select tb('مدیر واحد: انتقال بدون خارج کردن از کلاس‌ها رد شود', not upd('students','sA2','{"unitId":"B"}'));
select tb('مدیر واحد: تأیید کارنامه', upd('reportCards','rcA3','{"unitManagerApproval":true}'));
select tb('مدیر واحد: تنظیم شهریه ثبت‌نام واحد خودش', upd('orgNodes','A','{"registrationFee":{"enabled":true,"amount":10}}'));
select tb('مدیر واحد: تغییر نام واحد رد شود', not upd('orgNodes','A','{"title":"x"}'));
select tb('مدیر واحد: پیگیری اقدام اصلاحی بازدید', upd('inspections','insA','{"correctiveActions":[{"id":"ca1","status":"resolved"}]}'));
select tb('مدیر واحد: تغییر نمره بازدید رد شود', not upd('inspections','insA','{"title":"x"}'));
select tb('مدیر واحد: ساخت اردو برای واحد خودش', svok('events','evA2','{"title":"اردو ۲","unitIds":["A"],"registeredStudentIds":[]}', null));
select tb('مدیر واحد: اردو مشترک با واحد دیگر رد شود', not svok('events','evAB','{"title":"x","unitIds":["A","B"]}', null));
select tb('مدیر واحد: ساخت رضایت‌نامه برای دانش‌آموز واحد', svok('consents','consA9','{"studentId":"sA2","studentName":"سارا","eventTitle":"اردو ۲","status":"pending"}', null));
select tb('مدیر واحد: رضایت‌نامه برای دانش‌آموز واحد دیگر رد شود', not svok('consents','consB9','{"studentId":"sB1","eventTitle":"x"}', null));
select t('مدیر واحد: اعلان به اولیای واحد خودش (۲ ولی دارای حساب، نه واحد ب)', (app_send_notification('اطلاعیه','متن',array['parent'])->>'recipients')::bigint, 2);
select t('مدیر واحد: اعلان به مربیان+دانش‌آموزان+اولیا (۲+۲+۲)', (app_send_notification('همه','متن',array['coach','student','parent'])->>'recipients')::bigint, 6);
select t('مدیر واحد: اعلان فقط برای کلاس cA2 (دانش‌آموز و ولی سارا)', (app_send_notification('کلاس','متن',array['student','parent'],null,array['cA2'])->>'recipients')::bigint, 2);
do $$ begin perform app_send_notification('t','b',array['unit_manager']); perform t('مدیر واحد: اعلان به مدیران رد شود', 0, 1);
exception when others then perform t('مدیر واحد: اعلان به مدیران رد شود', 1, 1); end $$;
do $$ begin perform app_send_notification('t','b',array['parent'],'B'); perform t('مدیر واحد: اعلان به واحد دیگر رد شود', 0, 1);
exception when others then perform t('مدیر واحد: اعلان به واحد دیگر رد شود', 1, 1); end $$;
select t('مدیر واحد: یادآوری رضایت‌نامه فقط برای ولی همان دانش‌آموز', (app_notify_consent_parent('consA1')->>'recipients')::bigint, 1);
select t('مدیر واحد: خلاصه اعلان‌های ارسالی خودش (۳ اعلان + یادآوری + رضایت‌نامه خودکار)', jsonb_array_length(app_pull()->'sent'), 5);
select tb('مدیر واحد: فیش ولی در شهریه واحد خودش قابل خواندن است',
  app_can_read_file((select prec('studentFees','feeA1')->'data'->'payments'->0->>'receiptFileId')));
select tb('مدیر واحد: پیام به شاخه مجاز', (app_send_message('u01','گزارش','متن')->>'ok')::boolean);
do $$ begin perform app_register_file('library', 'B'); perform t('مدیر واحد: بارگذاری فایل کتابخانه برای واحد دیگر رد شود', 0, 1);
exception when others then perform t('مدیر واحد: بارگذاری فایل کتابخانه برای واحد دیگر رد شود', 1, 1); end $$;

select tb('مدیر واحد: انتقال دانش‌آموز به واحد دیگر (بدون کلاس)', upd('students','sA3','{"unitId":"B","unitName":"واحد ب","enrolledClassIds":[]}'));
select t('مدیر واحد: دانش‌آموز منتقل‌شده دیگر در واحد A دیده نمی‌شود', (select count(*) from jsonb_array_elements(app_pull()->'records') r where r->>'collection' = 'students' and r->>'id' = 'sA3'), 0);
select tb('مدیر واحد: دیگر نمی‌تواند پرونده منتقل‌شده را تغییر دهد', not svok('students','sA3','{"unitId":"A","fullName":"رضا","enrolledClassIds":[]}', 99));

-- ===== مدیر واحد B =====
select as_user(3);
select tb('مدیر واحد B: فیش ولی واحد A قابل خواندن نیست', not app_can_read_file(current_setting('test.receipt')));
select as_user(10);
select tb('ولی A2: فیش ولی A1 قابل خواندن نیست', not app_can_read_file(current_setting('test.receipt')));
select as_user(3);
select tb('مدیر واحد B: دانش‌آموز منتقل‌شده را می‌بیند', (select count(*) from jsonb_array_elements(app_pull()->'records') r where r->>'collection' = 'students' and r->>'id' = 'sA3') = 1);
select tb('مدیر واحد B: پرونده ولی دانش‌آموز منتقل‌شده هم به واحد ب آمد', (select count(*) from jsonb_array_elements(app_pull()->'records') r where r->>'collection' = 'parents' and r->>'id' = 'pA3') = 1);
select t('مدیر واحد B: هیچ کلاسی از واحد A', (select count(*) from jsonb_array_elements(app_pull()->'records') r where r->>'collection' = 'classes' and r->'data'->>'unitId' = 'A'), 0);

-- ===== شاخه =====
select as_user(1);
select t('شاخه: همه دانش‌آموزان شبکه', pc('students'), 4);
select t('شاخه: شهریه دانش‌آموزان و حضور مربیان (محرمانه واحد) دیده نمی‌شود', pc('studentFees') + pc('coachAttendance'), 0);
select tb('شاخه: ویرایش کلاس رد شود (فقط ناظر)', not upd('classes','cA1','{"title":"x"}'));
select tb('شاخه: ساخت واحد', svok('orgNodes','C','{"title":"واحد ج","type":"unit","active":true}', null));
select tb('شاخه: ثبت بازدید', svok('inspections','insB','{"unitId":"B","title":"بازدید ب"}', null));
select tb('شاخه: ثبت کارگاه', svok('workshops','ws2','{"title":"کارگاه ۲","unitIds":[],"attendees":[]}', null));
select t('شاخه: همه شرکت‌کنندگان کارگاه را می‌بیند', jsonb_array_length(prec('workshops','wsAll')->'data'->'attendees'), 4);
select as_user(4);
select t('کارگاه: مربی فقط حضور خودش را می‌بیند', jsonb_array_length(prec('workshops','wsAll')->'data'->'attendees'), 1);
select tb('کارگاه: رکورد دیده‌شده مربی همان خودش است', prec('workshops','wsAll')->'data'->'attendees'->0->>'userId' = 'u04');
select as_user(2);
select t('کارگاه: مدیر واحد فقط افراد واحد خودش (نه مدیر واحد ب)', jsonb_array_length(prec('workshops','wsAll')->'data'->'attendees'), 3);
select t('فعالیت جانبی: مدیر واحد فعالیت‌های مربیان واحد خودش را می‌بیند', pc('coachActivities'), 2);
select tb('فعالیت جانبی: مدیر واحد تأیید می‌کند', upd('coachActivities','actA1','{"title":"فوق برنامه","unitId":"A","coachId":"coA1","coachUserId":"u04","status":"approved"}'));
select tb('فعالیت جانبی: مدیر واحد فعالیت واحد ب را تغییر نمی‌دهد', not upd('coachActivities','actB','{"title":"x","unitId":"B","coachId":"coB","coachUserId":"u99","status":"approved"}'));
select as_user(4);
select t('فعالیت جانبی: مربی فقط فعالیت خودش را می‌بیند', pc('coachActivities'), 1);
select tb('فعالیت جانبی: مربی فعالیت جدید ثبت می‌کند', svok('coachActivities','actNew','{"title":"کلاس تقویتی","unitId":"A","coachId":"coA1","coachUserId":"u04","status":"pending"}', null));
select tb('فعالیت جانبی: مربی فعالیت خودش را تأیید نمی‌کند', not svok('coachActivities','actSelf','{"title":"x","unitId":"A","coachId":"coA1","coachUserId":"u04","status":"approved"}', null));
select tb('فعالیت جانبی: مربی فعالیت تأییدشده را تغییر نمی‌دهد', not upd('coachActivities','actA1','{"title":"عوض شد","unitId":"A","coachId":"coA1","coachUserId":"u04","status":"pending"}'));
select tb('فعالیت جانبی: مربی به‌نام مربی دیگر ثبت نمی‌کند', not svok('coachActivities','actFake','{"title":"x","unitId":"A","coachId":"coA2","coachUserId":"u05","status":"pending"}', null));
select as_user(6);
select t('فعالیت جانبی: دانش‌آموز نمی‌بیند', pc('coachActivities'), 0);
select as_user(1);
select t('فعالیت جانبی: شاخه همه را می‌بیند', pc('coachActivities'), 4);
select as_user(1);
select t('شاخه: اعلان سراسری به همه نقش‌ها (۲ مدیر + ۲ مربی فعال + ۳ دانش‌آموز + ۳ ولی)',
  (app_send_notification('سراسری','متن',array['unit_manager','coach','student','parent'])->>'recipients')::bigint, 10);
select t('شاخه: اعلان فقط مدیران واحد ب', (app_send_notification('ب','متن',array['unit_manager'],'B')->>'recipients')::bigint, 1);
select tb('شاخه: گزارش عملیات را می‌بیند', pc('auditLogs') > 0);
select t('شاخه: دریافت پیام مدیر', pc('messages'), 1);

-- ===== معاونت =====
select as_user(14);
select tb('معاونت: ساخت سال تحصیلی', svok('academicYears','y2','{"title":"۱۴۰۶"}', null));

-- ===== کاربر غیرفعال =====
select as_user(12);
do $$ begin perform app_pull(); perform t('غیرفعال: دریافت داده رد شود', 0, 1);
exception when others then perform t('غیرفعال: دریافت داده رد شود', 1, 1); end $$;
do $$ begin perform app_save_records('[{"collection":"classes","id":"z","data":{"unitId":"A"}}]'); perform t('غیرفعال: ذخیره رد شود', 0, 1);
exception when others then perform t('غیرفعال: ذخیره رد شود', 1, 1); end $$;

-- ===== کاربر ناشناس (بدون ورود) =====
reset role; set role anon; select set_config('request.jwt.claim.sub','',false);
do $$ begin perform app_pull(); perform t('ناشناس: دسترسی به توابع ندارد', 0, 1);
exception when insufficient_privilege then perform t('ناشناس: دسترسی به توابع ندارد', 1, 1); end $$;
select t('ناشناس: فهرست واحدهای فعال برای ثبت‌نام', jsonb_array_length(app_public_units()), 3);
select tb('ناشناس: شهریه ثبت‌نام واحد A دیده می‌شود', (select (u#>>'{registrationFee,amount}')::int = 10 from jsonb_array_elements(app_public_units()) u where u->>'id' = 'A'));
reset role; set role authenticated;

-- ===== اعلان‌ها از دید گیرنده =====
select as_user(10);
select t('ولی A2: اعلان‌ها (رضایت‌نامه×۲ + مدیر×۳ + شاخه×۱)', jsonb_array_length(app_pull()->'inbox'), 6);
select t('ولی A2: اعلان کلاس مربی A1 به او نرسیده', (select count(*) from jsonb_array_elements(app_pull()->'inbox') n where n->>'title' = 'جلسه'), 0);
select app_mark_all_notifications_read();
select t('ولی A2: همه خوانده شد', (select count(*) from jsonb_array_elements(app_pull()->'inbox') n where n->>'readAt' is null), 0);
select as_user(9);
select tb('ولی A1: اعلان‌های او هنوز خوانده‌نشده‌اند', (select count(*) from jsonb_array_elements(app_pull()->'inbox') n where n->>'readAt' is null) > 0);
select as_user(2);
select t('مدیر: رسید خواندن اعلان «اطلاعیه» (ولی A2 خوانده، ولی A1 نه)',
  (select count(*) from jsonb_array_elements(app_notification_receipts(
     (select (s->>'batchId')::uuid from jsonb_array_elements(app_pull()->'sent') s where s->>'title' = 'اطلاعیه'))) r where r->>'readAt' is not null), 1);
select as_user(1);
select t('شاخه: رسید اعلان مدیر را نمی‌بیند',
  jsonb_array_length(app_notification_receipts((select batch_id from (values (gen_random_uuid())) v(batch_id)))), 0);

-- ===== هشدار غیبت =====
select as_user(4);
select svok('attendance','ab'||x, jsonb_build_object('sessionId','ses'||x,'classId','cA1','studentId','sA1','status','absent'), null) from generate_series(2,5) x;
reset role;
select t('هشدار غیبت: ولی، مربی و مدیر همان دانش‌آموز (۳ نفر)', (select count(*) from app_notifications where kind='absence_alert'), 3);
select t('هشدار غیبت: گیرنده‌ها درست هستند', (select count(*) from app_notifications where kind='absence_alert' and recipient_id in ('u09','u04','u02')), 3);
set role authenticated;
select as_user(4);
select svok('attendance','ab6', '{"sessionId":"ses6","classId":"cA1","studentId":"sA1","status":"absent"}', null);
reset role;
select t('هشدار غیبت: غیبت پنجم هشدار تکراری نمی‌سازد', (select count(*) from app_notifications where kind='absence_alert'), 3);
set role authenticated;
select as_user(4);
select svok('attendance','ex'||x, jsonb_build_object('sessionId','ses'||x,'classId','cA1','studentId','sA3','status','excused'), null) from generate_series(1,5) x;
reset role;
select t('هشدار غیبت: غیبت موجه هشدار نمی‌سازد', (select count(*) from app_notifications where kind='absence_alert' and student_id='sA3'), 0);

-- ===== همگام‌سازی تدریجی =====
set role authenticated;
select as_user(4);
do $$ declare t0 timestamptz := (app_pull()->>'serverTime')::timestamptz; begin
  perform pg_sleep(0.05);
  perform t('همگام‌سازی: بدون تغییر، رکورد تازه‌ای نمی‌آید', (select count(*) from jsonb_array_elements(app_pull(clock_timestamp())->'records')), 0);
end $$;
select tb('همگام‌سازی: حذف رکورد', (app_save_records(jsonb_build_array(jsonb_build_object('collection','attendance','id','at1','data',null,'baseVersion',(prec('attendance','at1')->>'version')::bigint)))->'results'->0->>'ok')::boolean);
select tb('همگام‌سازی: حذف به‌صورت رکورد حذف‌شده در تغییرات می‌آید',
  (select (r->>'deleted')::boolean from jsonb_array_elements(app_pull(now() - interval '1 minute')->'records') r where r->>'id' = 'at1'));
select t('همگام‌سازی: رکورد حذف‌شده در دریافت کامل نمی‌آید', (select count(*) from jsonb_array_elements(app_pull()->'records') r where r->>'id' = 'at1'), 0);

-- ===== فایل‌ها =====
select as_user(2);
do $$ declare f text; begin
  f := app_register_file('library', 'A');
  perform tb('فایل: صاحب فایل می‌تواند بارگذاری کند', app_can_upload_file(f));
  perform svok('library','libA', jsonb_build_object('title','جزوه','unitId','A','targetRoles', jsonb_build_array('student'),'fileId', f), null);
  perform set_config('test.f', f, false);
end $$;
select as_user(6);
select tb('فایل: دانش‌آموز واحد A فایل کتابخانه دانش‌آموزی را می‌خواند', app_can_read_file(current_setting('test.f')));
select tb('فایل: دانش‌آموز نمی‌تواند روی فایل دیگران بارگذاری کند', not app_can_upload_file(current_setting('test.f')));
select as_user(8);
select tb('فایل: دانش‌آموز واحد ب فایل واحد A را نمی‌خواند', not app_can_read_file(current_setting('test.f')));

select as_user(1);
do $$ declare f text; begin
  f := app_register_file('library', null);
  perform svok('library','libStaff2', jsonb_build_object('title','راهنمای کادر','targetRoles', jsonb_build_array('coach','unit_manager'),'fileId', f), null);
  perform set_config('test.staff', f, false);
end $$;
select as_user(4);
select tb('فایل: مربی فایل مخصوص کادر را می‌خواند', app_can_read_file(current_setting('test.staff')));
select as_user(9);
select tb('فایل: ولی فایل مخصوص کادر را نمی‌خواند', not app_can_read_file(current_setting('test.staff')));
do $$ begin perform app_register_file('library', null); perform t('فایل: ولی نمی‌تواند در کتابخانه بارگذاری کند', 0, 1);
exception when others then perform t('فایل: ولی نمی‌تواند در کتابخانه بارگذاری کند', 1, 1); end $$;

-- ===== تنظیمات شخصی (میز کار و پوسته) همراه حساب =====
select as_user(4);
select app_set_my_prefs('{"desk":{"enabled":false,"pins":["exams"]},"theme":"ocean"}'::jsonb);
select tb('تنظیمات: مربی تنظیمات خودش را ذخیره می‌کند', (app_me()->'prefs'->>'theme') = 'ocean' and (app_me()->'prefs'->'desk'->>'enabled') = 'false');
select app_set_my_prefs('{"theme":"sunset"}'::jsonb);
select tb('تنظیمات: ذخیره پوسته میز کار را پاک نمی‌کند', (app_me()->'prefs'->>'theme') = 'sunset' and (app_me()->'prefs'->'desk'->'pins'->>0) = 'exams');
select as_user(6);
select tb('تنظیمات: کاربر دیگر تنظیمات مربی را نمی‌بیند', coalesce(app_me()->'prefs'->>'theme','') = '');
do $$ begin perform app_set_my_prefs('{"role":"system_admin"}'::jsonb); perform t('تنظیمات: کلید غیرمجاز رد می‌شود', 0, 1);
exception when others then perform t('تنظیمات: کلید غیرمجاز رد می‌شود', 1, 1); end $$;
do $$ begin perform app_set_my_prefs(jsonb_build_object('desk', repeat('x', 30000))); perform t('تنظیمات: حجم زیاد رد می‌شود', 0, 1);
exception when others then perform t('تنظیمات: حجم زیاد رد می‌شود', 1, 1); end $$;
select tb('تنظیمات: کلید prefs در فهرست کاربران دیگران نیست', not exists (select 1 from jsonb_array_elements(app_list_users()) e where e ? 'prefs'));

-- ===== نتیجه =====
reset role;
\pset format aligned
select n, case when ok then 'PASS' else 'FAIL' end as result, label, case when ok then '' else detail end as detail from test_results order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from test_results;
