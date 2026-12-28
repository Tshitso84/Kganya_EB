-- Kganya-Edu-Bridge Supabase Schema + Row-Level Security (RLS) + RPCs
-- Paste and run this entire script once in the Supabase SQL Editor.

create extension if not exists pgcrypto;

-- 1. Tables
create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 160),
  slug text not null unique,
  type text not null check (type in ('public', 'model_c', 'private')),
  quintile integer check (quintile is null or quintile between 1 and 5),
  emis_number text,
  dbe_number text,
  region text not null,
  province text not null,
  address text,
  phone text,
  email text,
  is_giver boolean not null default true,
  is_receiver boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  first_name text not null default 'Member',
  last_name text not null default '',
  role text not null default 'student' check (role in ('admin', 'teacher', 'student', 'parent')),
  school_id uuid references public.schools(id) on delete set null,
  phone text,
  sace_number text,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  creator_id uuid references public.users(id) on delete set null,
  title text not null check (char_length(trim(title)) between 2 and 200),
  description text,
  subject text not null,
  grade integer not null check (grade between 1 and 12),
  type text not null check (type in ('lesson_plan', 'worksheet', 'past_paper', 'lab_guide', 'other')),
  language text not null default 'English',
  content text not null check (char_length(trim(content)) >= 5),
  file_url text check (file_url is null or file_url ~* '^https?://'),
  is_shared boolean not null default true,
  rating numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.resource_ratings (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (resource_id, user_id)
);

create table if not exists public.tutoring_sessions (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid references public.users(id) on delete set null,
  learner_id uuid references public.users(id) on delete set null,
  school_id uuid references public.schools(id) on delete set null,
  subject text not null,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes between 15 and 360),
  status text not null default 'scheduled' check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  meeting_link text check (meeting_link is null or meeting_link ~* '^https?://'),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.session_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.tutoring_sessions(id) on delete set null,
  tutor_id uuid references public.users(id) on delete set null,
  learner_id uuid references public.users(id) on delete set null,
  date date not null,
  hours numeric(5,2) not null check (hours > 0 and hours <= 24),
  verified boolean not null default false,
  verified_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.school_shares (
  id uuid primary key default gen_random_uuid(),
  giver_school_id uuid not null references public.schools(id) on delete cascade,
  receiver_school_id uuid not null references public.schools(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected')),
  created_at timestamptz not null default now(),
  check (giver_school_id <> receiver_school_id)
);

create table if not exists public.masterclasses (
  id uuid primary key default gen_random_uuid(),
  host_id uuid references public.users(id) on delete set null,
  school_id uuid references public.schools(id) on delete set null,
  title text not null check (char_length(trim(title)) between 3 and 200),
  description text not null check (char_length(trim(description)) >= 5),
  subject text not null,
  sace_points integer not null default 5 check (sace_points between 1 and 30),
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes between 15 and 360),
  meeting_link text check (meeting_link is null or meeting_link ~* '^https?://'),
  recording_url text check (recording_url is null or recording_url ~* '^https?://'),
  status text not null default 'upcoming' check (status in ('upcoming', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.masterclass_enrollments (
  id uuid primary key default gen_random_uuid(),
  masterclass_id uuid not null references public.masterclasses(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (masterclass_id, user_id)
);

-- 2. Helpful indexes
create index if not exists resources_school_idx on public.resources(school_id);
create index if not exists resources_subject_grade_idx on public.resources(subject, grade);
create index if not exists sessions_tutor_idx on public.tutoring_sessions(tutor_id);
create index if not exists sessions_school_idx on public.tutoring_sessions(school_id);
create index if not exists session_logs_tutor_idx on public.session_logs(tutor_id);
create index if not exists school_shares_schools_idx on public.school_shares(giver_school_id, receiver_school_id);

-- 3. Helper functions
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_schools_updated_at on public.schools;
create trigger trg_schools_updated_at before update on public.schools
  for each row execute function public.set_updated_at();

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists trg_resources_updated_at on public.resources;
create trigger trg_resources_updated_at before update on public.resources
  for each row execute function public.set_updated_at();

drop trigger if exists trg_sessions_updated_at on public.tutoring_sessions;
create trigger trg_sessions_updated_at before update on public.tutoring_sessions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_masterclasses_updated_at on public.masterclasses;
create trigger trg_masterclasses_updated_at before update on public.masterclasses
  for each row execute function public.set_updated_at();

-- Helper: current user's role / school without RLS recursion
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.users where id = auth.uid();
$$;

create or replace function public.current_user_school_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select school_id from public.users where id = auth.uid();
$$;

create or replace function public.current_user_verified()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select verified from public.users where id = auth.uid()), false);
$$;

-- Auto-create public.users profile on first Google Sign-In
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  full_name text;
  first_part text;
  last_part text;
begin
  full_name := trim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''));
  if full_name <> '' then
    first_part := split_part(full_name, ' ', 1);
    last_part := trim(substr(full_name, char_length(first_part) + 1));
  else
    first_part := split_part(coalesce(new.email, 'Member'), '@', 1);
    last_part := '';
  end if;

  insert into public.users (id, email, first_name, last_name, role, verified)
  values (new.id, coalesce(new.email, ''), first_part, last_part, 'student', false)
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- 4. Atomic RPCs (prevent privilege escalation & ensure data consistency)
create or replace function public.create_school_for_user(
  p_name text,
  p_type text,
  p_region text,
  p_province text,
  p_slug text default null,
  p_emis_number text default null,
  p_dbe_number text default null,
  p_email text default null,
  p_phone text default null,
  p_address text default null,
  p_quintile integer default null,
  p_is_giver boolean default true,
  p_is_receiver boolean default true
)
returns public.schools
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_school public.schools;
  v_slug text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if exists (select 1 from public.users where id = v_uid and school_id is not null) then
    raise exception 'Your account is already linked to a school.';
  end if;

  v_slug := coalesce(
    nullif(trim(p_slug), ''),
    regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g') || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)
  );

  insert into public.schools (
    name, slug, type, quintile, emis_number, dbe_number,
    region, province, address, phone, email, is_giver, is_receiver
  )
  values (
    trim(p_name), v_slug, p_type, p_quintile, nullif(trim(p_emis_number), ''),
    nullif(trim(p_dbe_number), ''), trim(p_region), trim(p_province),
    nullif(trim(p_address), ''), nullif(trim(p_phone), ''), nullif(trim(p_email), ''),
    coalesce(p_is_giver, true), coalesce(p_is_receiver, true)
  )
  returning * into v_school;

  update public.users
     set school_id = v_school.id,
         role = 'admin',
         verified = true,
         updated_at = now()
   where id = v_uid;

  return v_school;
