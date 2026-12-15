-- =====================================================================
-- نوجوان شکوفا — پایگاه داده مرکزی
--
-- ساختار:
--   app_users          حساب‌های کاربری (پیوند با Supabase Auth؛ بدون رمز عبور)
--   app_records        همه داده‌های برنامه (۲۸ مجموعه) با ستون‌های «محدوده» که
--                      سرور خودش از روی داده محاسبه می‌کند (واحد، کلاس، دانش‌آموز، ...)
--   app_notifications  اعلان‌ها؛ هر ردیف = یک گیرنده (رسید خواندن برای هر نفر)
--   app_files          فایل‌های بارگذاری‌شده (کتابخانه، فیش واریزی)
--
-- مرورگر به هیچ جدولی دسترسی مستقیم ندارد. همه خواندن‌ها و نوشتن‌ها از توابع
-- این فایل عبور می‌کنند و هر تابع مجوز را بر اساس نقش، واحد، کلاس و رابطه
-- ولی/فرزند بررسی می‌کند. خانواده‌ها حتی در داده خام هم اطلاعات دیگران را نمی‌گیرند.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- ۱) جدول‌ها
-- ---------------------------------------------------------------------
create table if not exists public.app_users (
  id text primary key,
  auth_id uuid unique references auth.users(id) on delete set null,
  role text not null check (role in ('system_admin','social_deputy','branch_lead','unit_manager','coach','student','parent')),
  full_name text not null,
  national_id text unique,
  phone text,
  email text,
  avatar text,
  unit_id text,
  unit_name text,
  student_id text,
  parent_id text,
  coach_id text,
  status text not null default 'active' check (status in ('active','suspended','inactive')),
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- تنظیمات شخصی هر حساب (میز کار، پوسته و ...) — همراه حساب روی همه دستگاه‌ها
alter table public.app_users add column if not exists prefs jsonb not null default '{}'::jsonb;
create index if not exists idx_app_users_unit on public.app_users(unit_id);
create index if not exists idx_app_users_phone on public.app_users(phone);
create index if not exists idx_app_users_parent on public.app_users(parent_id);
create index if not exists idx_app_users_coach on public.app_users(coach_id);

create table if not exists public.app_records (
  collection text not null,
  id text not null,
  data jsonb not null,
  unit_ids text[] not null default '{}',
  class_ids text[] not null default '{}',
  student_ids text[] not null default '{}',
  user_ids text[] not null default '{}',
  coach_ids text[] not null default '{}',
  roles text[] not null default '{}',
  version bigint not null default 1,
  deleted boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  updated_by text,
  primary key (collection, id)
);
create index if not exists idx_app_records_updated on public.app_records(updated_at);
create index if not exists idx_app_records_units on public.app_records using gin(unit_ids);
create index if not exists idx_app_records_classes on public.app_records using gin(class_ids);
create index if not exists idx_app_records_students on public.app_records using gin(student_ids);
create index if not exists idx_app_records_users on public.app_records using gin(user_ids);
create index if not exists idx_app_records_coaches on public.app_records using gin(coach_ids);
create index if not exists idx_app_records_parent on public.app_records((data->>'parentId')) where collection = 'students';

create table if not exists public.app_notifications (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  recipient_id text not null references public.app_users(id) on delete cascade,
  sender_id text references public.app_users(id) on delete set null,
  kind text not null default 'broadcast' check (kind in ('broadcast','absence_alert','consent_request','exam','financial','inspection')),
  priority text not null default 'normal' check (priority in ('urgent','normal','info')),
  title text not null,
  body text not null,
  link_tab text,
  unit_id text,
  student_id text,
  audience jsonb,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz
);
create index if not exists idx_app_notif_recipient on public.app_notifications(recipient_id, created_at desc);
create index if not exists idx_app_notif_sender on public.app_notifications(sender_id, created_at desc);
create index if not exists idx_app_notif_batch on public.app_notifications(batch_id);
create index if not exists idx_app_notif_student on public.app_notifications(student_id, kind);

create table if not exists public.app_files (
  id text primary key,
  owner_id text not null references public.app_users(id) on delete cascade,
  purpose text not null check (purpose in ('library','receipt')),
  unit_id text,
  student_id text,
  created_at timestamptz not null default now()
);

-- کد بازیابی رمز (فقط تابع سمت سرور به آن دسترسی دارد)
create table if not exists public.app_password_otps (
  user_id text primary key references public.app_users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  last_sent_at timestamptz not null default now()
);

-- RLS روشن و بدون هیچ سیاستی: دسترسی مستقیم از مرورگر کاملاً بسته است.
alter table public.app_users enable row level security;
alter table public.app_records enable row level security;
alter table public.app_notifications enable row level security;
alter table public.app_files enable row level security;
alter table public.app_password_otps enable row level security;
revoke all on public.app_users, public.app_records, public.app_notifications, public.app_files, public.app_password_otps from anon, authenticated;

-- ---------------------------------------------------------------------
-- ۲) توابع کمکی
-- ---------------------------------------------------------------------
create or replace function public.app_jarr(j jsonb) returns text[]
language sql immutable as $$
  select case when jsonb_typeof(j) = 'array'
    then coalesce((select array_agg(distinct x) from jsonb_array_elements_text(j) x where x <> ''), '{}')
    else '{}'::text[] end
$$;

create or replace function public.app_one(t text) returns text[]
language sql immutable as $$
  select case when t is null or t = '' then '{}'::text[] else array[t] end
$$;

-- فیلتر یک آرایه JSON از شناسه‌ها به شناسه‌های مجاز
create or replace function public.app_filter_ids(j jsonb, allowed text[]) returns jsonb
language sql immutable as $$
  select case when jsonb_typeof(j) = 'array'
    then coalesce((select jsonb_agg(x) from jsonb_array_elements(j) x where x #>> '{}' = any(allowed)), '[]'::jsonb)
    else j end
$$;

-- فیلتر یک آرایه JSON از اشیاء بر اساس فیلد studentId
create or replace function public.app_filter_by_student(j jsonb, allowed text[]) returns jsonb
language sql immutable as $$
  select case when jsonb_typeof(j) = 'array'
    then coalesce((select jsonb_agg(x) from jsonb_array_elements(j) x where x->>'studentId' = any(allowed)), '[]'::jsonb)
    else j end
$$;

create or replace function public.app_class_units(p_class text) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select unit_ids from public.app_records where collection = 'classes' and id = p_class and not deleted), '{}')
$$;

create or replace function public.app_student_units(p_student text) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select unit_ids from public.app_records where collection = 'students' and id = p_student and not deleted), '{}')
$$;

