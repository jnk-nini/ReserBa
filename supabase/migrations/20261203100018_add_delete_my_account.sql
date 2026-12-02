-- A person can delete their own account (Data Privacy Act: right to erasure).
--
-- What is removed: name, email, username, contact number, address, avatar,
-- the proof of residency, the login itself, and (by the app, through the
-- Storage API) the uploaded files. What stays: bookings, payments, ledger and
-- audit rows, because the HOA needs them for its accounts. They point to a user
-- row that is now called "Deleted user", so no personal detail remains on them.
--
-- Refused for administrators (so the HOA is never left without one) and while the
-- person has an approved reservation that has not ended yet.

-- A person may delete their own uploaded files. (Files were never deletable before.)
create policy "proofs: owner deletes own files"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('residency-proofs', 'payment-proofs')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- The protect trigger, plus one way through for delete_my_account below.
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

-- Why the signed-in person cannot delete their account right now, or nothing.
create function public.can_delete_my_account()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    return 'Please log in first.';
  end if;
  if public.is_admin() then
    return 'An administrator account cannot be deleted here. Ask another administrator to change your role first.';
  end if;
  if exists (
    select 1 from public.reservations
    where user_id = v_uid and status = 'approved' and end_at > now()
  ) then
    return 'You have an approved reservation that has not happened yet. Ask the HOA administrator to cancel it first.';
  end if;
  return null;
end;
$$;

create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_reason text := public.can_delete_my_account();
  v_gone text;
begin
  if v_reason is not null then
    raise exception '%', v_reason;
  end if;
  v_gone := 'deleted-' || v_uid || '@deleted.invalid';

  -- Requests still waiting no longer hold a time.
  update public.reservations set status = 'cancelled' where user_id = v_uid and status = 'pending';

  perform set_config('reserba.allow_anonymize', 'on', true);
  update public.users
  set full_name = 'Deleted user', email = v_gone, username = null, contact_no = null, address = null,
      avatar_color = null, proof_of_residency_url = null, residency_note = null, is_locked = true
  where user_id = v_uid;
  perform set_config('reserba.allow_anonymize', '', true);

  -- The login stays as an empty, banned row (other tables point to it), with no
  -- email, no password, no stored details, and no way back in.
  update auth.users
  set email = v_gone, encrypted_password = '', raw_user_meta_data = '{}'::jsonb,
      banned_until = now() + interval '100 years', updated_at = now()
  where id = v_uid;
  delete from auth.identities where user_id = v_uid;
  delete from auth.sessions where user_id = v_uid;

  insert into public.audit_logs (user_id, action, table_name, record_id)
  values (v_uid, 'delete_account', 'users', v_uid::text);
end;
$$;

revoke execute on function public.can_delete_my_account() from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.can_delete_my_account() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