end;
$$;

create or replace function public.rate_resource(
  p_resource_id uuid,
  p_rating integer
)
returns table (rating numeric, rating_count integer, user_rating integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_avg numeric(3,2);
  v_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5';
  end if;
  if not exists (
    select 1 from public.resources r
    where r.id = p_resource_id
      and (r.is_shared = true or r.creator_id = v_uid or r.school_id = public.current_user_school_id())
  ) then
    raise exception 'Resource not found';
  end if;

  insert into public.resource_ratings (resource_id, user_id, rating)
  values (p_resource_id, v_uid, p_rating)
  on conflict (resource_id, user_id) do update
    set rating = excluded.rating,
        updated_at = now();

  select coalesce(round(avg(rr.rating)::numeric, 2), 0), count(*)::integer
    into v_avg, v_count
    from public.resource_ratings rr
   where rr.resource_id = p_resource_id;

  update public.resources
     set rating = v_avg,
         rating_count = v_count,
         updated_at = now()
   where id = p_resource_id;

  return query select v_avg, v_count, p_rating;
end;
$$;

create or replace function public.update_session_status(
  p_session_id uuid,
  p_status text
)
returns public.tutoring_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := public.current_user_role();
  v_school uuid := public.current_user_school_id();
  v_session public.tutoring_sessions;
  v_hours numeric(5,2);
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if p_status not in ('scheduled', 'in_progress', 'completed', 'cancelled') then
    raise exception 'Invalid status';
  end if;

  select * into v_session from public.tutoring_sessions where id = p_session_id;
  if not found then
    raise exception 'Session not found';
  end if;

  if v_session.tutor_id <> v_uid
     and v_session.learner_id <> v_uid
     and not (v_role = 'admin' and v_school is not null and v_session.school_id = v_school) then
    raise exception 'Not authorized to update this session';
  end if;

  update public.tutoring_sessions
     set status = p_status,
         updated_at = now()
   where id = p_session_id
  returning * into v_session;

  if p_status = 'completed' and not exists (
    select 1 from public.session_logs where session_id = p_session_id
  ) then
    v_hours := round(greatest(0.25, least(24, v_session.duration_minutes::numeric / 60.0)), 2);
    insert into public.session_logs (session_id, tutor_id, learner_id, date, hours, verified)
    values (
      v_session.id,
      coalesce(v_session.tutor_id, v_uid),
      v_session.learner_id,
      (v_session.scheduled_at at time zone 'UTC')::date,
      v_hours,
      false
    );
  end if;

  return v_session;
end;
$$;

-- 5. Enable Row-Level Security on every table
alter table public.schools enable row level security;
alter table public.users enable row level security;
alter table public.resources enable row level security;
alter table public.resource_ratings enable row level security;
alter table public.tutoring_sessions enable row level security;
alter table public.session_logs enable row level security;
alter table public.school_shares enable row level security;
alter table public.masterclasses enable row level security;
alter table public.masterclass_enrollments enable row level security;

-- SCHOOLS policies
drop policy if exists schools_select_auth on public.schools;
create policy schools_select_auth on public.schools
  for select to authenticated using (true);

drop policy if exists schools_update_admin on public.schools;
create policy schools_update_admin on public.schools
  for update to authenticated
  using (public.current_user_role() = 'admin' and public.current_user_school_id() = id)
  with check (public.current_user_role() = 'admin' and public.current_user_school_id() = id);

-- USERS policies (no self-promotion to admin, no tampering with verified)
drop policy if exists users_select_auth on public.users;
create policy users_select_auth on public.users
  for select to authenticated using (true);

drop policy if exists users_insert_own on public.users;
create policy users_insert_own on public.users
  for insert to authenticated
  with check (
    id = auth.uid()
    and role = 'student'
    and verified = false
    and school_id is null
  );

drop policy if exists users_update_own on public.users;
create policy users_update_own on public.users
  for update to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and verified = public.current_user_verified()
    and (
      role = public.current_user_role()
      or (
        public.current_user_role() <> 'admin'
        and role in ('student', 'teacher', 'parent')
      )
    )
  );

