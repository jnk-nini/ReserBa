-- 1. Wrong-password timeout, 2. in-app notifications, 3. change email and
-- username any time.

----------------------------------------------------------------------
-- 1. Wrong-password timeout
----------------------------------------------------------------------
-- The login runs in the browser, so the count is kept here. After 5 wrong
-- passwords in a row the login is banned for 5 minutes. The ban is Supabase's
-- own (auth.users.banned_until), so it holds even if someone skips the form
-- and calls Supabase directly. An administrator lock (is_locked, 100 years)
-- is never shortened by it.
--
-- shortcut: anyone can report a failure for a username, so 5 reports lock that
-- person out for 5 minutes. Upgrade to a Supabase password-verification hook
-- (or a captcha) if that is ever abused.
create table public.login_attempts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  failures integer not null default 0,
  last_failed_at timestamptz not null default now(),
  locked_until timestamptz
);
alter table public.login_attempts enable row level security;

create function public.login_user(p_who text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select user_id from public.users
  where username = lower(trim(p_who)) or lower(email) = lower(trim(p_who))
  limit 1;
$$;

-- Called after a wrong password. Returns the seconds the person must wait
-- (0 while they still have tries left).
create function public.login_failed(p_who text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := public.login_user(p_who);
  v_failures integer;
begin
  if v_id is null then
    return 0;
  end if;
  insert into public.login_attempts (user_id, failures) values (v_id, 1)
  on conflict (user_id) do update set
    -- Old failures are forgotten after 15 quiet minutes.
    failures = case when public.login_attempts.last_failed_at < now() - interval '15 minutes'
                    then 1 else public.login_attempts.failures + 1 end,
    last_failed_at = now()
  returning failures into v_failures;

  if v_failures >= 5 then
    update public.login_attempts set failures = 0, locked_until = now() + interval '5 minutes'
    where user_id = v_id;
    update auth.users set banned_until = now() + interval '5 minutes'
    where id = v_id
      and not exists (select 1 from public.users where user_id = v_id and is_locked);
    return 300;
  end if;
  return 0;
end;
$$;

-- Seconds left of a timeout, 0 if none (a ban with 0 left is an administrator lock).
create function public.login_wait(p_who text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(greatest(0, ceil(extract(epoch from locked_until - now())))::integer), 0)
  from public.login_attempts where user_id = public.login_user(p_who);
$$;

-- Called right after a good login.
create function public.login_ok()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.login_attempts where user_id = (select auth.uid());
$$;

revoke execute on function public.login_user(text) from public, anon, authenticated;
revoke execute on function public.login_failed(text) from public;
revoke execute on function public.login_wait(text) from public;
revoke execute on function public.login_ok() from public, anon;
grant execute on function public.login_failed(text) to anon, authenticated;
grant execute on function public.login_wait(text) to anon, authenticated;
grant execute on function public.login_ok() to authenticated;

----------------------------------------------------------------------
-- 2. Notifications
----------------------------------------------------------------------
-- A new request tells every administrator; an approval tells the resident.
-- Rows are written only by the trigger below. A person reads their own and
-- can mark them read (the only column they may change).
create table public.notifications (
  notification_id bigint generated always as identity primary key,
  user_id uuid not null references public.users (user_id),
  message text not null,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "notifications: read own"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications: mark own read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create function public.notify_reservation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_amenity text;
  v_when text;
begin
  select name into v_amenity from public.amenities where amenity_id = new.amenity_id;
  v_when := to_char(new.start_at at time zone 'Asia/Manila', 'Mon DD, HH12:MI AM');

  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, message, link)
    select a.user_id,
           'New request: ' || coalesce(new.guest_name, (select full_name from public.users where user_id = new.user_id), 'Someone')
             || ' asked for ' || v_amenity || ', ' || v_when || '.',
           '/admin/requests/' || new.reservation_id
    from public.users a
    where a.role = 'admin' and a.user_id is distinct from new.created_by;
  elsif new.status = 'approved' and old.status is distinct from 'approved'
        and new.user_id is not null and new.user_id is distinct from (select auth.uid()) then
    insert into public.notifications (user_id, message, link)
    values (new.user_id, 'Approved: your ' || v_amenity || ' reservation, ' || v_when || '.',
            '/reservations/' || new.reservation_id);
  end if;
  return new;
end;
$$;
revoke execute on function public.notify_reservation() from public, anon, authenticated;

create trigger reservations_notify
  after insert or update of status on public.reservations
  for each row execute function public.notify_reservation();

----------------------------------------------------------------------
-- 3. Change username and email any time
----------------------------------------------------------------------
-- Same trigger as before, minus "a username is chosen only once". Reserved
-- names stay refused; a name already taken is refused by the unique rule.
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

  -- Set only inside delete_my_account, in the same transaction.
  if coalesce(current_setting('reserba.allow_anonymize', true), '') = 'on' then
    return new;
  end if;

  if new.is_locked is distinct from old.is_locked
     and coalesce(current_setting('reserba.allow_lock_change', true), '') <> 'on' then
    raise exception 'An account is locked or unlocked from the People screen.';
  end if;

  if not public.is_admin() then
    if (new.user_id, new.email, new.role, new.resident_type,
        new.residency_status, new.residency_note, new.consent_at, new.created_at)
       is distinct from
       (old.user_id, old.email, old.role, old.resident_type,
        old.residency_status, old.residency_note, old.consent_at, old.created_at) then
      raise exception 'Only an administrator can change a role, residency status, resident type, residency note, or email.';
    end if;

    if new.username is distinct from old.username
       and new.username is not null and public.username_is_reserved(new.username) then
      raise exception 'That username is reserved.';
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

-- A person changes their email through Supabase (it mails a confirmation
-- link); once confirmed, Supabase updates auth.users and this copies it over.
create function public.sync_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.users set email = new.email
  where user_id = new.id and email is distinct from new.email;
  return new;
end;
$$;
revoke execute on function public.sync_user_email() from public, anon, authenticated;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.sync_user_email();
