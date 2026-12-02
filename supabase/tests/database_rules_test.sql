-- Database rule tests: the 30 conflict cases of Appendix D (T01 to T30) and the
-- role access checks (R01 onward).
--
-- How to run it:
--   Supabase dashboard: paste the whole file into the SQL editor and press Run.
--   Command line:       psql "<connection string>" -f supabase/tests/database_rules_test.sql
--
-- Everything happens inside one transaction that is rolled back at the end, so
-- the test users, amenities, and bookings never stay in the database.
-- The last result is a table with one row per test: expected, actual, pass.
--
-- T23 and T30 need two people saving at the same moment. One connection cannot
-- do that, so here they are run one right after the other (the second must be
-- refused). The true simultaneous run is in supabase/tests/simultaneous_test.sh.

begin;

create temp table test_results (
  test_id text,
  scenario text,
  expected text,
  actual text,
  pass boolean
) on commit drop;

-- A date 30 days from now (Philippine time) so no test is "in the past".
create function pg_temp.at(p_time text, p_day_offset integer default 0)
returns timestamptz
language sql
as $$
  select (((now() at time zone 'Asia/Manila')::date + 30 + p_day_offset)::text || ' ' || p_time)::timestamp
         at time zone 'Asia/Manila';
$$;

-- Runs one statement as the given signed-in user and reports what happened.
-- With p_keep = false the statement is undone afterwards, so each test starts
-- from the same data.
create function pg_temp.attempt(p_user uuid, p_sql text, p_keep boolean default false)
returns text
language plpgsql
as $$
declare
  v_rows bigint;
  v_result text;
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  begin
    set local role authenticated;
    execute p_sql;
    get diagnostics v_rows = row_count;
    v_result := case when v_rows = 0 then 'no rows' else 'accepted' end;
    if not p_keep then
      raise exception 'UNDO_TEST_STATEMENT';
    end if;
  exception when others then
    if sqlerrm <> 'UNDO_TEST_STATEMENT' then
      v_result := 'rejected: ' || sqlerrm;
    end if;
  end;
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- Writes one row of the result table. A test passes when the actual result
-- starts with the expected word (accepted, rejected, or no rows).
create function pg_temp.record(p_id text, p_scenario text, p_expected text, p_actual text)
returns void
language sql
as $$
  insert into test_results values (p_id, p_scenario, p_expected, p_actual, p_actual like p_expected || '%');
$$;

-- Builds the insert statement for a booking.
create function pg_temp.booking(p_amenity bigint, p_start timestamptz, p_end timestamptz, p_user uuid,
                                p_guest text default null)
returns text
language sql
as $$
  select format(
    'insert into public.reservations (amenity_id, user_id, created_by, start_at, end_at, guest_name)
     values (%s, %L, %L, %L, %L, %L)',
    p_amenity, p_user, p_user, p_start, p_end, p_guest);
$$;

------------------------------------------------------------------------
-- Sample data
------------------------------------------------------------------------
do $$
declare
  v_meta jsonb := '{"consent": "true", "contact_no": "09170000000", "address": "Block 1 Lot 1"}';
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    ('00000000-0000-4000-a000-000000000001', 'test.admin@reserba.test',  v_meta || '{"full_name": "Test Admin"}'),
    ('00000000-0000-4000-a000-000000000002', 'test.guard@reserba.test',  v_meta || '{"full_name": "Test Guard"}'),
    ('00000000-0000-4000-a000-000000000003', 'test.ana@reserba.test',    v_meta || '{"full_name": "Ana Resident"}'),
    ('00000000-0000-4000-a000-000000000004', 'test.ben@reserba.test',    v_meta || '{"full_name": "Ben Resident"}'),
    ('00000000-0000-4000-a000-000000000005', 'test.new@reserba.test',    v_meta || '{"full_name": "New Signup"}');
end;
$$;

update public.users set role = 'admin' where email = 'test.admin@reserba.test';
update public.users set role = 'guard' where email = 'test.guard@reserba.test';
update public.users set residency_status = 'verified', resident_type = 'homeowner'
  where email in ('test.ana@reserba.test', 'test.ben@reserba.test');

create temp table ids on commit drop as
select
  '00000000-0000-4000-a000-000000000001'::uuid as admin,
  '00000000-0000-4000-a000-000000000002'::uuid as guard,
  '00000000-0000-4000-a000-000000000003'::uuid as ana,
  '00000000-0000-4000-a000-000000000004'::uuid as ben,
  '00000000-0000-4000-a000-000000000005'::uuid as newbie,
  null::bigint as clubhouse, null::bigint as court, null::bigint as pool,
  null::bigint as tables, null::bigint as chairs;
grant select on ids to authenticated;

with a as (
  insert into public.amenities (name, type, open_time, close_time, buffer_minutes, rate_resident, rate_nonresident, deposit, downpayment_percent)
  values ('Test Clubhouse', 'clubhouse', '08:00', '22:00', 60, 500, 800, 1000, 0)
  returning amenity_id
) update ids set clubhouse = (select amenity_id from a);
with a as (
  insert into public.amenities (name, type, open_time, close_time, buffer_minutes, rate_resident, rate_nonresident, deposit, downpayment_percent)
  values ('Test Court', 'court', '06:00', '22:00', 0, 100, 150, 0, 0)
  returning amenity_id
) update ids set court = (select amenity_id from a);
with a as (
  insert into public.amenities (name, type, open_time, close_time, buffer_minutes, rate_resident, rate_nonresident, deposit, downpayment_percent)
  values ('Test Pool', 'pool', '08:00', '20:00', 30, 200, 300, 500, 0)
  returning amenity_id
) update ids set pool = (select amenity_id from a);
with e as (
  insert into public.equipment (name, total_quantity, rate, condition) values ('Test tables', 20, 50, 'Good')
  returning equipment_id
) update ids set tables = (select equipment_id from e);
with e as (
  insert into public.equipment (name, total_quantity, rate, condition) values ('Test chairs', 15, 10, 'Good')
  returning equipment_id
) update ids set chairs = (select equipment_id from e);

------------------------------------------------------------------------
-- Conflict tests T01 to T30
------------------------------------------------------------------------
do $$
declare
  i record;
  v_existing bigint;
  v_other bigint;
  v_first text;
  v_second text;
  v_fee numeric;
