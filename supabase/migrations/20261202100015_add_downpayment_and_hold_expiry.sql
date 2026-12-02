-- Down payment and hold expiry.
--
-- 1. A request can only be approved after a down payment is recorded. The
--    percent is a setting of each amenity (default 50 percent of the fee).
-- 2. A pending request made by a resident that has no payment proof within 48
--    hours is cancelled, so one person cannot hold the calendar for free.

alter table public.amenities
  add column downpayment_percent numeric(5, 2) not null default 50
  check (downpayment_percent between 0 and 100);

----------------------------------------------------------------------
-- Down payment before approval
----------------------------------------------------------------------
-- The name starts with "a" on purpose: triggers run in name order, so this
-- one runs before reservations_before_save and a refused approval does not
-- use up a reference number.
create function public.reservations_awaiting_downpayment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_percent numeric;
  v_needed numeric;
  v_paid numeric;
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    select downpayment_percent into v_percent
    from public.amenities where amenity_id = new.amenity_id;
    v_needed := round(new.total_fee * v_percent / 100, 2);
    select coalesce(sum(amount), 0) into v_paid
    from public.payments
    where reservation_id = new.reservation_id and kind = 'fee' and status = 'recorded';
    if v_paid < v_needed then
      raise exception 'Record the down payment first. It must be at least % pesos (% percent of the fee); % pesos is recorded so far.',
        to_char(v_needed, 'FM999G999G990D00'), trim(trailing '.' from trim(trailing '0' from v_percent::text)), to_char(v_paid, 'FM999G999G990D00');
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.reservations_awaiting_downpayment() from public, anon, authenticated;

create trigger reservations_awaiting_downpayment
  before update of status on public.reservations
  for each row execute function public.reservations_awaiting_downpayment();

----------------------------------------------------------------------
-- Hold expiry
----------------------------------------------------------------------
-- Cancels pending requests that a resident made and that still have no payment
-- proof after 48 hours. Walk-ins encoded by an administrator are left alone.
create function public.expire_stale_holds()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.reservations r
  set status = 'cancelled'
  where r.status = 'pending'
    and r.user_id is not null
    and r.created_by = r.user_id
    and r.created_at < now() - interval '48 hours'
    and not exists (
      select 1 from public.payments p
      where p.reservation_id = r.reservation_id and p.status in ('submitted', 'recorded')
    );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.expire_stale_holds() from public, anon, authenticated;

-- Runs before every new request, so an expired hold never blocks a booking even
-- if the scheduled job below is not running.
create function public.expire_stale_holds_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.expire_stale_holds();
  return null;
end;
$$;

revoke execute on function public.expire_stale_holds_before_insert() from public, anon, authenticated;

create trigger reservations_a_expire_holds
  before insert on public.reservations
  for each statement execute function public.expire_stale_holds_before_insert();

-- Also run every 15 minutes, so the calendar frees the time on its own. This
-- needs the pg_cron extension (Supabase dashboard, Database, Extensions). If it
-- cannot be turned on here, the migration still succeeds and the check above
-- keeps working.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('expire-stale-holds', '*/15 * * * *', 'select public.expire_stale_holds()');
exception when others then
  raise notice 'pg_cron is not available (%). Turn it on in Database, Extensions, then run this migration step again.', sqlerrm;
end;
$$;
