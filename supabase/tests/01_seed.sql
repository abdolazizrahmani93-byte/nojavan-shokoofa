-- فقط برای تست محلی. روی پروژه واقعی اجرا نکنید.
insert into auth.users(id) select ('00000000-0000-0000-0000-0000000000'||lpad(x::text,2,'0'))::uuid from generate_series(1,14) x;
insert into app_users(id, auth_id, role, full_name, national_id, phone, unit_id, unit_name, student_id, parent_id, coach_id, status) values
 ('u01','00000000-0000-0000-0000-000000000001','branch_lead','شاخه','1000000001','09120000001',null,null,null,null,null,'active'),
 ('u02','00000000-0000-0000-0000-000000000002','unit_manager','مدیر A','1000000002','09120000002','A','کنخ',null,null,null,'active'),
 ('u03','00000000-0000-0000-0000-000000000003','unit_manager','مدیر B','1000000003','09120000003','B','واحد ب',null,null,null,'active'),
 ('u04','00000000-0000-0000-0000-000000000004','coach','مربی A1','1000000004','09120000004','A','کنخ',null,null,'coA1','active'),
 ('u05','00000000-0000-0000-0000-000000000005','coach','مربی A2','1000000005','09120000005','A','کنخ',null,null,'coA2','active'),
 ('u06','00000000-0000-0000-0000-000000000006','student','دانش‌آموز A1','1000000006','09120000006','A','کنخ','sA1','pA1',null,'active'),
 ('u07','00000000-0000-0000-0000-000000000007','student','دانش‌آموز A2','1000000007','09120000007','A','کنخ','sA2','pA2',null,'active'),
 ('u08','00000000-0000-0000-0000-000000000008','student','دانش‌آموز B1','1000000008','09120000008','B','واحد ب','sB1','pB1',null,'active'),
 ('u09','00000000-0000-0000-0000-000000000009','parent','ولی A1','1000000009','09120000009',null,null,null,'pA1',null,'active'),
 ('u10','00000000-0000-0000-0000-000000000010','parent','ولی A2','1000000010','09120000010',null,null,null,'pA2',null,'active'),
 ('u11','00000000-0000-0000-0000-000000000011','parent','ولی B1','1000000011','09120000011',null,null,null,'pB1',null,'active'),
 ('u12','00000000-0000-0000-0000-000000000012','coach','مربی غیرفعال','1000000012','09120000012','A','کنخ',null,null,'coX','inactive'),
 ('u13','00000000-0000-0000-0000-000000000013','system_admin','مدیر کل','1000000013','09120000013',null,null,null,null,null,'active'),
 ('u14','00000000-0000-0000-0000-000000000014','social_deputy','معاونت','1000000014','09120000014',null,null,null,null,null,'active');