-- ---------------------------------------------------------------------
-- ۳) محاسبه محدوده هر رکورد از روی داده (منبع واحد حقیقت)
-- ---------------------------------------------------------------------
create or replace function public.app_compute_scope(
  p_collection text, p_id text, p_data jsonb,
  out unit_ids text[], out class_ids text[], out student_ids text[],
  out user_ids text[], out coach_ids text[], out roles text[]
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_variable
begin
  unit_ids := '{}'; class_ids := '{}'; student_ids := '{}'; user_ids := '{}'; coach_ids := '{}'; roles := '{}';
  case p_collection
    when 'orgNodes' then
      if p_data->>'type' = 'unit' then unit_ids := array[p_id]; end if;
    when 'academicYears', 'settings', 'auditLogs' then
      null;
    when 'students' then
      unit_ids := app_one(p_data->>'unitId');
      student_ids := array[p_id];
      class_ids := app_jarr(p_data->'enrolledClassIds');
    when 'parents' then
      student_ids := (select coalesce(array_agg(distinct x), '{}') from unnest(app_jarr(p_data->'childrenIds') || app_jarr(p_data->'studentIds')) x);
      unit_ids := (select coalesce(array_agg(distinct u), '{}') from public.app_records r, unnest(r.unit_ids) u
                   where r.collection = 'students' and r.id = any(student_ids) and not r.deleted);
    when 'coaches' then
      unit_ids := app_jarr(p_data->'unitIds');
      coach_ids := array[p_id];
      class_ids := app_jarr(p_data->'activeClassIds');
    when 'classes' then
      unit_ids := app_one(p_data->>'unitId');
      class_ids := array[p_id];
      coach_ids := app_jarr(p_data->'coachIds');
      student_ids := app_jarr(p_data->'enrolledStudentIds');
    when 'sessions' then
      class_ids := app_one(p_data->>'classId');
      coach_ids := app_one(p_data->>'coachId');
      unit_ids := app_class_units(p_data->>'classId');
    when 'attendance' then
      class_ids := app_one(p_data->>'classId');
      student_ids := app_one(p_data->>'studentId');
      unit_ids := app_class_units(p_data->>'classId');
    when 'assignments', 'exams' then
      class_ids := app_one(p_data->>'classId');
      unit_ids := app_class_units(p_data->>'classId');
    when 'reportCards', 'certificates', 'behaviorRecords', 'studentFees', 'consents' then
      student_ids := app_one(p_data->>'studentId');
      unit_ids := app_student_units(p_data->>'studentId');
    when 'events' then
      unit_ids := app_jarr(p_data->'unitIds');
    when 'inspections' then
      unit_ids := app_one(p_data->>'unitId');
      class_ids := app_one(p_data->>'classId');
    when 'finances', 'albums' then
      unit_ids := app_one(p_data->>'unitId');
    when 'library' then
      unit_ids := app_one(p_data->>'unitId');
      roles := app_jarr(p_data->'targetRoles');
    when 'staffMeetings' then
      unit_ids := app_one(p_data->>'unitId');
      user_ids := coalesce((select array_agg(distinct a->>'userId') from jsonb_array_elements(
                    case when jsonb_typeof(p_data->'attendees') = 'array' then p_data->'attendees' else '[]'::jsonb end) a
                    where a->>'userId' is not null), '{}');
    when 'workshops' then
      unit_ids := app_jarr(p_data->'unitIds');
      user_ids := coalesce((select array_agg(distinct a->>'userId') from jsonb_array_elements(
                    case when jsonb_typeof(p_data->'attendees') = 'array' then p_data->'attendees' else '[]'::jsonb end) a
                    where a->>'userId' is not null), '{}');
    when 'coachActivities' then
      unit_ids := app_one(p_data->>'unitId');
      coach_ids := app_one(p_data->>'coachId');
      user_ids := app_one(p_data->>'coachUserId');
    when 'coachAttendance' then
      class_ids := app_one(p_data->>'classId');
      coach_ids := app_one(p_data->>'coachId');
      unit_ids := app_class_units(p_data->>'classId');
    when 'surveyResponses' then
      user_ids := app_one(p_data->>'respondentId');
      unit_ids := app_one(p_data->>'unitId');
    when 'messages' then
      user_ids := app_one(p_data->>'fromUserId') || app_one(p_data->>'toUserId');
    else
      raise exception 'مجموعه ناشناخته: %', p_collection;
  end case;
end $$;

-- هر نوشتنی (حتی با کلید سرویس) محدوده را دوباره محاسبه می‌کند
create or replace function public.app_records_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  new.data := new.data || jsonb_build_object('id', new.id);
  if tg_op = 'UPDATE' and new.deleted then
    -- رکورد حذف‌شده محدوده قبلی را نگه می‌دارد تا دستگاه‌هایی که آن را دیده‌اند از حذفش باخبر شوند
    new.unit_ids := old.unit_ids; new.class_ids := old.class_ids; new.student_ids := old.student_ids;
    new.user_ids := old.user_ids; new.coach_ids := old.coach_ids; new.roles := old.roles;
  else
    s := app_compute_scope(new.collection, new.id, new.data);
    new.unit_ids := s.unit_ids; new.class_ids := s.class_ids; new.student_ids := s.student_ids;
    new.user_ids := s.user_ids; new.coach_ids := s.coach_ids; new.roles := s.roles;
  end if;
  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists trg_app_records_before_write on public.app_records;
create trigger trg_app_records_before_write before insert or update on public.app_records
  for each row execute function public.app_records_before_write();

-- وقتی واحد دانش‌آموز عوض می‌شود، محدوده رکورد ولی او هم باید به‌روز شود
create or replace function public.app_records_after_student() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.collection = 'students' and (tg_op = 'INSERT' or old.unit_ids is distinct from new.unit_ids or old.deleted <> new.deleted) then
    update public.app_records set data = data
     where collection = 'parents' and student_ids @> array[new.id];
  end if;
  return null;
end $$;
drop trigger if exists trg_app_records_after_student on public.app_records;
create trigger trg_app_records_after_student after insert or update on public.app_records
  for each row when (new.collection = 'students') execute function public.app_records_after_student();

-- ---------------------------------------------------------------------
-- ۴) زمینه کاربر فعلی
-- ---------------------------------------------------------------------
do $$ begin
  create type public.app_ctx as (
    me text, role text, unit text, coach text, student text, parent text,
    units text[], class_ids text[], student_ids text[], peer_coaches text[]
  );
exception when duplicate_object then null; end $$;

create or replace function public.app_current_ctx() returns public.app_ctx
language plpgsql stable security definer set search_path = public as $$
declare
  u public.app_users%rowtype;
  c public.app_ctx;
begin
  select * into u from public.app_users where auth_id = auth.uid() and status = 'active';
  if not found then return null; end if;
  c.me := u.id; c.role := u.role; c.unit := u.unit_id; c.coach := u.coach_id;
  c.student := u.student_id; c.parent := u.parent_id;
  c.units := app_one(u.unit_id); c.class_ids := '{}'; c.student_ids := '{}'; c.peer_coaches := '{}';

  if u.role = 'coach' and u.coach_id is not null then
    c.units := (select coalesce(array_agg(distinct x), '{}') from unnest(c.units || coalesce(
                 (select unit_ids from public.app_records where collection = 'coaches' and id = u.coach_id and not deleted), '{}')) x);
    c.class_ids := coalesce((select array_agg(id) from public.app_records
                    where collection = 'classes' and not deleted and coach_ids @> array[u.coach_id]), '{}');
    c.student_ids := coalesce((select array_agg(id) from public.app_records
                    where collection = 'students' and not deleted and class_ids && c.class_ids), '{}');
  elsif u.role = 'student' and u.student_id is not null then
    select array[id], class_ids, unit_ids into c.student_ids, c.class_ids, c.units
      from public.app_records where collection = 'students' and id = u.student_id and not deleted;
    c.student_ids := coalesce(c.student_ids, '{}'); c.class_ids := coalesce(c.class_ids, '{}'); c.units := coalesce(c.units, '{}');
  elsif u.role = 'parent' and u.parent_id is not null then
    select coalesce(array_agg(id), '{}') into c.student_ids
      from public.app_records where collection = 'students' and not deleted and data->>'parentId' = u.parent_id;
    c.class_ids := (select coalesce(array_agg(distinct x), '{}') from public.app_records r, unnest(r.class_ids) x
                    where r.collection = 'students' and r.id = any(c.student_ids));
    c.units := (select coalesce(array_agg(distinct x), '{}') from public.app_records r, unnest(r.unit_ids) x
                where r.collection = 'students' and r.id = any(c.student_ids));
  end if;
  if u.role in ('student','parent') then
    -- مربیان کلاس‌های فرزند/خود دانش‌آموز
    c.peer_coaches := (select coalesce(array_agg(distinct x), '{}') from public.app_records r, unnest(r.coach_ids) x
                       where r.collection = 'classes' and not r.deleted and r.id = any(c.class_ids));
  end if;
  return c;
end $$;

-- ---------------------------------------------------------------------
-- ۵) قانون خواندن
-- ---------------------------------------------------------------------
create or replace function public.app_visible(r public.app_records, c public.app_ctx) returns boolean
language plpgsql immutable as $$
begin
  if c.me is null then return false; end if;

  if r.collection in ('orgNodes','academicYears','settings') then return true; end if;
  if r.collection = 'messages' then return c.me = any(r.user_ids); end if;
  if r.collection = 'surveyResponses' then
    return c.role in ('system_admin','social_deputy','branch_lead') or c.me = any(r.user_ids);
  end if;
  if r.collection = 'auditLogs' then return c.role in ('system_admin','social_deputy','branch_lead'); end if;

  -- مدیر کل، معاونت، شاخه: مشاهده کل شبکه (به‌جز موارد محرمانه واحد)
  if c.role in ('system_admin','social_deputy','branch_lead') then
    if r.collection in ('coachAttendance','studentFees') then return c.role = 'system_admin'; end if;
    return true;
  end if;

  if c.role = 'unit_manager' then
    if r.collection in ('staffMeetings','workshops') and c.me = any(r.user_ids) then return true; end if;
    if r.collection = 'workshops' and r.unit_ids = '{}' then return true; end if;
    if r.collection = 'library' and r.unit_ids = '{}' then
      return r.roles = '{}' or 'unit_manager' = any(r.roles);
    end if;
    return r.unit_ids && c.units;
  end if;

  if c.role = 'coach' then
    case r.collection
      when 'students' then return r.id = any(c.student_ids);
      when 'parents', 'reportCards', 'behaviorRecords' then return r.student_ids && c.student_ids;
      when 'coaches', 'events', 'albums' then return r.unit_ids && c.units;
      when 'classes', 'sessions', 'assignments', 'exams', 'attendance' then return r.class_ids && c.class_ids;
      when 'library' then
        return (r.unit_ids = '{}' or r.unit_ids && c.units) and (r.roles = '{}' or 'coach' = any(r.roles));
      when 'staffMeetings' then return c.me = any(r.user_ids);
      when 'workshops' then return c.me = any(r.user_ids) or r.unit_ids = '{}' or r.unit_ids && c.units;
      when 'coachActivities' then return c.me = any(r.user_ids);
      else return false;
    end case;
  end if;

  if c.role in ('student','parent') then
    case r.collection
      when 'students' then return r.id = any(c.student_ids);
      when 'parents' then return (c.role = 'parent' and r.id = c.parent) or r.student_ids && c.student_ids;
      when 'coaches' then return r.id = any(c.peer_coaches);
      when 'classes', 'sessions', 'assignments', 'exams' then return r.class_ids && c.class_ids;
      when 'attendance', 'behaviorRecords', 'certificates' then return r.student_ids && c.student_ids;
      when 'reportCards' then
        return r.student_ids && c.student_ids and coalesce((r.data->>'unitManagerApproval')::boolean, false);
      when 'consents', 'studentFees' then return c.role = 'parent' and r.student_ids && c.student_ids;
      when 'events', 'albums' then return r.unit_ids && c.units;
      when 'library' then
        return (r.unit_ids = '{}' or r.unit_ids && c.units) and (r.roles = '{}' or c.role = any(r.roles));
      else return false;
    end case;
  end if;

  return false;
