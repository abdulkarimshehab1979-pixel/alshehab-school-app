-- قاعدة بيانات النظام المدرسي الذكي - Supabase / PostgreSQL
-- نفّذ الملف كاملاً في SQL Editor داخل مشروع Supabase جديد.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null check (role in ('admin','school_manager')),
  school_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  stage text,
  area text,
  manager_name text,
  address text,
  phone text,
  created_at timestamptz not null default now()
);

alter table public.profiles drop constraint if exists profiles_school_id_fkey;
alter table public.profiles add constraint profiles_school_id_fkey
  foreign key (school_id) references public.schools(id) on delete set null;

create table if not exists public.school_classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  grade text not null,
  section text not null,
  boys integer not null default 0 check (boys >= 0),
  girls integer not null default 0 check (girls >= 0),
  notes text,
  created_at timestamptz not null default now(),
  unique (school_id, grade, section)
);

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  full_name text not null,
  category text not null check (category in ('إداري','تدريسي','خدمي')),
  job_title text,
  specialty text,
  qualification text,
  hours numeric(7,2) not null default 0 check (hours >= 0),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.school_notes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id) on delete cascade,
  note_date date not null default current_date,
  title text,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_classes_school on public.school_classes(school_id);
create index if not exists idx_staff_school on public.staff(school_id);
create index if not exists idx_notes_school on public.school_notes(school_id);

-- دوال صلاحيات آمنة لتجنب إعادة استدعاء سياسات profiles بشكل دائري.
create or replace function public.my_role()
returns text language sql stable security definer set search_path=public
as $$ select role from public.profiles where id=auth.uid() $$;

create or replace function public.my_school_id()
returns uuid language sql stable security definer set search_path=public
as $$ select school_id from public.profiles where id=auth.uid() $$;

alter table public.profiles enable row level security;
alter table public.schools enable row level security;
alter table public.school_classes enable row level security;
alter table public.staff enable row level security;
alter table public.school_notes enable row level security;

-- المستخدم يرى ملفه الشخصي. المشرف العام يدير ملفات الصلاحيات.
create policy "profile read self or admin" on public.profiles for select
using (id=auth.uid() or public.my_role()='admin');
create policy "admin manages profiles" on public.profiles for all
using (public.my_role()='admin') with check (public.my_role()='admin');

-- المشرف العام يرى ويدير كل المدارس؛ مدير المدرسة يرى مدرسته فقط.
create policy "school scoped access" on public.schools for select
using (public.my_role()='admin' or id=public.my_school_id());
create policy "admin manages schools" on public.schools for all
using (public.my_role()='admin') with check (public.my_role()='admin');

create policy "classes scoped access" on public.school_classes for select
using (public.my_role()='admin' or school_id=public.my_school_id());
create policy "classes scoped write" on public.school_classes for all
using (public.my_role()='admin' or school_id=public.my_school_id())
with check (public.my_role()='admin' or school_id=public.my_school_id());

create policy "staff scoped access" on public.staff for select
using (public.my_role()='admin' or school_id=public.my_school_id());
create policy "staff scoped write" on public.staff for all
using (public.my_role()='admin' or school_id=public.my_school_id())
with check (public.my_role()='admin' or school_id=public.my_school_id());

create policy "notes scoped access" on public.school_notes for select
using (public.my_role()='admin' or school_id=public.my_school_id());
create policy "notes scoped write" on public.school_notes for all
using (public.my_role()='admin' or school_id=public.my_school_id())
with check (public.my_role()='admin' or school_id=public.my_school_id());

-- إنشاء أول مشرف عام:
-- 1) أنشئ المستخدم من Authentication > Users > Add user.
-- 2) انسخ UUID الخاص به ثم نفّذ الاستعلام التالي بعد تعديل القيم:
-- insert into public.profiles(id, full_name, role)
-- values ('PUT-AUTH-USER-UUID-HERE', 'مدير النظام', 'admin');
--
-- إضافة مدير مدرسة بعد إنشاء المدرسة:
-- insert into public.profiles(id, full_name, role, school_id)
-- values ('AUTH-USER-UUID', 'اسم مدير المدرسة', 'school_manager', 'SCHOOL-UUID');
--
-- لا تضع مفتاح service_role في ملفات الواجهة أو ترسله لأي شخص.