insert into app_records(collection, id, data) values
 ('orgNodes','A','{"title":"کنخ","type":"unit","active":true}'),
 ('orgNodes','B','{"title":"واحد ب","type":"unit","active":true}'),
 ('orgNodes','BR','{"title":"شاخه","type":"branch","active":true}'),
 ('academicYears','y1','{"title":"۱۴۰۵"}'),
 ('students','sA1','{"fullName":"امیرعلی","unitId":"A","parentId":"pA1","enrolledClassIds":["cA1"],"totalAbsences":0,"excusedAbsences":0,"nationalId":"1","health":{"allergies":"x"}}'),
 ('students','sA2','{"fullName":"سارا","unitId":"A","parentId":"pA2","enrolledClassIds":["cA2"],"totalAbsences":0,"excusedAbsences":0,"nationalId":"2"}'),
 ('students','sA3','{"fullName":"رضا","unitId":"A","parentId":"pA3","enrolledClassIds":["cA1"],"totalAbsences":0,"excusedAbsences":0,"nationalId":"3"}'),
 ('students','sB1','{"fullName":"مهدی","unitId":"B","parentId":"pB1","enrolledClassIds":["cB1"],"totalAbsences":0,"excusedAbsences":0,"nationalId":"4"}'),
 ('parents','pA1','{"fullName":"ولی A1","childrenIds":["sA1"]}'),
 ('parents','pA2','{"fullName":"ولی A2","childrenIds":["sA2"]}'),
 ('parents','pA3','{"fullName":"ولی A3","childrenIds":["sA3"]}'),
 ('parents','pB1','{"fullName":"ولی B1","childrenIds":["sB1"]}'),
 ('coaches','coA1','{"fullName":"مربی A1","unitIds":["A"],"activeClassIds":["cA1"],"nationalId":"999","rating":5}'),
 ('coaches','coA2','{"fullName":"مربی A2","unitIds":["A"],"activeClassIds":["cA2"]}'),
 ('coaches','coX','{"fullName":"مربی غیرفعال","unitIds":["A"],"activeClassIds":[]}'),
 ('classes','cA1','{"title":"کنخ-برادران-هفتم","unitId":"A","coachIds":["coA1"],"enrolledStudentIds":["sA1","sA3"]}'),
 ('classes','cA2','{"title":"کنخ-خواهران-هفتم","unitId":"A","coachIds":["coA2"],"enrolledStudentIds":["sA2"]}'),
 ('classes','cB1','{"title":"ب-هفتم","unitId":"B","coachIds":[],"enrolledStudentIds":["sB1"]}');

insert into app_records(collection, id, data)
 select 'sessions', 'ses'||x, jsonb_build_object('classId','cA1','coachId','coA1','status','scheduled','sessionNumber',x) from generate_series(1,6) x;
insert into app_records(collection, id, data) values
 ('sessions','sesA2','{"classId":"cA2","coachId":"coA2","status":"scheduled"}'),
 ('exams','exA1','{"title":"آزمون","classId":"cA1","questions":[{"id":"q1","text":"؟","type":"multiple_choice","options":["a","b","c"],"correctAnswer":2,"points":5}],"results":[{"studentId":"sA1","score":18},{"studentId":"sA3","score":9}]}'),
 ('assignments','asA1','{"title":"تکلیف","classId":"cA1","submissions":[{"studentId":"sA3","content":"پاسخ رضا","status":"graded","score":10}]}'),
 ('reportCards','rcA1','{"studentId":"sA1","unitId":"A","unitManagerApproval":true}'),
 ('reportCards','rcA1b','{"studentId":"sA1","unitId":"A","unitManagerApproval":false}'),
 ('reportCards','rcA3','{"studentId":"sA3","unitId":"A","unitManagerApproval":false}'),
 ('reportCards','rcA2','{"studentId":"sA2","unitId":"A","unitManagerApproval":true}'),
 ('studentFees','feeA1','{"studentId":"sA1","unitId":"A","title":"شهریه","amount":100,"payments":[]}'),
 ('studentFees','feeA2','{"studentId":"sA2","unitId":"A","title":"شهریه","amount":100,"payments":[]}'),
 ('events','evA','{"title":"اردو","unitIds":["A"],"registeredStudentIds":["sA1","sA2","sA3"]}'),
 ('events','evB','{"title":"اردو ب","unitIds":["B"],"registeredStudentIds":["sB1"]}'),
 ('library','libStaff','{"title":"راهنمای مربی","targetRoles":["unit_manager","coach"],"fileId":"f_staff"}'),
 ('library','libFamily','{"title":"کتاب دانش‌آموز","targetRoles":["student","parent"]}'),
 ('library','libAll','{"title":"عمومی","targetRoles":[]}'),
 ('finances','finA','{"unitId":"A","amount":5}'),
 ('finances','finB','{"unitId":"B","amount":5}'),
 ('inspections','insA','{"unitId":"A","title":"بازدید","correctiveActions":[{"id":"ca1","status":"pending"}]}'),
 ('staffMeetings','meetBR','{"title":"جلسه شاخه","organizerRole":"branch_lead","status":"conducted","attendees":[{"userId":"u02","attended":true},{"userId":"u04","attended":true}]}'),
 ('staffMeetings','meetB','{"title":"جلسه واحد ب","organizerRole":"unit_manager","unitId":"B","status":"scheduled","attendees":[{"userId":"u03","attended":null}]}'),
 ('coachActivities','actA1','{"title":"فوق برنامه","unitId":"A","coachId":"coA1","coachUserId":"u04","status":"pending"}'),
 ('coachActivities','actA2','{"title":"مسابقه","unitId":"A","coachId":"coA2","coachUserId":"u05","status":"approved"}'),
 ('coachActivities','actB','{"title":"فعالیت واحد ب","unitId":"B","coachId":"coB","coachUserId":"u99","status":"pending"}'),
 ('workshops','wsAll','{"title":"کارگاه","unitIds":[],"status":"completed","attendees":[{"userId":"u02","unitId":"A","attended":true},{"userId":"u03","unitId":"B","attended":false},{"userId":"u04","unitId":"A","attended":true},{"userId":"u05","unitId":"A","attended":true}]}'),
 ('coachAttendance','caA','{"classId":"cA1","coachId":"coA1","status":"excused"}'),
 ('behaviorRecords','behA1','{"studentId":"sA1","unitId":"A"}'),
 ('behaviorRecords','behA3','{"studentId":"sA3","unitId":"A"}'),
 ('certificates','certA1','{"studentId":"sA1","unitId":"A"}'),
 ('albums','albA','{"unitId":"A","title":"آلبوم"}');