end $$;

-- حذف اطلاعات دیگران از داخل رکوردهای مشترک (برای دانش‌آموز و ولی)
create or replace function public.app_redact(r public.app_records, c public.app_ctx) returns jsonb
language plpgsql immutable as $$
declare d jsonb := r.data;
begin
  if r.deleted then return null; end if;
  if c.role in ('student','parent') then
    case r.collection
      when 'classes' then
        d := jsonb_set(d, '{enrolledStudentIds}', app_filter_ids(d->'enrolledStudentIds', c.student_ids));
      when 'events' then
        d := jsonb_set(d, '{registeredStudentIds}', app_filter_ids(d->'registeredStudentIds', c.student_ids));
      when 'assignments' then
        d := jsonb_set(d, '{submissions}', app_filter_by_student(d->'submissions', c.student_ids));
      when 'exams' then
        d := jsonb_set(d, '{results}', app_filter_by_student(d->'results', c.student_ids));
        if jsonb_typeof(d->'questions') = 'array' then
          d := jsonb_set(d, '{questions}', coalesce((select jsonb_agg(q - 'correctAnswer') from jsonb_array_elements(d->'questions') q), '[]'));
        end if;
      when 'coaches' then
        d := d - 'nationalId' - 'rating' - 'activeClassIds';
      else null;
    end case;
  end if;
  -- کارگاه‌ها: مربی فقط حضور و نمره خودش را می‌بیند؛ مدیر واحد فقط افراد واحد خودش را
  if r.collection = 'workshops' and c.role in ('coach','unit_manager') and jsonb_typeof(d->'attendees') = 'array' then
    d := jsonb_set(d, '{attendees}', coalesce((select jsonb_agg(a) from jsonb_array_elements(d->'attendees') a
           where a->>'userId' = c.me or (c.role = 'unit_manager' and a->>'unitId' = any(c.units))), '[]'::jsonb));
  end if;
  return d;
end $$;

-- ---------------------------------------------------------------------
-- ۶) قانون نوشتن (ذخیره عمومی برای کادر)
-- ---------------------------------------------------------------------
-- آیا کاربر اجازه دارد رکوردی با این محدوده را بنویسد/حذف کند؟
create or replace function public.app_scope_writable(c public.app_ctx, r public.app_records) returns boolean
language plpgsql immutable as $$
declare
  net boolean := c.role in ('social_deputy','branch_lead');
  mgr_in boolean := c.role = 'unit_manager' and r.unit_ids <> '{}' and r.unit_ids <@ c.units;
  coach_cls boolean := c.role = 'coach' and r.class_ids <> '{}' and r.class_ids <@ c.class_ids;
  coach_std boolean := c.role = 'coach' and r.student_ids <> '{}' and r.student_ids <@ c.student_ids;
begin
  if c.me is null then return false; end if;
  if c.role = 'system_admin' then return true; end if;
  case r.collection
    when 'orgNodes', 'academicYears', 'workshops' then return net;
    when 'settings' then return false;
    when 'students', 'parents', 'classes', 'certificates', 'studentFees', 'consents', 'events', 'albums', 'coachAttendance' then
      return mgr_in;
    when 'coaches' then return c.role = 'unit_manager' and r.unit_ids && c.units;
    when 'sessions', 'assignments', 'exams' then return mgr_in or coach_cls;
    when 'attendance' then return coach_cls;
    when 'reportCards', 'behaviorRecords' then return mgr_in or coach_std;
    when 'inspections' then return net;
    when 'finances' then return mgr_in or c.role = 'branch_lead';
    when 'coachActivities' then
      return mgr_in or (c.role = 'coach' and c.me = any(r.user_ids) and r.unit_ids <> '{}' and r.unit_ids <@ c.units);
    when 'library', 'staffMeetings' then return (r.unit_ids = '{}' and net) or mgr_in;
    else return false;
  end case;
end $$;

-- بررسی کامل یک تغییر؛ خروجی null یعنی مجاز، در غیر این صورت متن خطا
create or replace function public.app_check_write(c public.app_ctx, p_old public.app_records, p_new public.app_records)
returns text
language plpgsql stable security definer set search_path = public as $$
declare
  coll text := coalesce(p_new.collection, p_old.collection);
  old_ok boolean := p_old.collection is null or app_scope_writable(c, p_old);
  new_ok boolean := p_new.collection is null or app_scope_writable(c, p_new);
  v_student jsonb;
  v_session jsonb;
begin
  if c.me is null then return 'کاربر وارد نشده یا غیرفعال است'; end if;
  if coll in ('messages','surveyResponses','auditLogs') then return 'این داده فقط از مسیر مخصوص خودش ثبت می‌شود'; end if;

  -- استثناهای محدود (تغییر فقط یک بخش مشخص از رکورد)
  if not (old_ok and new_ok) then
    -- مدیر واحد: فقط تنظیم شهریه ثبت‌نام واحد خودش
    if coll = 'orgNodes' and c.role = 'unit_manager' and p_old.collection is not null and p_new.collection is not null
       and p_old.id = c.unit and (p_old.data - 'registrationFee') = (p_new.data - 'registrationFee') then
      return null;
    end if;
    -- مربی: فقط شمارنده غیبت دانش‌آموزان کلاس خودش
    if coll = 'students' and c.role = 'coach' and p_old.collection is not null and p_new.collection is not null
       and p_old.id = any(c.student_ids)
       and (p_old.data - 'totalAbsences' - 'excusedAbsences') = (p_new.data - 'totalAbsences' - 'excusedAbsences') then
      return null;
    end if;
    -- مدیر واحد: انتقال دانش‌آموز از واحد خودش به واحد دیگر (فقط واحد و کلاس‌ها تغییر می‌کند)
    if coll = 'students' and c.role = 'unit_manager' and p_old.collection is not null and p_new.collection is not null
       and p_old.unit_ids <> '{}' and p_old.unit_ids <@ c.units and p_new.unit_ids <> '{}'
       and app_jarr(p_new.data->'enrolledClassIds') = '{}'
       and exists (select 1 from public.app_records u where u.collection = 'orgNodes' and u.id = p_new.unit_ids[1]
                    and not u.deleted and u.data->>'type' = 'unit')
       and (p_old.data - 'unitId' - 'unitName' - 'enrolledClassIds') = (p_new.data - 'unitId' - 'unitName' - 'enrolledClassIds') then
      return null;
    end if;
    -- مدیر واحد: فقط پیگیری اقدامات اصلاحی بازدید واحد خودش
    if coll = 'inspections' and c.role = 'unit_manager' and p_old.collection is not null and p_new.collection is not null
       and p_old.unit_ids <> '{}' and p_old.unit_ids <@ c.units
       and (p_old.data - 'correctiveActions') = (p_new.data - 'correctiveActions') then
      return null;
    end if;
    return 'شما مجاز به این تغییر نیستید';
  end if;

  -- فعالیت جانبی: مربی فقط ثبت و ویرایش «در انتظار تأیید»؛ تأیید یا رد فقط با مدیر واحد
  if coll = 'coachActivities' and c.role = 'coach' then
    if p_old.collection is not null and coalesce(p_old.data->>'status', 'pending') <> 'pending' then
      return 'فعالیت بررسی‌شده توسط مدیر قابل تغییر نیست';
    end if;
    if p_new.collection is not null and coalesce(p_new.data->>'status', 'pending') <> 'pending' then
      return 'تأیید یا رد فعالیت فقط با مدیر واحد است';
    end if;
  end if;

  -- کارنامه: تأیید فقط با مدیر واحد
  if coll = 'reportCards' and c.role = 'coach' then
    if coalesce((p_old.data->>'unitManagerApproval')::boolean, false) then
      return 'کارنامه تأییدشده فقط توسط مدیر واحد قابل تغییر است';
    end if;
    if p_new.collection is not null and coalesce((p_new.data->>'unitManagerApproval')::boolean, false) then
      return 'تأیید کارنامه فقط توسط مدیر واحد انجام می‌شود';
    end if;
  end if;

  -- حضور و غیاب: دانش‌آموز باید عضو همان کلاس باشد و جلسه متعلق به همان کلاس
  if coll = 'attendance' and p_new.collection is not null then
    select data into v_student from public.app_records
     where collection = 'students' and id = p_new.data->>'studentId' and not deleted;
    if v_student is null or not (app_jarr(v_student->'enrolledClassIds') @> app_one(p_new.data->>'classId')) then
      return 'این دانش‌آموز عضو این کلاس نیست';
    end if;
    if coalesce(p_new.data->>'sessionId', '') <> '' then
      select data into v_session from public.app_records
       where collection = 'sessions' and id = p_new.data->>'sessionId' and not deleted;
      if v_session is null or v_session->>'classId' is distinct from p_new.data->>'classId' then
        return 'جلسه متعلق به این کلاس نیست';
      end if;
    end if;
  end if;

  return null;
