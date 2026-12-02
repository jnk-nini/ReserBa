-- 1. An administrator can lock an account and reset a password.
-- 2. Guards check in and out of duty; everyone signed in can see who is on duty.
-- 3. A person can choose the colour of their avatar.

alter table public.users
  add column is_locked boolean not null default false,
  add column avatar_color text check (avatar_color in ('green', 'blue', 'amber', 'rose', 'violet', 'slate'));

----------------------------------------------------------------------
-- Protect the lock flag
----------------------------------------------------------------------
-- The lock is changed only by admin_set_locked below, which also bans the
-- login in Supabase Auth. A direct update, from anyone, is refused.
create or replace function public.users_protect_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;

  if new.is_locked is distinct from old.is_locked
     and coalesce(current_setting('reserba.allow_lock_change', true), '') <> 'on' then
    raise exception 'An account is locked or unlocked from the People screen.';
  end if;

  if not public.is_admin() then
    if (new.user_id, new.email, new.username, new.role, new.resident_type,
        new.residency_status, new.residency_note, new.consent_at, new.created_at)
       is distinct from
       (old.user_id, old.email, old.username, old.role, old.resident_type,
        old.residency_status, old.residency_note, old.consent_at, old.created_at) then
      raise exception 'Only an administrator can change a role, username, residency status, resident type, residency note, or email.';
    end if;

    -- A new proof from a rejected resident asks for another look.
    if old.residency_status = 'rejected'
       and new.proof_of_residency_url is not null
       and new.proof_of_residency_url is distinct from old.proof_of_residency_url then
      new.residency_status := 'pending';
      new.residency_note := null;
    end if;
  elsif new.role is distinct from old.role and old.user_id = (select auth.uid()) then
    raise exception 'An administrator cannot change their own role.';
  end if;

  return new;
end;
$$;

----------------------------------------------------------------------
-- Password reset and lock, by an administrator
----------------------------------------------------------------------
-- Only for residents and guards. Another administrator's password is reset in
-- the Supabase dashboard, so one administrator cannot take over another.
-- Both functions end the person's open sessions. The password is written in
-- the same form Supabase Auth uses (bcrypt).
create function public.admin_reset_password(p_user_id uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can reset a password.';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'Change your own password on the Settings page.';
  end if;
  select role into v_role from public.users where user_id = p_user_id;
  if v_role is null then
    raise exception 'That account was not found.';
  end if;
  if v_role = 'admin' then
    raise exception 'An administrator''s password is reset from the Supabase dashboard.';
  end if;
  if length(coalesce(p_password, '')) < 8 then
    raise exception 'The password needs at least 8 characters.';
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where id = p_user_id;
  delete from auth.sessions where user_id = p_user_id;

  insert into public.audit_logs (user_id, action, table_name, record_id)
  values ((select auth.uid()), 'reset_password', 'users', p_user_id::text);
end;
$$;

create function public.admin_set_locked(p_user_id uuid, p_locked boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can lock an account.';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'You cannot lock your own account.';
  end if;
  select role into v_role from public.users where user_id = p_user_id;
  if v_role is null then
    raise exception 'That account was not found.';
  end if;
  if v_role = 'admin' then
    raise exception 'An administrator account cannot be locked here. Change the role first.';
  end if;

  perform set_config('reserba.allow_lock_change', 'on', true);
  update public.users set is_locked = p_locked where user_id = p_user_id;
  perform set_config('reserba.allow_lock_change', '', true);

  -- Supabase Auth refuses a login and a token refresh while banned_until is in the future.
  update auth.users
  set banned_until = case when p_locked then now() + interval '100 years' else null end
  where id = p_user_id;
  if p_locked then
    delete from auth.sessions where user_id = p_user_id;
  end if;

  insert into public.audit_logs (user_id, action, table_name, record_id)
  values ((select auth.uid()), case when p_locked then 'lock_user' else 'unlock_user' end, 'users', p_user_id::text);
end;
$$;

revoke execute on function public.admin_reset_password(uuid, text) from public, anon;
revoke execute on function public.admin_set_locked(uuid, boolean) from public, anon;
grant execute on function public.admin_reset_password(uuid, text) to authenticated;
grant execute on function public.admin_set_locked(uuid, boolean) to authenticated;

----------------------------------------------------------------------
-- Guard duty
----------------------------------------------------------------------
create table public.guard_duty (
  duty_id bigint generated always as identity primary key,
  user_id uuid not null references public.users (user_id),
  checked_in_at timestamptz not null default now(),
  checked_out_at timestamptz,
  check (checked_out_at is null or checked_out_at >= checked_in_at)
);

-- A guard has at most one open shift.
create unique index guard_duty_one_open on public.guard_duty (user_id) where checked_out_at is null;
create index guard_duty_checked_in_idx on public.guard_duty (checked_in_at desc);
create index guard_duty_user_idx on public.guard_duty (user_id);

alter table public.guard_duty enable row level security;
revoke all on public.guard_duty from anon, authenticated;
grant select on public.guard_duty to authenticated;

create policy "guard_duty: admin reads all, a guard reads their own"
  on public.guard_duty for select to authenticated
  using ((select public.is_admin()) or user_id = (select auth.uid()));

create function public.guard_check_in()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if not public.is_guard() then
    raise exception 'Only a guard can check in.';
  end if;
  -- A shift left open for more than 16 hours is closed first (forgot to check out).
  update public.guard_duty
  set checked_out_at = checked_in_at + interval '16 hours'
  where user_id = v_uid and checked_out_at is null and checked_in_at < now() - interval '16 hours';
  insert into public.guard_duty (user_id) values (v_uid) on conflict (user_id) where checked_out_at is null do nothing;
end;
$$;

create function public.guard_check_out()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_guard() then
    raise exception 'Only a guard can check out.';
  end if;
  update public.guard_duty set checked_out_at = now()
  where user_id = (select auth.uid()) and checked_out_at is null;
end;
$$;

revoke execute on function public.guard_check_in() from public, anon;
revoke execute on function public.guard_check_out() from public, anon;
grant execute on function public.guard_check_in() to authenticated;
grant execute on function public.guard_check_out() to authenticated;

-- Who is on duty now. Everyone signed in may read it: a resident sees the
-- name and the start time, and nothing else about the guard.
create view public.guard_on_duty as
select u.full_name, u.avatar_color, d.checked_in_at
from public.guard_duty d
join public.users u on u.user_id = d.user_id
where d.checked_out_at is null
  and d.checked_in_at > now() - interval '16 hours'
  and u.role = 'guard'
  and not u.is_locked;

revoke all on public.guard_on_duty from public, anon, authenticated;
grant select on public.guard_on_duty to authenticated;
