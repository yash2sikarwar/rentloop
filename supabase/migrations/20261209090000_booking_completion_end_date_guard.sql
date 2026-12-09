-- Prevent a renter from completing a booking before its rental end date has passed.
-- This guard runs separately from validate_booking_before_save() and other booking triggers.

CREATE OR REPLACE FUNCTION public.rentloop_validate_booking_completion_end_date()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
DECLARE
  v_effective_old_status text := coalesce(OLD.status, 'Confirmed');
  v_effective_new_status text := coalesce(NEW.status, v_effective_old_status);
BEGIN
  -- Only guard the Confirmed -> Completed transition.
  IF v_effective_old_status = 'Confirmed'
    AND v_effective_new_status = 'Completed' THEN
    -- A null end date cannot satisfy the requirement that the date be in the past.
    IF NEW.end_date IS NULL OR NEW.end_date >= CURRENT_DATE THEN
      RAISE EXCEPTION 'A booking can be completed only after its rental end date has passed.'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger AS trigger_row
    WHERE trigger_row.tgname = 'rentloop_booking_completion_end_date_guard'
      AND trigger_row.tgrelid = 'public.bookings'::pg_catalog.regclass
      AND NOT trigger_row.tgisinternal
  ) THEN
    CREATE TRIGGER rentloop_booking_completion_end_date_guard
      BEFORE UPDATE OF status ON public.bookings
      FOR EACH ROW
      EXECUTE FUNCTION public.rentloop_validate_booking_completion_end_date();
  END IF;
END;
$migration$;