-- RESOURCES policies
drop policy if exists resources_select_shared on public.resources;
create policy resources_select_shared on public.resources
  for select to authenticated
  using (is_shared = true or creator_id = auth.uid() or school_id = public.current_user_school_id());

drop policy if exists resources_insert_own on public.resources;
create policy resources_insert_own on public.resources
  for insert to authenticated
  with check (
    creator_id = auth.uid()
    and school_id = public.current_user_school_id()
  );

drop policy if exists resources_update_owner_or_admin on public.resources;
create policy resources_update_owner_or_admin on public.resources
  for update to authenticated
  using (
    creator_id = auth.uid()
    or (public.current_user_role() = 'admin' and school_id = public.current_user_school_id())
  )
  with check (
    creator_id = auth.uid()
    or (public.current_user_role() = 'admin' and school_id = public.current_user_school_id())
  );

drop policy if exists resources_delete_owner_or_admin on public.resources;
create policy resources_delete_owner_or_admin on public.resources
  for delete to authenticated
  using (
    creator_id = auth.uid()
    or (public.current_user_role() = 'admin' and school_id = public.current_user_school_id())
  );

-- RESOURCE RATINGS policies
drop policy if exists ratings_select_auth on public.resource_ratings;
create policy ratings_select_auth on public.resource_ratings
  for select to authenticated using (user_id = auth.uid());

-- TUTORING SESSIONS policies
drop policy if exists sessions_select_participant on public.tutoring_sessions;
create policy sessions_select_participant on public.tutoring_sessions
  for select to authenticated
  using (
    tutor_id = auth.uid()
    or learner_id = auth.uid()
    or (public.current_user_role() = 'admin' and school_id = public.current_user_school_id())
  );

drop policy if exists sessions_insert_own on public.tutoring_sessions;
create policy sessions_insert_own on public.tutoring_sessions
  for insert to authenticated
  with check (tutor_id = auth.uid() or learner_id = auth.uid());

drop policy if exists sessions_update_participant on public.tutoring_sessions;
create policy sessions_update_participant on public.tutoring_sessions
  for update to authenticated
  using (
    tutor_id = auth.uid()
    or learner_id = auth.uid()
    or (public.current_user_role() = 'admin' and school_id = public.current_user_school_id())
  )
  with check (
    tutor_id = auth.uid()
    or learner_id = auth.uid()
    or (public.current_user_role() = 'admin' and school_id = public.current_user_school_id())
  );