end $$;

-- ---------------------------------------------------------------------
-- ۷) گزارش عملیات (در مجموعه auditLogs، فقط برای مدیران شبکه قابل مشاهده)
-- ---------------------------------------------------------------------
create or replace function public.app_audit(c public.app_ctx, p_action text, p_entity text, p_entity_id text, p_details text)
returns void language plpgsql security definer set search_path = public as $$
declare v_id text := 'log_' || replace(gen_random_uuid()::text, '-', '');
        v_name text;
begin
  select full_name into v_name from public.app_users where id = c.me;
  insert into public.app_records(collection, id, data, updated_by) values ('auditLogs', v_id, jsonb_build_object(
    'id', v_id, 'action', p_action, 'performedBy', coalesce(v_name, c.me), 'userRole', c.role,
    'entityType', p_entity, 'entityId', p_entity_id, 'timestamp', to_char(now() at time zone 'Asia/Tehran', 'YYYY-MM-DD HH24:MI'),
    'details', coalesce(p_details, '')), c.me);
end $$;

-- ---------------------------------------------------------------------
-- ۸) خواندن و ذخیره همگام
-- ---------------------------------------------------------------------
-- p_since = null → دریافت کامل؛ در غیر این صورت فقط تغییرات بعد از آن زمان
create or replace function public.app_pull(p_since timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  v_records jsonb;
  v_inbox jsonb;
  v_sent jsonb;
begin
  if c.me is null then raise exception 'کاربر وارد نشده یا غیرفعال است' using errcode = '28000'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'collection', r.collection, 'id', r.id, 'version', r.version,
           'deleted', r.deleted, 'data', app_redact(r, c))), '[]')
    into v_records
    from public.app_records r
   where (p_since is null or r.updated_at > p_since)
     and (p_since is not null or not r.deleted)
     and (r.collection <> 'auditLogs' or r.updated_at > now() - interval '90 days')
     and app_visible(r, c);

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', n.id, 'batchId', n.batch_id, 'kind', n.kind, 'priority', n.priority, 'title', n.title,
           'body', n.body, 'linkTab', n.link_tab, 'studentId', n.student_id, 'unitId', n.unit_id,
           'createdAt', n.created_at, 'readAt', n.read_at, 'senderId', n.sender_id) order by n.created_at desc), '[]')
    into v_inbox
    from (select * from public.app_notifications
           where recipient_id = c.me and (p_since is null or created_at > p_since or read_at > p_since)
           order by created_at desc limit 300) n;

  -- خلاصه اعلان‌های ارسالی خودم (برای رسید خواندن)
  select coalesce(jsonb_agg(b order by b->>'createdAt' desc), '[]') into v_sent from (
    select jsonb_build_object('batchId', batch_id, 'title', min(title), 'body', min(body),
             'createdAt', min(created_at), 'total', count(*), 'read', count(read_at),
             'audience', min(audience::text)::jsonb) b
      from public.app_notifications
     where sender_id = c.me and created_at > now() - interval '180 days'
     group by batch_id
     order by min(created_at) desc limit 100) s;

  return jsonb_build_object('serverTime', now(), 'records', v_records, 'inbox', v_inbox, 'sent', v_sent);
end $$;

-- p_changes: [{collection, id, data (null = حذف), baseVersion (null = رکورد جدید)}]
create or replace function public.app_save_records(p_changes jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  ch jsonb;
  v_coll text; v_id text; v_data jsonb; v_base bigint;
  v_old public.app_records;
  v_new public.app_records;
  s record;
  v_err text;
  v_results jsonb := '[]';
  v_saved public.app_records;
begin
  if c.me is null then raise exception 'کاربر وارد نشده یا غیرفعال است' using errcode = '28000'; end if;
  if jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) > 500 then
    raise exception 'درخواست نامعتبر';
  end if;

  for ch in select * from jsonb_array_elements(p_changes) loop
    v_coll := ch->>'collection'; v_id := ch->>'id';
    v_data := case when jsonb_typeof(ch->'data') = 'object' then ch->'data' else null end;
    v_base := nullif(ch->>'baseVersion', '')::bigint;
    begin
      if v_coll is null or v_id is null or length(v_id) > 200 then raise exception 'شناسه نامعتبر'; end if;

      select * into v_old from public.app_records where collection = v_coll and id = v_id for update;
      if v_old.collection is not null and v_old.version is distinct from v_base and not (v_old.deleted and v_base is null) then
        v_results := v_results || jsonb_build_object('collection', v_coll, 'id', v_id, 'ok', false, 'conflict', true,
          'current', case when app_visible(v_old, c) then jsonb_build_object('version', v_old.version, 'deleted', v_old.deleted, 'data', app_redact(v_old, c)) end);
        continue;
      end if;
      if v_old.collection is null and v_data is null then
        v_results := v_results || jsonb_build_object('collection', v_coll, 'id', v_id, 'ok', true, 'version', null);
        continue;
      end if;

      if v_data is not null then
        s := app_compute_scope(v_coll, v_id, v_data || jsonb_build_object('id', v_id));
        v_new := row(v_coll, v_id, v_data || jsonb_build_object('id', v_id), s.unit_ids, s.class_ids, s.student_ids,
                     s.user_ids, s.coach_ids, s.roles, 0, false, now(), c.me)::public.app_records;
      else
        v_new := null;
      end if;

      v_err := app_check_write(c,
        case when v_old.collection is not null and not v_old.deleted then v_old end,
        v_new);
      -- بازگرداندن رکورد حذف‌شده: محدوده قبلی هم باید متعلق به کاربر باشد
      if v_err is null and v_old.deleted and not app_scope_writable(c, v_old) then
        v_err := 'شما مجاز به این تغییر نیستید';
      end if;
      if v_err is not null then raise exception '%', v_err; end if;

      if v_data is null then
        update public.app_records set deleted = true, data = jsonb_build_object('id', v_id), updated_by = c.me
         where collection = v_coll and id = v_id returning * into v_saved;
        perform app_audit(c, 'حذف', v_coll, v_id, null);
      elsif v_old.collection is null then
        insert into public.app_records(collection, id, data, updated_by)
        values (v_coll, v_id, v_new.data, c.me) returning * into v_saved;
        perform app_audit(c, 'ثبت', v_coll, v_id, coalesce(v_new.data->>'title', v_new.data->>'fullName', ''));
      else
        update public.app_records set data = v_new.data, deleted = false, updated_by = c.me
         where collection = v_coll and id = v_id returning * into v_saved;
        perform app_audit(c, 'ویرایش', v_coll, v_id, coalesce(v_new.data->>'title', v_new.data->>'fullName', ''));
      end if;
      v_results := v_results || jsonb_build_object('collection', v_coll, 'id', v_id, 'ok', true, 'version', v_saved.version);
    exception when others then
      v_results := v_results || jsonb_build_object('collection', v_coll, 'id', v_id, 'ok', false, 'error', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('results', v_results);
end $$;

-- ---------------------------------------------------------------------
-- ۹) عملیات مخصوص دانش‌آموز و ولی
-- ---------------------------------------------------------------------
-- به‌روزرسانی رکورد بدون بررسی مجوز عمومی (فقط از داخل توابع همین فایل)
create or replace function public.app_internal_put(p_coll text, p_id text, p_data jsonb, p_by text) returns bigint
language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  insert into public.app_records(collection, id, data, updated_by) values (p_coll, p_id, p_data, p_by)
  on conflict (collection, id) do update set data = excluded.data, deleted = false, updated_by = excluded.updated_by
  returning version into v;
  return v;
end $$;

