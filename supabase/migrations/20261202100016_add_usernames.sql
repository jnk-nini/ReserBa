-- Usernames. People log in with a username (or their email). The email is
-- optional at sign-up: Supabase needs one for every login, so the app gives a
-- person without an email a placeholder address behind the scenes.
--
-- The username is stored in lowercase, 3 to 20 letters, digits, dots, or
-- underscores. Only an administrator can change it.

alter table public.users
  add column username text unique
  check (username ~ '^[a-z0-9._]{3,20}$');

-- Names nobody can sign up with, so no one can pose as the HOA. An
-- administrator can still give them out (the demo admin is "admin").
create function public.username_is_reserved(p_username text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_username in ('admin', 'administrator', 'guard', 'staff', 'support', 'root', 'reserba', 'hoa');
$$;

-- Sign-up: the same as before, plus the username from the form.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := trim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  v_username text := nullif(lower(trim(coalesce(new.raw_user_meta_data ->> 'username', ''))), '');
begin
  if coalesce(new.raw_user_meta_data ->> 'consent', '') <> 'true' then
    raise exception 'Sign-up needs the privacy consent.';
  end if;
  if v_name = '' then
    raise exception 'Sign-up needs a full name.';
  end if;
  if v_username is not null and public.username_is_reserved(v_username) then
    raise exception 'That username is reserved.';
  end if;

  insert into public.users (user_id, full_name, email, username, contact_no, address, consent_at)
  values (
    new.id,
    v_name,
    new.email,
    v_username,
    nullif(trim(new.raw_user_meta_data ->> 'contact_no'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'address'), ''),
    now()
  );
  return new;
end;
$$;

-- A resident cannot change their own username (same rule as the role).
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

-- The sign-up form asks this before it creates the account.
create function public.username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select lower(trim(p_username)) ~ '^[a-z0-9._]{3,20}$'
     and not public.username_is_reserved(lower(trim(p_username)))
     and not exists (select 1 from public.users where username = lower(trim(p_username)));
$$;

-- The login form asks which email belongs to a username, because Supabase
-- logs in with an email. It runs before anyone is signed in, so anyone who
-- knows a username can learn the email behind it. Do not use a private email
-- as a login address if that matters.
create function public.login_email(p_username text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select email from public.users where username = lower(trim(p_username));
$$;

revoke execute on function public.username_is_reserved(text) from public, anon, authenticated;
revoke execute on function public.username_available(text) from public;
revoke execute on function public.login_email(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.login_email(text) to anon, authenticated;

-- Usernames for the demo accounts, if they exist.
update public.users set username = 'admin' where email = 'demo.admin@reserba.test' and username is null;
update public.users set username = 'guard' where email = 'demo.guard@reserba.test' and username is null;
update public.users set username = 'ana' where email = 'demo.ana@reserba.test' and username is null;
update public.users set username = 'ben' where email = 'demo.ben@reserba.test' and username is null;
update public.users set username = 'carla' where email = 'demo.carla@reserba.test' and username is null;