-- SESSION LOGS policies
drop policy if exists session_logs_select on public.session_logs;
create policy session_logs_select on public.session_logs
  for select to authenticated
  using (
    tutor_id = auth.uid()
    or learner_id = auth.uid()
    or (
      public.current_user_role() = 'admin'
      and public.current_user_school_id() is not null
      and exists (
        select 1 from public.users u
        where u.id = session_logs.tutor_id
          and u.school_id = public.current_user_school_id()
      )
    )
  );

drop policy if exists session_logs_insert_own on public.session_logs;
create policy session_logs_insert_own on public.session_logs
  for insert to authenticated
  with check (tutor_id = auth.uid() and verified = false);

drop policy if exists session_logs_verify_admin on public.session_logs;
create policy session_logs_verify_admin on public.session_logs
  for update to authenticated
  using (
    public.current_user_role() = 'admin'
    and public.current_user_school_id() is not null
    and exists (
      select 1 from public.users u
      where u.id = session_logs.tutor_id
        and u.school_id = public.current_user_school_id()
    )
  )
  with check (
    public.current_user_role() = 'admin'
    and public.current_user_school_id() is not null
    and exists (
      select 1 from public.users u
      where u.id = session_logs.tutor_id
        and u.school_id = public.current_user_school_id()
    )
  );

-- SCHOOL SHARES (partnerships) policies
drop policy if exists shares_select_involved on public.school_shares;
create policy shares_select_involved on public.school_shares
  for select to authenticated
  using (
    giver_school_id = public.current_user_school_id()
    or receiver_school_id = public.current_user_school_id()
  );

drop policy if exists shares_insert_from_school on public.school_shares;
create policy shares_insert_from_school on public.school_shares
  for insert to authenticated
  with check (
    giver_school_id = public.current_user_school_id()
    and status = 'pending'
  );

drop policy if exists shares_update_receiver_admin on public.school_shares;
create policy shares_update_receiver_admin on public.school_shares
  for update to authenticated
  using (
    public.current_user_role() = 'admin'
    and receiver_school_id = public.current_user_school_id()
  )
  with check (
    public.current_user_role() = 'admin'
    and receiver_school_id = public.current_user_school_id()
    and status in ('active', 'rejected')
  );

-- MASTERCLASSES policies
drop policy if exists masterclasses_select_auth on public.masterclasses;
create policy masterclasses_select_auth on public.masterclasses
  for select to authenticated using (true);

drop policy if exists masterclasses_insert_educator on public.masterclasses;
create policy masterclasses_insert_educator on public.masterclasses
  for insert to authenticated
  with check (
    host_id = auth.uid()
    and public.current_user_role() in ('teacher', 'admin')
  );

drop policy if exists masterclasses_update_host_or_admin on public.masterclasses;
create policy masterclasses_update_host_or_admin on public.masterclasses
  for update to authenticated
  using (host_id = auth.uid() or public.current_user_role() = 'admin')
  with check (host_id = auth.uid() or public.current_user_role() = 'admin');

-- MASTERCLASS ENROLLMENTS policies
drop policy if exists enrollments_select_auth on public.masterclass_enrollments;
create policy enrollments_select_auth on public.masterclass_enrollments
  for select to authenticated using (true);

drop policy if exists enrollments_insert_own on public.masterclass_enrollments;
create policy enrollments_insert_own on public.masterclass_enrollments
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists enrollments_delete_own on public.masterclass_enrollments;
create policy enrollments_delete_own on public.masterclass_enrollments
  for delete to authenticated
  using (user_id = auth.uid());

-- Grant execute on RPCs to signed-in users only
revoke all on function public.create_school_for_user(text, text, text, text, text, text, text, text, text, text, integer, boolean, boolean) from public;
grant execute on function public.create_school_for_user(text, text, text, text, text, text, text, text, text, text, integer, boolean, boolean) to authenticated;

revoke all on function public.rate_resource(uuid, integer) from public;
grant execute on function public.rate_resource(uuid, integer) to authenticated;

revoke all on function public.update_session_status(uuid, text) from public;
grant execute on function public.update_session_status(uuid, text) to authenticated;