create or replace function public.app_submit_assignment(p_assignment_id text, p_content text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  r public.app_records;
  v_name text;
  v_sub jsonb;
begin
  if c.role is distinct from 'student' or c.student is null then raise exception 'فقط دانش‌آموز می‌تواند پاسخ تکلیف ارسال کند'; end if;
  if coalesce(btrim(p_content), '') = '' or length(p_content) > 20000 then raise exception 'متن پاسخ نامعتبر است'; end if;
  select * into r from public.app_records where collection = 'assignments' and id = p_assignment_id and not deleted for update;
  if r.collection is null or not (r.class_ids && c.class_ids) then raise exception 'تکلیف یافت نشد'; end if;
  if exists (select 1 from jsonb_array_elements(coalesce(r.data->'submissions', '[]')) x
             where x->>'studentId' = c.student and x->>'status' = 'graded') then
    raise exception 'این تکلیف نمره‌دهی شده و قابل ارسال دوباره نیست';
  end if;
  select data->>'fullName' into v_name from public.app_records where collection = 'students' and id = c.student;
  v_sub := jsonb_build_object('studentId', c.student, 'studentName', coalesce(v_name, 'دانش‌آموز'),
            'submittedAt', to_char(now() at time zone 'Asia/Tehran', 'YYYY-MM-DD'), 'content', p_content, 'status', 'submitted');
  perform app_internal_put('assignments', r.id, jsonb_set(r.data, '{submissions}',
    coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(r.data->'submissions', '[]')) x where x->>'studentId' <> c.student), '[]') || jsonb_build_array(v_sub)), c.me);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.app_respond_consent(p_consent_id text, p_status text, p_notes text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  r public.app_records;
begin
  if c.role is distinct from 'parent' then raise exception 'فقط ولی می‌تواند به رضایت‌نامه پاسخ دهد'; end if;
  if p_status not in ('approved','rejected') then raise exception 'وضعیت نامعتبر است'; end if;
  select * into r from public.app_records where collection = 'consents' and id = p_consent_id and not deleted for update;
  if r.collection is null or not (r.student_ids && c.student_ids) then raise exception 'رضایت‌نامه یافت نشد'; end if;
  perform app_internal_put('consents', r.id, r.data || jsonb_build_object(
    'status', p_status, 'notes', coalesce(nullif(btrim(p_notes), ''), r.data->>'notes'),
    'respondedAt', to_char(now() at time zone 'Asia/Tehran', 'YYYY-MM-DD HH24:MI')), c.me);
  perform app_audit(c, 'پاسخ ولی به رضایت‌نامه', 'consents', r.id, p_status);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.app_add_fee_payment(p_fee_id text, p_payment jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  r public.app_records;
  v_amount numeric := nullif(p_payment->>'amount', '')::numeric;
  v_paid numeric;
  v_file text := p_payment->>'receiptFileId';
  v_pay jsonb;
begin
  if c.role is distinct from 'parent' then raise exception 'این مسیر فقط برای ولی است'; end if;
  select * into r from public.app_records where collection = 'studentFees' and id = p_fee_id and not deleted for update;
  if r.collection is null or not (r.student_ids && c.student_ids) then raise exception 'مورد یافت نشد'; end if;
  if v_amount is null or v_amount <= 0 then raise exception 'مبلغ پرداخت باید بزرگ‌تر از صفر باشد'; end if;
  if v_file is null or not exists (select 1 from public.app_files where id = v_file and owner_id = c.me and purpose = 'receipt') then
    raise exception 'برای ثبت پرداخت، تصویر یا PDF فیش واریزی الزامی است';
  end if;
  select coalesce(sum((p->>'amount')::numeric), 0) into v_paid
    from jsonb_array_elements(coalesce(r.data->'payments', '[]')) p where coalesce(p->>'status', 'confirmed') <> 'rejected';
  if v_paid + v_amount > (r.data->>'amount')::numeric then raise exception 'مبلغ پرداخت از باقی‌مانده بیشتر است'; end if;
  v_pay := jsonb_build_object('id', 'pay_' || replace(gen_random_uuid()::text, '-', ''), 'amount', v_amount,
    'date', coalesce(p_payment->>'date', to_char(now() at time zone 'Asia/Tehran', 'YYYY-MM-DD')),
    'method', p_payment->>'method', 'receiptNumber', p_payment->>'receiptNumber', 'receiptFileId', v_file,
    'note', p_payment->>'note', 'status', 'pending');
  perform app_internal_put('studentFees', r.id, jsonb_set(r.data, '{payments}', coalesce(r.data->'payments', '[]') || jsonb_build_array(v_pay)), c.me);
  perform app_audit(c, 'ثبت فیش پرداخت توسط ولی', 'studentFees', r.id, v_amount::text);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.app_update_student_health(p_student_id text, p_health jsonb, p_parent_email text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  r public.app_records;
  v jsonb;
begin
  if c.role is distinct from 'parent' then raise exception 'این مسیر فقط برای ولی است'; end if;
  select * into r from public.app_records where collection = 'students' and id = p_student_id and not deleted for update;
  if r.collection is null or not (p_student_id = any(c.student_ids)) then raise exception 'دانش‌آموز یافت نشد'; end if;
  if jsonb_typeof(p_health) <> 'object' then raise exception 'اطلاعات نامعتبر است'; end if;
  v := jsonb_set(r.data, '{health}', p_health || jsonb_build_object('updatedAt', to_char(now() at time zone 'Asia/Tehran', 'YYYY-MM-DD')));
  if p_parent_email is not null then
    v := case when btrim(p_parent_email) = '' then v - 'parentEmail' else v || jsonb_build_object('parentEmail', btrim(p_parent_email)) end;
  end if;
  perform app_internal_put('students', r.id, v, c.me);
  perform app_audit(c, 'ویرایش اطلاعات سلامت توسط ولی', 'students', r.id, null);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.app_submit_survey(p_target_type text, p_target_id text, p_ratings jsonb,
  p_strengths text default null, p_suggestions text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  t public.app_records;
  v_existing public.app_records;
  v_id text;
  v_name text; v_unit_name text;
  k text;
begin
  if c.role not in ('coach','unit_manager') then raise exception 'ثبت نظرسنجی فقط برای مربیان و مدیران واحدها ممکن است'; end if;
  foreach k in array array['content','organization','usefulness','overall'] loop
    if not (p_ratings ? k) or (p_ratings->>k)::int not between 1 and 5 then raise exception 'به همه پرسش‌ها امتیاز ۱ تا ۵ بدهید'; end if;
  end loop;
  if p_target_type = 'workshop' then
    select * into t from public.app_records where collection = 'workshops' and id = p_target_id and not deleted;
    if t.collection is null then raise exception 'کارگاه یافت نشد'; end if;
    if t.data->>'status' <> 'completed' then raise exception 'نظرسنجی پس از برگزاری کارگاه فعال می‌شود'; end if;
  elsif p_target_type = 'meeting' then
    select * into t from public.app_records where collection = 'staffMeetings' and id = p_target_id and not deleted;
    if t.collection is null then raise exception 'جلسه یافت نشد'; end if;
    if t.data->>'organizerRole' <> 'branch_lead' then raise exception 'نظرسنجی فقط برای جلسات شاخه دانش‌آموزی است'; end if;
    if t.data->>'status' <> 'conducted' then raise exception 'نظرسنجی پس از برگزاری جلسه فعال می‌شود'; end if;
  else
    raise exception 'نوع نظرسنجی نامعتبر است';
  end if;
  if not exists (select 1 from jsonb_array_elements(coalesce(t.data->'attendees', '[]')) a
                 where a->>'userId' = c.me and coalesce(a->>'attended', 'null') <> 'false') then
    raise exception 'فقط شرکت‌کنندگان می‌توانند نظر بدهند';
  end if;
  select * into v_existing from public.app_records
   where collection = 'surveyResponses' and data->>'targetId' = p_target_id and data->>'targetType' = p_target_type
     and data->>'respondentId' = c.me and not deleted;
  v_id := coalesce(v_existing.id, 'srv_' || replace(gen_random_uuid()::text, '-', ''));
  select full_name, unit_name into v_name, v_unit_name from public.app_users where id = c.me;
  perform app_internal_put('surveyResponses', v_id, jsonb_build_object(
    'id', v_id, 'targetType', p_target_type, 'targetId', p_target_id, 'targetTitle', t.data->>'title',
    'respondentId', c.me, 'respondentName', v_name, 'respondentRole', c.role, 'unitId', c.unit, 'unitName', v_unit_name,
    'ratings', p_ratings, 'strengths', nullif(btrim(p_strengths), ''), 'suggestions', nullif(btrim(p_suggestions), ''),
    'createdAt', coalesce((v_existing.data->>'createdAt')::bigint, (extract(epoch from now()) * 1000)::bigint),
    'updatedAt', (extract(epoch from now()) * 1000)::bigint), c.me);
  return jsonb_build_object('ok', true, 'updated', v_existing.collection is not null);
end $$;

-- گیرندگان مجاز پیام مستقیم (همان قوانین صفحه پیام‌ها)
create or replace function public.app_can_message(c public.app_ctx, p_to text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare t public.app_users%rowtype;
begin
  select * into t from public.app_users where id = p_to and status = 'active';
  if not found or t.id = c.me then return false; end if;
  case c.role
    when 'parent' then
      return (t.role = 'unit_manager' and t.unit_id = any(c.units))
          or (t.role = 'coach' and exists (select 1 from public.app_records r where r.collection = 'classes' and not r.deleted
                                            and r.id = any(c.class_ids) and r.coach_ids @> app_one(t.coach_id)));
    when 'coach' then
      return (t.role = 'unit_manager' and t.unit_id = any(c.units))
          or (t.role = 'parent' and exists (select 1 from public.app_records r where r.collection = 'students' and not r.deleted
                                            and r.id = any(c.student_ids) and r.data->>'parentId' = t.parent_id));
    when 'unit_manager' then
      return t.role = 'branch_lead'
          or (t.role = 'coach' and (t.unit_id = c.unit or exists (select 1 from public.app_records r where r.collection = 'coaches'
                                    and r.id = t.coach_id and r.unit_ids @> app_one(c.unit))))
          or (t.role = 'parent' and exists (select 1 from public.app_records r where r.collection = 'students' and not r.deleted
                                            and r.unit_ids @> app_one(c.unit) and r.data->>'parentId' = t.parent_id));
    when 'branch_lead' then return t.role = 'unit_manager';
    when 'system_admin' then return true;
    else return false;
  end case;
end $$;

create or replace function public.app_send_message(p_to text, p_subject text, p_body text,
  p_about_student text default null, p_thread text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  v_id text := 'msg_' || replace(gen_random_uuid()::text, '-', '');
  me public.app_users%rowtype; t public.app_users%rowtype;
begin
  if c.me is null then raise exception 'کاربر وارد نشده یا غیرفعال است'; end if;
  if coalesce(btrim(p_body), '') = '' or length(p_body) > 10000 then raise exception 'متن پیام را بنویسید'; end if;
  if not app_can_message(c, p_to) then raise exception 'ارسال پیام به این کاربر مجاز نیست'; end if;
  select * into me from public.app_users where id = c.me;
  select * into t from public.app_users where id = p_to;
  perform app_internal_put('messages', v_id, jsonb_build_object(
    'id', v_id, 'threadId', coalesce(nullif(p_thread, ''), v_id), 'fromUserId', me.id, 'fromName', me.full_name,
    'fromRole', me.role, 'toUserId', t.id, 'toName', t.full_name,
    'subject', coalesce(nullif(btrim(p_subject), ''), 'بدون موضوع'), 'body', btrim(p_body),
    'aboutStudentId', nullif(p_about_student, ''), 'sentAt', (extract(epoch from now()) * 1000)::bigint), c.me);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.app_mark_message_read(p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare c public.app_ctx := app_current_ctx(); r public.app_records;
begin
  select * into r from public.app_records where collection = 'messages' and id = p_id and not deleted for update;
  if r.collection is null or r.data->>'toUserId' is distinct from c.me or r.data ? 'readAt' then return; end if;
  perform app_internal_put('messages', r.id, r.data || jsonb_build_object('readAt', (extract(epoch from now()) * 1000)::bigint), c.me);
end $$;

-- ---------------------------------------------------------------------
-- ۱۰) اعلان‌ها
-- ---------------------------------------------------------------------
-- ارسال اعلان با کنترل دامنه:
--   مدیر کل/معاونت/شاخه → مدیران، مربیان، دانش‌آموزان، اولیا؛ کل شبکه یا یک واحد
--   مدیر واحد → مربیان، دانش‌آموزان، اولیای واحد خودش (یا کلاس‌های مشخص از واحدش)
--   مربی → دانش‌آموزان و اولیای کلاس‌های خودش
create or replace function public.app_send_notification(
  p_title text, p_body text, p_roles text[],
  p_unit text default null, p_class_ids text[] default null,
  p_priority text default 'normal', p_link_tab text default null, p_kind text default 'broadcast'
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  v_unit text := nullif(p_unit, '');
  v_classes text[] := case when cardinality(p_class_ids) > 0 then p_class_ids end;
  v_allowed text[];
  v_batch uuid := gen_random_uuid();
  v_students text[];
  v_count integer;
begin
  if c.me is null then raise exception 'کاربر وارد نشده یا غیرفعال است'; end if;
  if coalesce(btrim(p_title), '') = '' or coalesce(btrim(p_body), '') = '' then raise exception 'عنوان و متن اعلان الزامی است'; end if;
  if length(p_title) > 200 or length(p_body) > 5000 then raise exception 'عنوان یا متن اعلان بیش از حد طولانی است'; end if;
  if p_roles is null or cardinality(p_roles) = 0 then raise exception 'حداقل یک گروه مخاطب انتخاب کنید'; end if;
  if p_priority not in ('urgent','normal','info') then raise exception 'اولویت نامعتبر است'; end if;
  if p_kind not in ('broadcast','exam','financial','inspection') then raise exception 'نوع اعلان نامعتبر است'; end if;

  if c.role in ('system_admin','social_deputy','branch_lead') then
    v_allowed := array['unit_manager','coach','student','parent'];
  elsif c.role = 'unit_manager' then
    v_allowed := array['coach','student','parent'];
    if v_unit is not null and v_unit is distinct from c.unit then raise exception 'مدیر واحد فقط برای واحد خودش اعلان می‌فرستد'; end if;
    v_unit := c.unit;
  elsif c.role = 'coach' then
    v_allowed := array['student','parent'];
    v_unit := null;
    if v_classes is null then v_classes := c.class_ids;
    elsif not (v_classes <@ c.class_ids) then raise exception 'مربی فقط برای کلاس‌های خودش اعلان می‌فرستد'; end if;
    if cardinality(v_classes) = 0 then raise exception 'کلاسی برای ارسال اعلان ندارید'; end if;
  else
    raise exception 'شما مجاز به ارسال اعلان نیستید';
  end if;
  if not (p_roles <@ v_allowed) then raise exception 'گروه مخاطب انتخاب‌شده برای نقش شما مجاز نیست'; end if;
  if v_classes is not null and v_unit is not null and exists (
       select 1 from public.app_records where collection = 'classes' and id = any(v_classes) and not (unit_ids @> array[v_unit])) then
    raise exception 'کلاس انتخاب‌شده متعلق به این واحد نیست';
  end if;

  -- دانش‌آموزان هدف
  select coalesce(array_agg(id), '{}') into v_students from public.app_records
   where collection = 'students' and not deleted and coalesce(data->>'status', 'active') = 'active'
     and (v_unit is null or unit_ids @> array[v_unit])
     and (v_classes is null or class_ids && v_classes);

  insert into public.app_notifications(batch_id, recipient_id, sender_id, kind, priority, title, body, link_tab, unit_id, audience)
  select distinct on (u.id) v_batch, u.id, c.me, p_kind, p_priority, btrim(p_title), btrim(p_body), p_link_tab, v_unit,
         jsonb_build_object('roles', p_roles, 'unitId', v_unit, 'classIds', v_classes)
    from public.app_users u
   where u.status = 'active' and u.id <> c.me and (
         ('unit_manager' = any(p_roles) and u.role = 'unit_manager' and (v_unit is null or u.unit_id = v_unit))
      or ('coach' = any(p_roles) and u.role = 'coach' and (
             (v_classes is not null and exists (select 1 from public.app_records r where r.collection = 'classes' and not r.deleted
                                                 and r.id = any(v_classes) and r.coach_ids @> app_one(u.coach_id)))
          or (v_classes is null and (v_unit is null or u.unit_id = v_unit or exists (
                select 1 from public.app_records r where r.collection = 'coaches' and r.id = u.coach_id and r.unit_ids @> array[v_unit]))))
         )
      or ('student' = any(p_roles) and u.role = 'student' and u.student_id = any(v_students))
      or ('parent' = any(p_roles) and u.role = 'parent' and exists (
             select 1 from public.app_records r where r.collection = 'students' and r.id = any(v_students) and r.data->>'parentId' = u.parent_id))
   )
   order by u.id;
  get diagnostics v_count = row_count;
  perform app_audit(c, 'ارسال اعلان', 'notifications', v_batch::text, btrim(p_title) || ' (' || v_count || ' گیرنده)');
  return jsonb_build_object('batchId', v_batch, 'recipients', v_count);
end $$;

-- یادآوری رضایت‌نامه فقط برای ولی همان دانش‌آموز
create or replace function public.app_notify_consent_parent(p_consent_id text, p_reminder boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  r public.app_records;
  v_parent text;
  v_count integer;
begin
  select * into r from public.app_records where collection = 'consents' and id = p_consent_id and not deleted;
  if r.collection is null or not (c.role = 'system_admin' or (c.role = 'unit_manager' and r.unit_ids <@ c.units and r.unit_ids <> '{}')) then
    raise exception 'فقط مدیر همان واحد مجاز به ارسال یادآوری است';
  end if;
  select data->>'parentId' into v_parent from public.app_records where collection = 'students' and id = r.data->>'studentId';
  insert into public.app_notifications(batch_id, recipient_id, sender_id, kind, priority, title, body, link_tab, unit_id, student_id)
  select gen_random_uuid(), u.id, c.me, 'consent_request', 'urgent',
         case when p_reminder then 'یادآوری رضایت‌نامه ' else 'رضایت‌نامه ' end || coalesce(r.data->>'eventTitle', 'اردو'),
         'ولی محترم دانش‌آموز ' || coalesce(r.data->>'studentName', '') || '، لطفاً نظر خود را درباره شرکت فرزندتان در سامانه ثبت کنید.',
         'events', r.unit_ids[1], r.data->>'studentId'
    from public.app_users u where u.role = 'parent' and u.status = 'active' and u.parent_id = v_parent;
  get diagnostics v_count = row_count;
  return jsonb_build_object('recipients', v_count);
end $$;

-- رضایت‌نامه تازه → اعلان خودکار به ولی همان دانش‌آموز
create or replace function public.app_records_after_consent() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_parent text;
begin
  if tg_op = 'INSERT' and not new.deleted and coalesce(new.data->>'status', 'pending') = 'pending' then
    select data->>'parentId' into v_parent from public.app_records where collection = 'students' and id = new.data->>'studentId';
    insert into public.app_notifications(batch_id, recipient_id, sender_id, kind, priority, title, body, link_tab, unit_id, student_id)
    select gen_random_uuid(), u.id, new.updated_by, 'consent_request', 'urgent',
           'رضایت‌نامه ' || coalesce(new.data->>'eventTitle', 'اردو') || ' در انتظار پاسخ شما',
           'ولی محترم، رضایت‌نامه شرکت فرزندتان (' || coalesce(new.data->>'studentName', '') || ') صادر شد و منتظر تأیید یا عدم تأیید شماست.',
           'events', new.unit_ids[1], new.data->>'studentId'
      from public.app_users u where u.role = 'parent' and u.status = 'active' and u.parent_id = v_parent;
  end if;
  return null;
end $$;
drop trigger if exists trg_app_records_after_consent on public.app_records;
create trigger trg_app_records_after_consent after insert on public.app_records
  for each row when (new.collection = 'consents') execute function public.app_records_after_consent();

-- هشدار خودکار عبور از سقف غیبت (بیش از ۳ غیبت غیرموجه):
-- فقط برای ولی همان دانش‌آموز، مربیان کلاس‌های او و مدیر همان واحد.
create or replace function public.app_records_after_attendance() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
  st public.app_records;
  v_batch uuid := gen_random_uuid();
  v_name text;
begin
  if new.deleted or new.data->>'status' <> 'absent' then return null; end if;
  perform pg_advisory_xact_lock(hashtext('absence_alert:' || (new.data->>'studentId')));
  select count(*) into v_count from public.app_records
   where collection = 'attendance' and not deleted and data->>'studentId' = new.data->>'studentId' and data->>'status' = 'absent';
  if v_count <= 3 or exists (select 1 from public.app_notifications where kind = 'absence_alert' and student_id = new.data->>'studentId') then
    return null;
  end if;
  select * into st from public.app_records where collection = 'students' and id = new.data->>'studentId';
  v_name := coalesce(st.data->>'fullName', 'دانش‌آموز');
  insert into public.app_notifications(batch_id, recipient_id, sender_id, kind, priority, title, body, link_tab, unit_id, student_id)
  select distinct on (x.uid) v_batch, x.uid, null, 'absence_alert', 'urgent',
         'هشدار عبور از سقف غیبت: ' || v_name,
         'دانش‌آموز ' || v_name || ' به ' || v_count || ' جلسه غیبت غیرموجه رسیده است. هماهنگی با ولی لازم است.',
         x.tab, st.unit_ids[1], st.id
    from (
      select u.id as uid, 'attendance'::text as tab from public.app_users u
       where u.role = 'parent' and u.status = 'active' and u.parent_id = st.data->>'parentId'
      union all
      select u.id, 'early_warning' from public.app_users u
       where u.role = 'coach' and u.status = 'active' and exists (
             select 1 from public.app_records cl where cl.collection = 'classes' and not cl.deleted
                and cl.id = any(st.class_ids) and cl.coach_ids @> app_one(u.coach_id))
      union all
      select u.id, 'early_warning' from public.app_users u
       where u.role = 'unit_manager' and u.status = 'active' and u.unit_id = any(st.unit_ids)
    ) x
   order by x.uid;
  return null;
end $$;
drop trigger if exists trg_app_records_after_attendance on public.app_records;
create trigger trg_app_records_after_attendance after insert or update on public.app_records
  for each row when (new.collection = 'attendance') execute function public.app_records_after_attendance();

create or replace function public.app_mark_notification_read(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.app_notifications set read_at = coalesce(read_at, now())
   where id = p_id and recipient_id = (app_current_ctx()).me
$$;

create or replace function public.app_mark_all_notifications_read() returns void
language sql security definer set search_path = public as $$
  update public.app_notifications set read_at = now()
   where recipient_id = (app_current_ctx()).me and read_at is null
$$;

-- رسید خواندن یک اعلان (فقط برای فرستنده)
create or replace function public.app_notification_receipts(p_batch uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('userId', u.id, 'name', u.full_name, 'role', u.role,
                   'unitName', u.unit_name, 'readAt', n.read_at) order by n.read_at nulls last, u.full_name), '[]')
    from public.app_notifications n join public.app_users u on u.id = n.recipient_id
   where n.batch_id = p_batch and n.sender_id = (app_current_ctx()).me
$$;

-- ---------------------------------------------------------------------
-- ۱۱) کاربران
-- ---------------------------------------------------------------------
-- سطح نمایش: 2 = کامل (کد ملی، تلفن)، 1 = فقط اطلاعات تماس، 0 = فقط نام و نقش
create or replace function public.app_user_json(u public.app_users, p_level int) returns jsonb
language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', u.id, 'role', u.role, 'fullName', u.full_name, 'name', u.full_name, 'avatar', u.avatar,
    'unitId', u.unit_id, 'unitName', u.unit_name, 'studentId', u.student_id, 'parentId', u.parent_id,
    'coachId', u.coach_id, 'status', u.status, 'createdAt', u.created_at,
    'username', case when p_level >= 2 then u.national_id end,
    'nationalId', case when p_level >= 2 then coalesce(u.national_id, '') else '' end,
    'phone', case when p_level >= 1 then coalesce(u.phone, '') else '' end,
    'email', case when p_level >= 1 then u.email end))
$$;

create or replace function public.app_me() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u public.app_users%rowtype;
begin
  select * into u from public.app_users where auth_id = auth.uid();
  if not found then return null; end if;
  return app_user_json(u, 2) || jsonb_build_object('mustChangePassword', u.must_change_password, 'prefs', coalesce(u.prefs, '{}'::jsonb));
end $$;

-- ذخیره تنظیمات شخصی خود کاربر (فقط ردیف خودش؛ فقط کلیدهای مجاز؛ حجم محدود)
create or replace function public.app_set_my_prefs(p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.app_ctx := app_current_ctx(); v jsonb; k text;
begin
  if c.me is null then raise exception 'کاربر وارد نشده یا غیرفعال است'; end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then raise exception 'تنظیمات نامعتبر است'; end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k not in ('desk', 'theme') then raise exception 'کلید تنظیمات مجاز نیست: %', k; end if;
  end loop;
  select coalesce(prefs, '{}'::jsonb) || p_patch into v from public.app_users where id = c.me;
  if length(v::text) > 20000 then raise exception 'تنظیمات بیش از حد بزرگ است'; end if;
  update public.app_users set prefs = v, updated_at = now() where id = c.me;
  return v;
end $$;

-- کاربرانی که کاربر فعلی می‌تواند ببیند (بدون رمز عبور)
create or replace function public.app_list_users() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.app_ctx := app_current_ctx();
begin
  if c.me is null then raise exception 'کاربر وارد نشده یا غیرفعال است'; end if;
  return coalesce((
    select jsonb_agg(app_user_json(u, case
             when u.id = c.me or c.role in ('system_admin','social_deputy','branch_lead') then 2
             when c.role = 'unit_manager' and (u.unit_id = c.unit or u.role = 'parent') then 2
             when u.role in ('unit_manager','coach','branch_lead','social_deputy') then 1
             when c.role = 'coach' and u.role = 'parent' then 1
             else 0 end))
      from public.app_users u
     where u.id = c.me
        or c.role = 'system_admin'
        or (c.role in ('social_deputy','branch_lead'))
        or (c.role = 'unit_manager' and (
              u.unit_id = c.unit
              or u.role in ('branch_lead','social_deputy')
              or (u.role = 'coach' and exists (select 1 from public.app_records r where r.collection = 'coaches' and r.id = u.coach_id and r.unit_ids @> app_one(c.unit)))
              or (u.role = 'parent' and exists (select 1 from public.app_records r where r.collection = 'students' and not r.deleted
                                                 and r.unit_ids @> app_one(c.unit) and r.data->>'parentId' = u.parent_id))))
        or (c.role = 'coach' and (
              (u.role = 'unit_manager' and u.unit_id = any(c.units))
              or (u.role = 'student' and u.student_id = any(c.student_ids))
              or (u.role = 'parent' and exists (select 1 from public.app_records r where r.collection = 'students'
                                                 and r.id = any(c.student_ids) and r.data->>'parentId' = u.parent_id))))
        or (c.role in ('student','parent') and (
              (u.role = 'unit_manager' and u.unit_id = any(c.units))
              or (u.role = 'coach' and exists (select 1 from public.app_records r where r.collection = 'classes' and not r.deleted
                                                and r.id = any(c.class_ids) and r.coach_ids @> app_one(u.coach_id)))
              or (u.role = 'student' and u.student_id = any(c.student_ids))
              or (u.role = 'parent' and exists (select 1 from public.app_records r where r.collection = 'students'
                                                 and r.id = any(c.student_ids) and r.data->>'parentId' = u.parent_id))))
  ), '[]');
end $$;

create or replace function public.app_update_own_profile(p_avatar text default null, p_phone text default null, p_email text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.app_ctx := app_current_ctx(); u public.app_users%rowtype;
begin
  if c.me is null then raise exception 'کاربر وارد نشده یا غیرفعال است'; end if;
  if p_avatar is not null and length(p_avatar) > 400000 then raise exception 'تصویر پروفایل بیش از حد بزرگ است'; end if;
  if p_phone is not null and p_phone <> '' and p_phone !~ '^09[0-9]{9}$' then raise exception 'شماره همراه معتبر نیست'; end if;
  update public.app_users set
    avatar = case when p_avatar is null then avatar else nullif(p_avatar, '') end,
    phone = case when p_phone is null then phone else nullif(p_phone, '') end,
    email = case when p_email is null then email else nullif(btrim(p_email), '') end,
    updated_at = now()
   where id = c.me returning * into u;
  return app_user_json(u, 2) || jsonb_build_object('mustChangePassword', u.must_change_password);
end $$;

-- پس از تغییر رمز با Supabase Auth، پرچم «رمز موقت» برداشته می‌شود
create or replace function public.app_password_changed() returns void
language sql security definer set search_path = public as $$
  update public.app_users set must_change_password = false, updated_at = now() where auth_id = auth.uid()
$$;

-- آیا کاربر فعلی اجازه مدیریت حساب هدف را دارد؟ (برای تابع سمت سرور admin-users)
create or replace function public.app_can_manage_account(p_target_role text, p_target_unit text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare c public.app_ctx := app_current_ctx();
begin
  if c.me is null then return false; end if;
  if c.role = 'system_admin' then return true; end if;
  -- معاونت اجتماعی: تعیین مسئول شاخه دانش‌آموزی و مدیران واحد؛ مسئول شاخه: مدیران واحد
  if c.role = 'social_deputy' then return p_target_role in ('branch_lead','unit_manager'); end if;
  if c.role = 'branch_lead' then return p_target_role = 'unit_manager'; end if;
  if c.role = 'unit_manager' then
    return p_target_role in ('coach','student','parent') and p_target_unit is not distinct from c.unit;
  end if;
  return false;
end $$;

-- ---------------------------------------------------------------------
-- ۱۲) فایل‌ها
-- ---------------------------------------------------------------------
create or replace function public.app_register_file(p_purpose text, p_unit text default null, p_student text default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  v_id text := 'f_' || replace(gen_random_uuid()::text, '-', '');
begin
  if c.me is null then raise exception 'کاربر وارد نشده یا غیرفعال است'; end if;
  if p_purpose = 'library' then
    if not (c.role = 'system_admin'
            or (nullif(p_unit, '') is null and c.role in ('social_deputy','branch_lead'))
            or (c.role = 'unit_manager' and p_unit = c.unit)) then
      raise exception 'شما مجاز به بارگذاری فایل در کتابخانه نیستید';
    end if;
  elsif p_purpose = 'receipt' then
    if not ((c.role = 'parent' and p_student = any(c.student_ids))
            or (c.role = 'unit_manager' and app_student_units(p_student) @> app_one(c.unit))) then
      raise exception 'شما مجاز به بارگذاری فیش برای این دانش‌آموز نیستید';
    end if;
  else
    raise exception 'نوع فایل نامعتبر است';
  end if;
  insert into public.app_files(id, owner_id, purpose, unit_id, student_id) values (v_id, c.me, p_purpose, nullif(p_unit, ''), nullif(p_student, ''));
  return v_id;
end $$;

-- دسترسی خواندن فایل: صاحب فایل، یا کسی که رکورد ارجاع‌دهنده به فایل را می‌بیند
create or replace function public.app_can_read_file(p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  c public.app_ctx := app_current_ctx();
  f public.app_files%rowtype;
begin
  if c.me is null then return false; end if;
  select * into f from public.app_files where id = p_name;
  if not found then return false; end if;
  if f.owner_id = c.me then return true; end if;
  if f.purpose = 'library' then
    return exists (select 1 from public.app_records r where r.collection = 'library' and not r.deleted
                    and r.data->>'fileId' = f.id and app_visible(r, c));
  end if;
  return exists (select 1 from public.app_records r where r.collection = 'studentFees' and not r.deleted
                  and r.student_ids @> app_one(f.student_id)
                  and r.data->'payments' @> jsonb_build_array(jsonb_build_object('receiptFileId', f.id))
                  and app_visible(r, c));
end $$;

create or replace function public.app_can_upload_file(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_files where id = p_name and owner_id = (app_current_ctx()).me)
$$;

-- فهرست واحدهای فعال برای فرم ثبت‌نام عمومی (بدون ورود): فقط نام واحد و تنظیم شهریه ثبت‌نام
create or replace function public.app_public_units() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'id', id, 'title', data->>'title', 'type', 'unit', 'active', true, 'parentId', data->>'parentId',
           'registrationFee', case when coalesce((data#>>'{registrationFee,enabled}')::boolean, false)
                                   then data->'registrationFee' end
         )) order by data->>'title'), '[]')
    from public.app_records
   where collection = 'orgNodes' and not deleted and data->>'type' = 'unit' and coalesce((data->>'active')::boolean, true)
$$;

-- ---------------------------------------------------------------------
-- ۱۳) دسترسی به توابع
-- ---------------------------------------------------------------------
do $$
declare f record;
begin
  -- همه توابع app_* ابتدا از دسترس عموم خارج می‌شوند
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'app\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

-- توابع سمت سرور (Edge Functions) با نقش service_role کار می‌کنند
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant all on public.app_users, public.app_records, public.app_notifications, public.app_files, public.app_password_otps to service_role;
  end if;
end $$;

grant execute on function public.app_pull(timestamptz) to authenticated;
grant execute on function public.app_save_records(jsonb) to authenticated;
grant execute on function public.app_submit_assignment(text, text) to authenticated;
grant execute on function public.app_respond_consent(text, text, text) to authenticated;
grant execute on function public.app_add_fee_payment(text, jsonb) to authenticated;
grant execute on function public.app_update_student_health(text, jsonb, text) to authenticated;
grant execute on function public.app_submit_survey(text, text, jsonb, text, text) to authenticated;
grant execute on function public.app_send_message(text, text, text, text, text) to authenticated;
grant execute on function public.app_mark_message_read(text) to authenticated;
grant execute on function public.app_send_notification(text, text, text[], text, text[], text, text, text) to authenticated;
grant execute on function public.app_notify_consent_parent(text, boolean) to authenticated;
grant execute on function public.app_mark_notification_read(uuid) to authenticated;
grant execute on function public.app_mark_all_notifications_read() to authenticated;
grant execute on function public.app_notification_receipts(uuid) to authenticated;
grant execute on function public.app_me() to authenticated;
grant execute on function public.app_set_my_prefs(jsonb) to authenticated;
grant execute on function public.app_list_users() to authenticated;
grant execute on function public.app_update_own_profile(text, text, text) to authenticated;
grant execute on function public.app_password_changed() to authenticated;
grant execute on function public.app_can_manage_account(text, text) to authenticated;
grant execute on function public.app_register_file(text, text, text) to authenticated;
grant execute on function public.app_can_read_file(text) to authenticated;
grant execute on function public.app_can_upload_file(text) to authenticated;
grant execute on function public.app_public_units() to anon, authenticated;

-- توابع کمکی هم مسیر جست‌وجوی ثابت داشته باشند (پیشنهاد امنیتی Supabase)
alter function public.app_jarr(jsonb) set search_path = public;
alter function public.app_one(text) set search_path = public;
alter function public.app_filter_ids(jsonb, text[]) set search_path = public;
alter function public.app_filter_by_student(jsonb, text[]) set search_path = public;
alter function public.app_visible(public.app_records, public.app_ctx) set search_path = public;
alter function public.app_redact(public.app_records, public.app_ctx) set search_path = public;
alter function public.app_scope_writable(public.app_ctx, public.app_records) set search_path = public;
alter function public.app_user_json(public.app_users, int) set search_path = public;