begin
  select * into i from ids;

  -- The existing booking most tests refer to: Clubhouse 14:00 to 18:00, approved.
  perform pg_temp.attempt(i.ana, pg_temp.booking(i.clubhouse, pg_temp.at('14:00'), pg_temp.at('18:00'), i.ana), true);
  select reservation_id into v_existing from public.reservations where amenity_id = i.clubhouse;
  perform pg_temp.attempt(i.admin, format('update public.reservations set status = ''approved'' where reservation_id = %s', v_existing), true);

  perform pg_temp.record('T01', 'Exact same slot', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('14:00'), pg_temp.at('18:00'), i.ben)));
  perform pg_temp.record('T02', 'New starts inside existing', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('16:00'), pg_temp.at('20:00'), i.ben)));
  perform pg_temp.record('T03', 'New ends inside existing', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('12:00'), pg_temp.at('16:00'), i.ben)));
  perform pg_temp.record('T04', 'New contains existing', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('12:00'), pg_temp.at('20:00'), i.ben)));
  perform pg_temp.record('T05', 'New is inside existing', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('15:00'), pg_temp.at('17:00'), i.ben)));

  -- T06: court, buffer 0, back to back.
  perform pg_temp.attempt(i.ana, pg_temp.booking(i.court, pg_temp.at('14:00'), pg_temp.at('16:00'), i.ana), true);
  perform pg_temp.record('T06', 'Back-to-back, buffer 0', 'accepted',
    pg_temp.attempt(i.ben, pg_temp.booking(i.court, pg_temp.at('16:00'), pg_temp.at('18:00'), i.ben)));

  perform pg_temp.record('T07', 'Back-to-back, buffer 60', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('18:00'), pg_temp.at('20:00'), i.ben)));
  perform pg_temp.record('T08', 'Starts 30 min after existing ends, buffer 60', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('18:30'), pg_temp.at('20:30'), i.ben)));
  perform pg_temp.record('T09', 'Starts exactly one buffer after existing ends', 'accepted',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('19:00'), pg_temp.at('21:00'), i.ben)));
  perform pg_temp.record('T10', 'Ends 30 min before existing starts, buffer 60', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('10:00'), pg_temp.at('13:30'), i.ben)));
  perform pg_temp.record('T11', 'Ends exactly one buffer before existing starts', 'accepted',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('10:00'), pg_temp.at('13:00'), i.ben)));
  perform pg_temp.record('T12', 'Same time, different amenity', 'accepted',
    pg_temp.attempt(i.ben, pg_temp.booking(i.pool, pg_temp.at('14:00'), pg_temp.at('18:00'), i.ben)));
  perform pg_temp.record('T13', 'Same amenity and time, different day', 'accepted',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('14:00', 1), pg_temp.at('18:00', 1), i.ben)));

  -- T14 to T16 use the day after tomorrow of the test date: a pending request,
  -- then the same request rejected, then cancelled.
  perform pg_temp.attempt(i.ana, pg_temp.booking(i.clubhouse, pg_temp.at('14:00', 2), pg_temp.at('18:00', 2), i.ana), true);
  select reservation_id into v_other from public.reservations
    where amenity_id = i.clubhouse and start_at = pg_temp.at('14:00', 2);
  perform pg_temp.record('T14', 'Overlaps a pending request of another resident', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('14:00', 2), pg_temp.at('18:00', 2), i.ben)));

  perform pg_temp.attempt(i.admin, format(
    'update public.reservations set status = ''rejected'', reject_reason = ''Test'' where reservation_id = %s', v_other), true);
  perform pg_temp.record('T15', 'Overlaps a rejected request', 'accepted',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('14:00', 2), pg_temp.at('18:00', 2), i.ben)));

  perform pg_temp.attempt(i.ana, pg_temp.booking(i.clubhouse, pg_temp.at('14:00', 3), pg_temp.at('18:00', 3), i.ana), true);
  select reservation_id into v_other from public.reservations
    where amenity_id = i.clubhouse and start_at = pg_temp.at('14:00', 3);
  perform pg_temp.attempt(i.ana, format('update public.reservations set status = ''cancelled'' where reservation_id = %s', v_other), true);
  perform pg_temp.record('T16', 'Overlaps a cancelled request', 'accepted',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('14:00', 3), pg_temp.at('18:00', 3), i.ben)));

  -- T17, T18: HOA assembly 09:00 to 12:00 on day 4.
  perform pg_temp.attempt(i.admin, format(
    'insert into public.blocked_dates (amenity_id, start_at, end_at, reason, created_by) values (%s, %L, %L, ''HOA assembly'', %L)',
    i.clubhouse, pg_temp.at('09:00', 4), pg_temp.at('12:00', 4), i.admin), true);
  perform pg_temp.record('T17', 'Overlaps a blocked date', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('10:00', 4), pg_temp.at('11:00', 4), i.ben)));
  -- The paper's example ends at 08:30; the clubhouse opens at 08:00, so the
  -- booking is 08:00 to 08:30 and its 60-minute buffer runs into the block.
  perform pg_temp.record('T18', 'Ends 30 min before a blocked date, buffer 60', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('08:00', 4), pg_temp.at('08:30', 4), i.ben)));

  perform pg_temp.record('T19', 'Starts before opening time', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('07:00', 5), pg_temp.at('09:00', 5), i.ben)));
  perform pg_temp.record('T20', 'Ends after closing time', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('20:00', 5), pg_temp.at('23:00', 5), i.ben)));
  perform pg_temp.record('T21a', 'End time equal to start time', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('16:00', 5), pg_temp.at('16:00', 5), i.ben)));
  perform pg_temp.record('T21b', 'End time earlier than start time', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('17:00', 5), pg_temp.at('15:00', 5), i.ben)));
  perform pg_temp.record('T22', 'Date and time already past', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('14:00', -31), pg_temp.at('16:00', -31), i.ben)));

  -- T23: same free slot twice. The first is kept, the second must be refused.
  v_first := pg_temp.attempt(i.ana, pg_temp.booking(i.court, pg_temp.at('08:00', 6), pg_temp.at('10:00', 6), i.ana), true);
  v_second := pg_temp.attempt(i.ben, pg_temp.booking(i.court, pg_temp.at('08:00', 6), pg_temp.at('10:00', 6), i.ben));
  perform pg_temp.record('T23', 'Two requests for the same free slot (one after the other)', 'accepted then rejected',
    case when v_first = 'accepted' and v_second like 'rejected%' then 'accepted then rejected: ' || v_second
         else v_first || ' / ' || v_second end);

  -- T24: a block is added over a pending request, then the approval is tried.
  perform pg_temp.attempt(i.ana, pg_temp.booking(i.clubhouse, pg_temp.at('14:00', 7), pg_temp.at('16:00', 7), i.ana), true);
  select reservation_id into v_other from public.reservations
    where amenity_id = i.clubhouse and start_at = pg_temp.at('14:00', 7);
  perform pg_temp.attempt(i.admin, format(
    'insert into public.blocked_dates (amenity_id, start_at, end_at, reason, created_by) values (%s, %L, %L, ''Repairs'', %L)',
    i.clubhouse, pg_temp.at('13:00', 7), pg_temp.at('17:00', 7), i.admin), true);
  perform pg_temp.record('T24', 'Approval after a blocked date was added over the request', 'rejected',
    pg_temp.attempt(i.admin, format('update public.reservations set status = ''approved'' where reservation_id = %s', v_other)));

  -- T25: walk-in encoded by the administrator over the approved booking.
  perform pg_temp.record('T25', 'Walk-in that overlaps an approved booking', 'rejected',
    pg_temp.attempt(i.admin, format(
      'insert into public.reservations (amenity_id, created_by, start_at, end_at, guest_name) values (%s, %L, %L, %L, ''Walk-in Guest'')',
      i.clubhouse, i.admin, pg_temp.at('15:00'), pg_temp.at('17:00'))));

  perform pg_temp.record('T26', 'Starts before midnight and ends after midnight', 'rejected',
    pg_temp.attempt(i.ben, pg_temp.booking(i.clubhouse, pg_temp.at('22:00', 8), pg_temp.at('02:00', 9), i.ben)));

  -- T27, T28: 10 of the 20 tables are committed at the pool, 14:00 to 18:00 on
  -- day 10. A court booking at the same time asks for 10, then 11.
  perform pg_temp.attempt(i.ana, pg_temp.booking(i.pool, pg_temp.at('14:00', 10), pg_temp.at('18:00', 10), i.ana), true);
  select reservation_id into v_other from public.reservations where amenity_id = i.pool and start_at = pg_temp.at('14:00', 10);
  perform pg_temp.attempt(i.ana, format(
    'insert into public.reservation_equipment (reservation_id, equipment_id, quantity) values (%s, %s, 10)', v_other, i.tables), true);
  perform pg_temp.attempt(i.ben, pg_temp.booking(i.court, pg_temp.at('14:00', 10), pg_temp.at('18:00', 10), i.ben), true);
  select reservation_id into v_other from public.reservations where amenity_id = i.court and start_at = pg_temp.at('14:00', 10);
  perform pg_temp.record('T27', 'Equipment within quantity (10 committed + 10 of 20)', 'accepted',
    pg_temp.attempt(i.ben, format(
      'insert into public.reservation_equipment (reservation_id, equipment_id, quantity) values (%s, %s, 10)', v_other, i.tables)));
  perform pg_temp.record('T28', 'Equipment above quantity (10 committed + 11 of 20)', 'rejected',
    pg_temp.attempt(i.ben, format(
      'insert into public.reservation_equipment (reservation_id, equipment_id, quantity) values (%s, %s, 11)', v_other, i.tables)));

  -- T29: all 20 tables committed 08:00 to 10:00 on day 11, 20 asked at 14:00 to 18:00.
  perform pg_temp.attempt(i.ana, pg_temp.booking(i.court, pg_temp.at('08:00', 11), pg_temp.at('10:00', 11), i.ana), true);
  select reservation_id into v_other from public.reservations where amenity_id = i.court and start_at = pg_temp.at('08:00', 11);
  perform pg_temp.attempt(i.ana, format(
    'insert into public.reservation_equipment (reservation_id, equipment_id, quantity) values (%s, %s, 20)', v_other, i.tables), true);
  perform pg_temp.attempt(i.ben, pg_temp.booking(i.court, pg_temp.at('14:00', 11), pg_temp.at('18:00', 11), i.ben), true);
  select reservation_id into v_other from public.reservations where amenity_id = i.court and start_at = pg_temp.at('14:00', 11);
  perform pg_temp.record('T29', 'Equipment committed only in a non-overlapping slot', 'accepted',
    pg_temp.attempt(i.ben, format(
      'insert into public.reservation_equipment (reservation_id, equipment_id, quantity) values (%s, %s, 20)', v_other, i.tables)));

  -- T30: 10 + 10 of 15 chairs in two overlapping bookings, one after the other.
  perform pg_temp.attempt(i.ana, pg_temp.booking(i.pool, pg_temp.at('10:00', 12), pg_temp.at('12:00', 12), i.ana), true);
  select reservation_id into v_other from public.reservations where amenity_id = i.pool and start_at = pg_temp.at('10:00', 12);
  v_first := pg_temp.attempt(i.ana, format(
    'insert into public.reservation_equipment (reservation_id, equipment_id, quantity) values (%s, %s, 10)', v_other, i.chairs), true);
  perform pg_temp.attempt(i.ben, pg_temp.booking(i.court, pg_temp.at('10:00', 12), pg_temp.at('12:00', 12), i.ben), true);
  select reservation_id into v_other from public.reservations where amenity_id = i.court and start_at = pg_temp.at('10:00', 12);
  v_second := pg_temp.attempt(i.ben, format(
    'insert into public.reservation_equipment (reservation_id, equipment_id, quantity) values (%s, %s, 10)', v_other, i.chairs));
  perform pg_temp.record('T30', 'Two requests that together exceed the chairs owned (one after the other)', 'accepted then rejected',
    case when v_first = 'accepted' and v_second like 'rejected%' then 'accepted then rejected: ' || v_second
         else v_first || ' / ' || v_second end);

  ----------------------------------------------------------------------
  -- Fee checks (FR-14)
  ----------------------------------------------------------------------
  -- Clubhouse 14:00 to 18:00 for a resident: 4 hours x 500 = 2000, deposit 1000.
  select total_fee into v_fee from public.reservations where reservation_id = v_existing;
  perform pg_temp.record('F01', 'Resident fee: 4 hours x 500', '2000.00', v_fee::text);
  select deposit into v_fee from public.reservations where reservation_id = v_existing;
  perform pg_temp.record('F02', 'Deposit copied from the amenity', '1000.00', v_fee::text);
  -- A guest pays the non-resident rate: court 1.5 hours x 150 = 225.
  perform pg_temp.attempt(i.admin, format(
    'insert into public.reservations (amenity_id, created_by, start_at, end_at, guest_name) values (%s, %L, %L, %L, ''Fee Guest'')',
    i.court, i.admin, pg_temp.at('06:00', 13), pg_temp.at('07:30', 13)), true);
  select total_fee into v_fee from public.reservations where guest_name = 'Fee Guest';
  perform pg_temp.record('F03', 'Guest fee: 1.5 hours x 150', '225.00', v_fee::text);
  -- Pool 14:00 to 18:00 with 10 tables: 4 x 200 + 10 x 50 = 1300.
  select total_fee into v_fee from public.reservations where amenity_id = i.pool and start_at = pg_temp.at('14:00', 10);
  perform pg_temp.record('F04', 'Fee with equipment: 4 x 200 + 10 x 50', '1300.00', v_fee::text);
  -- A resident cannot type their own price.
  perform pg_temp.attempt(i.ben, format(
    'insert into public.reservations (amenity_id, user_id, created_by, start_at, end_at, total_fee, deposit)
     values (%s, %L, %L, %L, %L, 1, 0)', i.clubhouse, i.ben, i.ben, pg_temp.at('08:00', 14), pg_temp.at('10:00', 14)), true);
  select total_fee into v_fee from public.reservations where amenity_id = i.clubhouse and start_at = pg_temp.at('08:00', 14);
  perform pg_temp.record('F05', 'A typed fee is overwritten by the database', '1000.00', v_fee::text);
end;
$$;

------------------------------------------------------------------------
-- Role access tests (R01 onward)
------------------------------------------------------------------------
do $$
declare
  i record;
  v_ana_res bigint;
  v_ben_res bigint;
  v_payment bigint;
  v_count bigint;
  v_text text;
begin
  select * into i from ids;
  select min(reservation_id) into v_ana_res from public.reservations where user_id = i.ana and status = 'approved';
  select min(reservation_id) into v_ben_res from public.reservations where user_id = i.ben and status = 'pending';

  -- Residents
  perform pg_temp.record('R01', 'Resident reads another resident''s reservation', 'no rows',
    pg_temp.attempt(i.ben, format('update public.reservations set status = status where reservation_id = %s', v_ana_res)));
  perform set_config('request.jwt.claim.sub', i.ben::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', i.ben)::text, true);
  set local role authenticated;
  select count(*) into v_count from public.reservations where user_id <> i.ben or user_id is null;
  reset role;
  perform pg_temp.record('R02', 'Resident sees only their own reservations', '0', v_count::text);
  set local role authenticated;
  select count(*) into v_count from public.users where user_id <> i.ben;
  reset role;
  perform pg_temp.record('R03', 'Resident sees only their own user row', '0', v_count::text);
  set local role authenticated;
  select count(*) into v_count from public.audit_logs;
  reset role;
  perform pg_temp.record('R04', 'Resident cannot read the audit log', '0', v_count::text);
  set local role authenticated;
  select count(*) into v_count from public.blocked_dates;
  reset role;
  perform pg_temp.record('R05', 'Resident cannot read blocked dates directly', '0', v_count::text);
  set local role authenticated;
  select count(*) into v_count from public.availability;
  reset role;
  perform pg_temp.record('R06', 'Resident can read the availability view', 'yes', case when v_count > 0 then 'yes' else 'no' end);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);

  perform pg_temp.record('R07', 'Resident makes themselves an administrator', 'rejected',
    pg_temp.attempt(i.ben, format('update public.users set role = ''admin'' where user_id = %L', i.ben)));
  perform pg_temp.record('R08', 'Unverified resident marks themselves verified', 'rejected',
    pg_temp.attempt(i.newbie, format(
      'update public.users set residency_status = ''verified'', resident_type = ''homeowner'' where user_id = %L', i.newbie)));
  perform pg_temp.record('R09', 'Unverified resident makes a reservation', 'rejected',
    pg_temp.attempt(i.newbie, pg_temp.booking(i.court, pg_temp.at('08:00', 15), pg_temp.at('09:00', 15), i.newbie)));
  -- The database ignores the name that was sent and books for the signed-in
  -- resident, so nothing may be saved under Ana's name here.
  perform pg_temp.attempt(i.ben, pg_temp.booking(i.court, pg_temp.at('08:00', 15), pg_temp.at('09:00', 15), i.ana), true);
  select count(*) into v_count from public.reservations where user_id = i.ana and start_at = pg_temp.at('08:00', 15);
  perform pg_temp.record('R10', 'Resident books in another resident''s name', '0', v_count::text);
  perform pg_temp.record('R11', 'Resident approves their own request', 'rejected',
    pg_temp.attempt(i.ben, format('update public.reservations set status = ''approved'' where reservation_id = %s', v_ben_res)));
  perform pg_temp.record('R12', 'Resident cancels their own pending request', 'accepted',
    pg_temp.attempt(i.ben, format('update public.reservations set status = ''cancelled'' where reservation_id = %s', v_ben_res)));
  perform pg_temp.record('R13', 'Resident cancels an approved reservation', 'no rows',
    pg_temp.attempt(i.ana, format('update public.reservations set status = ''cancelled'' where reservation_id = %s', v_ana_res)));
  perform pg_temp.record('R14', 'Resident adds an amenity', 'rejected',
    pg_temp.attempt(i.ben, 'insert into public.amenities (name, type, open_time, close_time) values (''X'', ''court'', ''08:00'', ''09:00'')'));
  perform pg_temp.record('R15', 'Resident submits proof of payment for own reservation', 'accepted',
    pg_temp.attempt(i.ana, format(
      'insert into public.payments (reservation_id, amount, method, proof_url) values (%s, 2000, ''e-wallet'', ''x/y.jpg'')', v_ana_res), true));
  select max(payment_id) into v_payment from public.payments where reservation_id = v_ana_res;
  select status into v_text from public.payments where payment_id = v_payment;
  perform pg_temp.record('R16', 'A resident''s payment is saved as submitted, never recorded', 'submitted', v_text);
  perform pg_temp.record('R17', 'Resident submits a payment for someone else''s reservation', 'rejected',
    pg_temp.attempt(i.ben, format(
      'insert into public.payments (reservation_id, amount, method) values (%s, 100, ''cash'')', v_ana_res)));
  perform pg_temp.record('R18', 'Resident marks their own payment as recorded', 'no rows',
    pg_temp.attempt(i.ana, format('update public.payments set status = ''recorded'' where payment_id = %s', v_payment)));

  perform set_config('request.jwt.claim.sub', i.ben::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', i.ben)::text, true);
  set local role authenticated;
  select count(*) into v_count from public.guard_find_reservation('RB-0001');
  reset role;
  perform pg_temp.record('R18b', 'Resident gets nothing from the guard lookup', '0', v_count::text);

  -- Guard
  perform pg_temp.record('R19', 'Guard changes a reservation', 'no rows',
    pg_temp.attempt(i.guard, format('update public.reservations set status = ''cancelled'' where reservation_id = %s', v_ana_res)));
  perform pg_temp.record('R20', 'Guard adds a reservation', 'rejected',
    pg_temp.attempt(i.guard, pg_temp.booking(i.court, pg_temp.at('08:00', 15), pg_temp.at('09:00', 15), i.guard)));
  perform pg_temp.record('R21', 'Guard records a payment', 'rejected',
    pg_temp.attempt(i.guard, format(
      'insert into public.payments (reservation_id, amount, method, status) values (%s, 100, ''cash'', ''recorded'')', v_ana_res)));
  perform set_config('request.jwt.claim.sub', i.guard::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', i.guard)::text, true);
  set local role authenticated;
  select count(*) into v_count from public.users where user_id <> i.guard;
  reset role;
  perform pg_temp.record('R22', 'Guard cannot read other people''s accounts', '0', v_count::text);
  set local role authenticated;
  select count(*) into v_count from public.guard_today;
  reset role;
  perform pg_temp.record('R22b', 'Guard reads today''s approved list without an error', 'ok', 'ok');
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);

  -- The shared booking function saves the request and its equipment together.
  perform pg_temp.record('R22c', 'Booking function: request with equipment is saved', 'accepted',
    pg_temp.attempt(i.ben, format(
      'select public.request_reservation(%s, %L, %L, %L::jsonb)',
      i.court, pg_temp.at('08:00', 16), pg_temp.at('09:00', 16),
      json_build_array(json_build_object('equipment_id', i.tables, 'quantity', 5))::text)));
  perform pg_temp.attempt(i.ben, format(
    'select public.request_reservation(%s, %L, %L, %L::jsonb)',
    i.court, pg_temp.at('08:00', 16), pg_temp.at('09:00', 16),
    json_build_array(json_build_object('equipment_id', i.tables, 'quantity', 21))::text), true);
  select count(*) into v_count from public.reservations where amenity_id = i.court and start_at = pg_temp.at('08:00', 16);
  perform pg_temp.record('R22d', 'Booking function: nothing is saved when the equipment is refused', '0', v_count::text);
  perform pg_temp.record('R22e', 'Booking function: an overlap gets a plain message', 'rejected: That time overlaps',
    pg_temp.attempt(i.ben, format(
      'select public.request_reservation(%s, %L, %L)', i.clubhouse, pg_temp.at('15:00'), pg_temp.at('17:00'))));

  -- A rejected resident who uploads a new proof goes back to pending.
  perform pg_temp.attempt(i.admin, format(
    'update public.users set residency_status = ''rejected'', residency_note = ''Blurry photo'' where user_id = %L', i.newbie), true);
  perform pg_temp.attempt(i.newbie, format(
    'update public.users set proof_of_residency_url = ''new/proof.jpg'' where user_id = %L', i.newbie), true);
  select residency_status into v_text from public.users where user_id = i.newbie;
  perform pg_temp.record('R22f', 'Rejected resident uploads a new proof: back to pending', 'pending', v_text);

  -- Administrator, and the audit trail
  perform pg_temp.record('R23', 'Administrator records the submitted payment', 'accepted',
    pg_temp.attempt(i.admin, format('update public.payments set status = ''recorded'' where payment_id = %s', v_payment), true));
  perform pg_temp.record('R24', 'Administrator deletes a payment', 'rejected',
    pg_temp.attempt(i.admin, format('delete from public.payments where payment_id = %s', v_payment)));
  perform pg_temp.record('R25', 'Administrator rejects a request without a reason', 'rejected',
    pg_temp.attempt(i.admin, format('update public.reservations set status = ''rejected'' where reservation_id = %s', v_ben_res)));
  perform pg_temp.record('R26', 'Administrator changes their own role', 'rejected',
    pg_temp.attempt(i.admin, format('update public.users set role = ''resident'' where user_id = %L', i.admin)));
  perform pg_temp.record('R27', 'Administrator edits the audit log', 'rejected',
    pg_temp.attempt(i.admin, 'update public.audit_logs set action = ''x'''));
  perform pg_temp.record('R28', 'Administrator blocks a date over an approved reservation', 'rejected',
    pg_temp.attempt(i.admin, format(
      'insert into public.blocked_dates (amenity_id, start_at, end_at, reason, created_by) values (%s, %L, %L, ''Late block'', %L)',
      i.clubhouse, pg_temp.at('15:00'), pg_temp.at('16:00'), i.admin)));

  select count(*) into v_count from public.audit_logs
    where action = 'approve_reservation' and user_id = i.admin and record_id = v_ana_res::text;
  perform pg_temp.record('R29', 'Approving a request is in the audit log', '1', v_count::text);
  select count(*) into v_count from public.audit_logs
    where action = 'record_payment' and user_id = i.admin and record_id = v_payment::text;
  perform pg_temp.record('R30', 'Recording a payment is in the audit log', '1', v_count::text);
  select count(*) into v_count from public.ledger_entries where payment_id = v_payment and entry_type = 'income' and amount = 2000;
  perform pg_temp.record('R31', 'A recorded fee payment becomes ledger income', '1', v_count::text);
  perform pg_temp.attempt(i.admin, format(
    'update public.payments set status = ''void'', void_reason = ''Wrong amount'' where payment_id = %s', v_payment), true);
  select count(*) into v_count from public.ledger_entries where payment_id = v_payment and is_void;
  perform pg_temp.record('R32', 'Voiding the payment voids its ledger income', '1', v_count::text);
  select reference_no into v_text from public.reservations where reservation_id = v_ana_res;
  perform pg_temp.record('R33', 'An approved reservation has a reference number', 'RB-', coalesce(v_text, 'none'));
end;
$$;

------------------------------------------------------------------------
-- Down payment (D01 to D04) and hold expiry (D05 to D09)
------------------------------------------------------------------------
do $$
declare
  i record;
  v_res bigint;
  v_stale bigint;
  v_proof bigint;
  v_walkin bigint;
  v_fresh bigint;
  v_old bigint;
  v_text text;
  v_seq_before bigint;
begin
  select * into i from ids;
  -- The court asks for 50 percent. A 3 hour booking costs 300, so 150 is due.
  update public.amenities set downpayment_percent = 50 where amenity_id = i.court;

  perform pg_temp.attempt(i.ana, pg_temp.booking(i.court, pg_temp.at('08:00', 20), pg_temp.at('11:00', 20), i.ana), true);
  select reservation_id into v_res from public.reservations where amenity_id = i.court and start_at = pg_temp.at('08:00', 20);
  select last_value into v_seq_before from public.reservation_reference_seq;
  perform pg_temp.record('D01', 'Approval with no down payment', 'rejected: Record the down payment first',
    pg_temp.attempt(i.admin, format('update public.reservations set status = ''approved'' where reservation_id = %s', v_res)));
  perform pg_temp.attempt(i.admin, format(
    'insert into public.payments (reservation_id, amount, method, status) values (%s, 100, ''cash'', ''recorded'')', v_res), true);
  perform pg_temp.record('D02', 'Approval with 100 of the 150 down payment', 'rejected: Record the down payment first',
    pg_temp.attempt(i.admin, format('update public.reservations set status = ''approved'' where reservation_id = %s', v_res)));
  -- Both refused approvals above must not have used a reference number.
  perform pg_temp.record('D04', 'Refused approvals do not use a reference number', 'unchanged',
    case when (select last_value from public.reservation_reference_seq) = v_seq_before then 'unchanged' else 'used' end);
  perform pg_temp.attempt(i.admin, format(
    'insert into public.payments (reservation_id, amount, method, status) values (%s, 50, ''cash'', ''recorded'')', v_res), true);
  perform pg_temp.record('D03', 'Approval with the full 150 down payment', 'accepted',
    pg_temp.attempt(i.admin, format('update public.reservations set status = ''approved'' where reservation_id = %s', v_res)));

  -- Hold expiry. Four requests are made, then three are aged by 49 hours.
  perform pg_temp.attempt(i.ana, pg_temp.booking(i.court, pg_temp.at('08:00', 21), pg_temp.at('09:00', 21), i.ana), true);
  perform pg_temp.attempt(i.ben, pg_temp.booking(i.court, pg_temp.at('10:00', 21), pg_temp.at('11:00', 21), i.ben), true);
  perform pg_temp.attempt(i.admin, format(
    'insert into public.reservations (amenity_id, created_by, start_at, end_at, guest_name) values (%s, %L, %L, %L, ''Hold Guest'')',
    i.court, i.admin, pg_temp.at('12:00', 21), pg_temp.at('13:00', 21)), true);
  perform pg_temp.attempt(i.ana, pg_temp.booking(i.court, pg_temp.at('08:00', 22), pg_temp.at('09:00', 22), i.ana), true);
  select reservation_id into v_stale from public.reservations where amenity_id = i.court and start_at = pg_temp.at('08:00', 21);
  select reservation_id into v_proof from public.reservations where amenity_id = i.court and start_at = pg_temp.at('10:00', 21);
  select reservation_id into v_walkin from public.reservations where amenity_id = i.court and start_at = pg_temp.at('12:00', 21);
  select reservation_id into v_fresh from public.reservations where amenity_id = i.court and start_at = pg_temp.at('08:00', 22);
  perform pg_temp.attempt(i.ben, format(
    'insert into public.payments (reservation_id, amount, method) values (%s, 150, ''cash'')', v_proof), true);

  -- created_at cannot be edited, so the rule that protects it is switched off for this one update.
  alter table public.reservations disable trigger reservations_before_save;
  update public.reservations set created_at = now() - interval '49 hours'
    where reservation_id in (v_stale, v_proof, v_walkin);
  alter table public.reservations enable trigger reservations_before_save;
  perform public.expire_stale_holds();

  select status into v_text from public.reservations where reservation_id = v_stale;
  perform pg_temp.record('D05', 'No proof after 49 hours: cancelled', 'cancelled', v_text);
  select status into v_text from public.reservations where reservation_id = v_proof;
  perform pg_temp.record('D06', 'Proof sent: stays pending', 'pending', v_text);
  select status into v_text from public.reservations where reservation_id = v_walkin;
  perform pg_temp.record('D07', 'Administrator walk-in: stays pending', 'pending', v_text);
  select status into v_text from public.reservations where reservation_id = v_fresh;
  perform pg_temp.record('D08', 'New request: stays pending', 'pending', v_text);

  -- A booking for a time held by an expired request is accepted without waiting for the schedule.
  perform pg_temp.attempt(i.ana, pg_temp.booking(i.court, pg_temp.at('14:00', 23), pg_temp.at('15:00', 23), i.ana), true);
  select reservation_id into v_old from public.reservations where amenity_id = i.court and start_at = pg_temp.at('14:00', 23);
  alter table public.reservations disable trigger reservations_before_save;
  update public.reservations set created_at = now() - interval '49 hours' where reservation_id = v_old;
  alter table public.reservations enable trigger reservations_before_save;
  perform pg_temp.record('D09', 'Same time as an expired request', 'accepted',
    pg_temp.attempt(i.ben, pg_temp.booking(i.court, pg_temp.at('14:00', 23), pg_temp.at('15:00', 23), i.ben)));
end;
$$;

------------------------------------------------------------------------
-- Usernames (U01 to U09)
------------------------------------------------------------------------
do $$
declare
  i record;
  v_text text;
  v_bool boolean;
begin
  select * into i from ids;
  update public.users set username = 'ana' where user_id = i.ana;
  update public.users set username = 'ben' where user_id = i.ben;

  -- Before anyone is signed in (the anon role), as the login form does.
  set local role anon;
  select public.login_email('  ANA ') into v_text;
  reset role;
  perform pg_temp.record('U01', 'Login lookup ignores case and spaces', 'test.ana@reserba.test', coalesce(v_text, 'none'));
  set local role anon;
  select public.login_email('nobody') into v_text;
  reset role;
  perform pg_temp.record('U02', 'Unknown username gives nothing', 'none', coalesce(v_text, 'none'));

  set local role anon;
  select public.username_available('Fresh.name') into v_bool;
  reset role;
  perform pg_temp.record('U03', 'A free username is available', 'true', v_bool::text);
  set local role anon;
  select concat_ws(',', public.username_available('ana'), public.username_available('admin'), public.username_available('ab'),
                   public.username_available('has space')) into v_text;
  reset role;
  perform pg_temp.record('U04', 'Taken, reserved, too short, and bad characters are not available', 'f,f,f,f', v_text);

  perform pg_temp.record('U05', 'Two people cannot share a username', 'rejected',
    pg_temp.attempt(i.admin, format('update public.users set username = ''ana'' where user_id = %L', i.ben)));
  perform pg_temp.record('U06', 'A resident can change their own username', 'accepted',
    pg_temp.attempt(i.ana, format('update public.users set username = ''ana2'' where user_id = %L', i.ana)));
  perform pg_temp.record('U07', 'An administrator can change a username', 'accepted',
    pg_temp.attempt(i.admin, format('update public.users set username = ''ana.r'' where user_id = %L', i.ana)));

  -- Sign-up with the username in the form data, as the browser sends it.
  begin
    insert into auth.users (id, email, raw_user_meta_data) values
      ('00000000-0000-4000-a000-000000000010', 'reserved@reserba.test',
       '{"full_name": "Reserved Name", "consent": "true", "username": "Admin"}');
    v_text := 'accepted';
  exception when others then
    v_text := 'rejected: ' || sqlerrm;
  end;
  perform pg_temp.record('U08', 'Sign-up with a reserved username', 'rejected: That username is reserved', v_text);
  insert into auth.users (id, email, raw_user_meta_data) values
    ('00000000-0000-4000-a000-000000000011', 'zed@reserba.test',
     '{"full_name": "Zed Resident", "consent": "true", "username": " Zed_1 "}');
  select username into v_text from public.users where user_id = '00000000-0000-4000-a000-000000000011';
  perform pg_temp.record('U09', 'Sign-up stores the username in lowercase', 'zed_1', coalesce(v_text, 'none'));
end;
$$;

------------------------------------------------------------------------
-- Password reset and lock by an administrator (A01 to A07, L01 to L06)
-- and guard duty (G01 to G08)
------------------------------------------------------------------------
do $$
declare
  i record;
  v_text text;
  v_count bigint;
  v_bool boolean;
  v_until timestamptz;
begin
  select * into i from ids;
  -- A second administrator, to be the target in A05 and L05.
  insert into auth.users (id, email, raw_user_meta_data) values
    ('00000000-0000-4000-a000-000000000020', 'second.admin@reserba.test', '{"full_name": "Second Admin", "consent": "true"}');
  update public.users set role = 'admin' where user_id = '00000000-0000-4000-a000-000000000020';
  update auth.users set encrypted_password = 'old' where id = i.guard;
  insert into auth.sessions (user_id) values (i.guard), (i.guard);

  perform pg_temp.record('A01', 'Administrator resets a guard''s password', 'accepted',
    pg_temp.attempt(i.admin, format('select public.admin_reset_password(%L, ''temp-pass-123'')', i.guard), true));
  select (extensions.crypt('temp-pass-123', encrypted_password) = encrypted_password)::text into v_text from auth.users where id = i.guard;
  perform pg_temp.record('A02', 'The new password is stored hashed and checks out', 'true', v_text);
  select count(*) into v_count from auth.sessions where user_id = i.guard;
  perform pg_temp.record('A03', 'The reset ends the person''s open sessions', '0', v_count::text);
  perform pg_temp.record('A04', 'A resident cannot reset a password', 'rejected: Only an administrator',
    pg_temp.attempt(i.ana, format('select public.admin_reset_password(%L, ''temp-pass-123'')', i.ben)));
  perform pg_temp.record('A05', 'Resetting another administrator''s password is refused', 'rejected: An administrator',
    pg_temp.attempt(i.admin, 'select public.admin_reset_password(''00000000-0000-4000-a000-000000000020'', ''temp-pass-123'')'));
  perform pg_temp.record('A05b', 'Resetting your own password here is refused', 'rejected: Change your own password',
    pg_temp.attempt(i.admin, format('select public.admin_reset_password(%L, ''temp-pass-123'')', i.admin)));
  perform pg_temp.record('A06', 'A password shorter than 8 characters is refused', 'rejected: The password needs',
    pg_temp.attempt(i.admin, format('select public.admin_reset_password(%L, ''short'')', i.ben)));
  select count(*) into v_count from public.audit_logs where action = 'reset_password' and record_id = i.guard::text and user_id = i.admin;
  perform pg_temp.record('A07', 'The reset is in the audit log', '1', v_count::text);

  perform pg_temp.record('L01', 'Administrator locks a resident', 'accepted',
    pg_temp.attempt(i.admin, format('select public.admin_set_locked(%L, true)', i.ben), true));
  select is_locked into v_bool from public.users where user_id = i.ben;
  select banned_until into v_until from auth.users where id = i.ben;
  perform pg_temp.record('L02', 'The account is marked locked and the login is banned', 'true',
    (v_bool and v_until > now() + interval '50 years')::text);
  perform pg_temp.record('L03', 'A resident cannot unlock themselves', 'rejected: An account is locked or unlocked',
    pg_temp.attempt(i.ben, format('update public.users set is_locked = false where user_id = %L', i.ben)));
  perform pg_temp.record('L04', 'An administrator cannot change the flag directly either', 'rejected: An account is locked or unlocked',
    pg_temp.attempt(i.admin, format('update public.users set is_locked = true where user_id = %L', i.ana)));
  perform pg_temp.record('L05', 'Another administrator cannot be locked', 'rejected: An administrator account',
    pg_temp.attempt(i.admin, 'select public.admin_set_locked(''00000000-0000-4000-a000-000000000020'', true)'));
  perform pg_temp.record('L05b', 'You cannot lock yourself', 'rejected: You cannot lock your own account',
    pg_temp.attempt(i.admin, format('select public.admin_set_locked(%L, true)', i.admin)));
  perform pg_temp.attempt(i.admin, format('select public.admin_set_locked(%L, false)', i.ben), true);
  select (not is_locked)::text into v_text from public.users where user_id = i.ben;
  select (banned_until is null)::text into v_bool from auth.users where id = i.ben;
  perform pg_temp.record('L06', 'Unlocking clears the flag and the ban', 'true,true', v_text || ',' || v_bool::text);

  -- Guard duty
  perform pg_temp.record('G01', 'A guard checks in', 'accepted',
    pg_temp.attempt(i.guard, 'select public.guard_check_in()', true));
  perform pg_temp.attempt(i.guard, 'select public.guard_check_in()', true);
  select count(*) into v_count from public.guard_duty where user_id = i.guard and checked_out_at is null;
  perform pg_temp.record('G02', 'Checking in twice keeps one open shift', '1', v_count::text);
  perform set_config('request.jwt.claim.sub', i.ben::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', i.ben)::text, true);
  set local role authenticated;
  select full_name into v_text from public.guard_on_duty;
  reset role;
  perform pg_temp.record('G03', 'A resident sees who is on duty', 'Test Guard', coalesce(v_text, 'nobody'));
  perform pg_temp.record('G04', 'A resident cannot check in', 'rejected: Only a guard',
    pg_temp.attempt(i.ben, 'select public.guard_check_in()'));
  perform pg_temp.record('G05', 'A resident cannot write the duty table directly', 'rejected',
    pg_temp.attempt(i.ben, format('insert into public.guard_duty (user_id) values (%L)', i.ben)));
  perform pg_temp.record('G06', 'A guard checks out', 'accepted',
    pg_temp.attempt(i.guard, 'select public.guard_check_out()', true));
  select count(*) into v_count from public.guard_on_duty;
  perform pg_temp.record('G07', 'Nobody is on duty after checking out', '0', v_count::text);
  -- A shift left open for 20 hours does not count as on duty, and a new check-in closes it.
  insert into public.guard_duty (user_id, checked_in_at) values (i.guard, now() - interval '20 hours');
  select count(*) into v_count from public.guard_on_duty;
  perform pg_temp.attempt(i.guard, 'select public.guard_check_in()', true);
  select count(*) into v_text from public.guard_duty where user_id = i.guard and checked_out_at is null;
  perform pg_temp.record('G08', 'An old open shift is not on duty; a new check-in closes it', '0,1', v_count::text || ',' || v_text);
end;
$$;

------------------------------------------------------------------------
-- Delete my account (X01 to X08)
------------------------------------------------------------------------
do $$
declare
  i record;
  v_new constant uuid := '00000000-0000-4000-a000-000000000030';
  v_text text;
  v_count bigint;
begin
  select * into i from ids;
  insert into auth.users (id, email, raw_user_meta_data) values
    (v_new, 'delete.me@reserba.test', '{"full_name": "Delia Delete", "consent": "true", "username": "delme", "contact_no": "0917", "address": "B9 L9"}');
  update public.users set residency_status = 'verified', resident_type = 'homeowner' where user_id = v_new;
  insert into auth.sessions (user_id) values (v_new);
  insert into auth.identities (user_id, identity_data) values (v_new, '{"email": "delete.me@reserba.test"}');
  perform pg_temp.attempt(v_new, pg_temp.booking(i.court, pg_temp.at('08:00', 40), pg_temp.at('09:00', 40), v_new), true);

  perform pg_temp.record('X01', 'An administrator cannot delete their account here', 'rejected: An administrator account',
    pg_temp.attempt(i.admin, 'select public.delete_my_account()'));
  perform pg_temp.record('X02', 'An approved upcoming reservation blocks deletion', 'rejected: You have an approved reservation',
    pg_temp.attempt(i.ana, 'select public.delete_my_account()'));
  perform pg_temp.record('X03', 'A resident deletes their account', 'accepted',
    pg_temp.attempt(v_new, 'select public.delete_my_account()', true));
  select concat_ws('|', full_name, coalesce(username, 'null'), coalesce(contact_no, 'null'), coalesce(address, 'null'),
                   (email like 'deleted-%@deleted.invalid')::text) into v_text from public.users where user_id = v_new;
  perform pg_temp.record('X04', 'Personal details are removed from the user row', 'Deleted user|null|null|null|true', v_text);
  select concat_ws('|', (email like 'deleted-%@deleted.invalid')::text, (banned_until > now() + interval '50 years')::text,
                   (select count(*) from auth.sessions where user_id = v_new)::text,
                   (select count(*) from auth.identities where user_id = v_new)::text,
                   coalesce(encrypted_password, 'null')) into v_text from auth.users where id = v_new;
  perform pg_temp.record('X05', 'The login is emptied, banned, and has no sessions or identities', 'true|true|0|0|', v_text);
  select status into v_text from public.reservations where user_id = v_new;
  perform pg_temp.record('X06', 'Their waiting request is cancelled and the row is kept', 'cancelled', coalesce(v_text, 'none'));
  select count(*) into v_count from public.audit_logs where action = 'delete_account' and record_id = v_new::text;
  perform pg_temp.record('X07', 'The deletion is in the audit log', '1', v_count::text);
  perform pg_temp.record('X08', 'The username can be used again', 'true', public.username_available('delme')::text);
end;
$$;

------------------------------------------------------------------------
-- Choosing a username once (U10 to U14)
------------------------------------------------------------------------
do $$
declare
  i record;
  v_text text;
begin
  select * into i from ids;
  -- i.newbie signed up with no username (like an account from before usernames).
  select coalesce(username, 'none') into v_text from public.users where user_id = i.newbie;
  perform pg_temp.record('U10', 'An older account has no username', 'none', v_text);
  perform pg_temp.record('U11', 'A person with no username cannot take a reserved one', 'rejected: That username is reserved',
    pg_temp.attempt(i.newbie, format('update public.users set username = ''admin'' where user_id = %L', i.newbie)));
  perform pg_temp.record('U12', 'A person with no username cannot take one that is taken', 'rejected',
    pg_temp.attempt(i.newbie, format('update public.users set username = ''ben'' where user_id = %L', i.newbie)));
  perform pg_temp.record('U13', 'A person with no username chooses one', 'accepted',
    pg_temp.attempt(i.newbie, format('update public.users set username = ''newbie.pat'' where user_id = %L', i.newbie), true));
  perform pg_temp.record('U14', 'The person can change it again', 'accepted',
    pg_temp.attempt(i.newbie, format('update public.users set username = ''newbie.two'' where user_id = %L', i.newbie)));
end;
$$;

------------------------------------------------------------------------
-- Notifications (N01, N02) and the wrong-password timeout (W01, W02)
------------------------------------------------------------------------
do $$
declare
  i record;
  v_wait integer;
begin
  select * into i from ids;
  perform pg_temp.record('N01', 'A new request notifies an administrator', 'true',
    exists (select 1 from public.notifications where user_id = i.admin and message like 'New request:%')::text);
  perform pg_temp.record('N02', 'An approval notifies the resident', 'true',
    exists (select 1 from public.notifications where message like 'Approved:%')::text);

  for n in 1..4 loop
    perform public.login_failed('ben');
  end loop;
  perform pg_temp.record('W01', 'Four wrong passwords do not start a timeout', 'true',
    (not exists (select 1 from auth.users where id = i.ben and banned_until > now()))::text);
  v_wait := public.login_failed('ben');
  perform pg_temp.record('W02', 'The fifth wrong password bans the login for 5 minutes', '300,true',
    v_wait || ',' || exists (select 1 from auth.users where id = i.ben and banned_until > now())::text);
end;
$$;

select test_id, scenario, expected, actual, case when pass then 'PASS' else 'FAIL' end as result
from test_results
order by
  case left(test_id, 1) when 'T' then 1 when 'F' then 2 else 3 end,
  test_id;

select count(*) filter (where pass) as passed, count(*) filter (where not pass) as failed from test_results;

rollback;