-- رضایت‌نامه (تریگر برای ولی اعلان می‌سازد)
insert into app_records(collection, id, data) values
 ('consents','consA1','{"studentId":"sA1","studentName":"امیرعلی","eventTitle":"اردو","status":"pending"}'),
 ('consents','consA2','{"studentId":"sA2","studentName":"سارا","eventTitle":"اردو","status":"pending"}');

-- ابزار تست
create table public.test_results(n serial, label text, ok boolean, detail text);
grant all on public.test_results to authenticated, anon; grant all on sequence public.test_results_n_seq to authenticated, anon;
create function public.t(label text, actual bigint, expected bigint) returns void language sql as $$
  insert into public.test_results(label, ok, detail) values (label, actual is not distinct from expected, 'actual='||coalesce(actual::text,'null')||' expected='||expected) $$;
create function public.tb(label text, cond boolean) returns void language sql as $$
  insert into public.test_results(label, ok, detail) values (label, coalesce(cond,false), 'cond='||coalesce(cond::text,'null')) $$;
create function public.pc(coll text) returns bigint language sql as $$
  select count(*) from jsonb_array_elements(public.app_pull()->'records') r where r->>'collection' = coll $$;
create function public.prec(coll text, rid text) returns jsonb language sql as $$
  select r from jsonb_array_elements(public.app_pull()->'records') r where r->>'collection' = coll and r->>'id' = rid $$;
create function public.sv(coll text, rid text, d jsonb, base bigint) returns jsonb language sql as $$
  select public.app_save_records(jsonb_build_array(jsonb_build_object('collection', coll, 'id', rid, 'data', d, 'baseVersion', base)))->'results'->0 $$;
create function public.svok(coll text, rid text, d jsonb, base bigint) returns boolean language sql as $$
  select (public.sv(coll, rid, d, base)->>'ok')::boolean $$;
-- به‌روزرسانی با نسخه فعلی (کاربر باید رکورد را ببیند)
create function public.upd(coll text, rid text, patch jsonb) returns boolean language sql as $$
  select public.svok(coll, rid, (public.prec(coll, rid)->'data') || patch, (public.prec(coll, rid)->>'version')::bigint) $$;
create function public.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000'||lpad(n::text,2,'0'), false); $$;
grant execute on function public.t(text,bigint,bigint), public.tb(text,boolean), public.pc(text), public.prec(text,text),
  public.sv(text,text,jsonb,bigint), public.svok(text,text,jsonb,bigint), public.upd(text,text,jsonb), public.as_user(int) to authenticated;
grant execute on function public.t(text,bigint,bigint) to anon;
