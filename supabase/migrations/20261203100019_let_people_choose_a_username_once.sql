-- People who signed up before usernames existed have none. Let a person choose
-- their own username once, while it is empty. After that, only an administrator
-- can change it. Reserved names still cannot be chosen; a name already taken is
-- refused by the unique rule.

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

    if new.username is distinct from old.username then
      if old.username is not null then
        raise exception 'Only an administrator can change a username once it is set.';
      end if;
      if new.username is not null and public.username_is_reserved(new.username) then
        raise exception 'That username is reserved.';
      end if;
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
