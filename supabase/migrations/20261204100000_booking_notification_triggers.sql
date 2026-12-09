-- RentLoop booking notification events.
-- This migration leaves bookings, its policies, and existing frontend flows unchanged.
-- Notification recipients are derived from the booking and its product.

-- A booking can generate at most one notification for each event type.
-- Existing duplicate (booking_id, type) rows must be reconciled before applying.
CREATE UNIQUE INDEX notifications_booking_type_uidx
  ON public.notifications (booking_id, type)
  WHERE booking_id IS NOT NULL;

CREATE FUNCTION public.rentloop_create_booking_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_recipient_id uuid;
  v_owner_id uuid;
  v_product_id uuid;
  v_product_name text;
  v_notification_type text;
  v_message text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'Pending'
      OR NEW.user_id IS NULL
      OR NEW.product_id IS NULL THEN
      RETURN NEW;
    END IF;

    SELECT p.owner_id, p.name
      INTO v_owner_id, v_product_name
      FROM public.products AS p
      WHERE p.id = NEW.product_id;

    -- A missing/deleted product or owner must not block the booking insert.
    IF NOT FOUND OR v_owner_id IS NULL THEN
      RETURN NEW;
    END IF;

    v_recipient_id := v_owner_id;
    v_notification_type := 'booking_request';
    v_message := 'You have a new booking request for '
      || coalesce(v_product_name, 'a product') || '.';

  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
      RETURN NEW;
    END IF;

    IF OLD.status = 'Pending' AND NEW.status = 'Confirmed' THEN
      v_recipient_id := NEW.user_id;
      v_notification_type := 'booking_confirmed';
      v_message := 'Your booking request was confirmed.';

    ELSIF OLD.status = 'Pending' AND NEW.status = 'Rejected' THEN
      v_recipient_id := NEW.user_id;
      v_notification_type := 'booking_rejected';
      v_message := 'Your booking request was rejected.';

    ELSIF OLD.status IN ('Pending', 'Confirmed') AND NEW.status = 'Cancelled' THEN
      v_product_id := coalesce(OLD.product_id, NEW.product_id);
      IF v_product_id IS NULL THEN
        RETURN NEW;
      END IF;

      SELECT p.owner_id, p.name
        INTO v_owner_id, v_product_name
        FROM public.products AS p
        WHERE p.id = v_product_id;

      -- No owner notification is possible if the product/owner is unavailable.
      IF NOT FOUND OR v_owner_id IS NULL THEN
        RETURN NEW;
      END IF;

      v_recipient_id := v_owner_id;
      v_notification_type := 'booking_cancelled';
      v_message := 'A renter cancelled the booking for '
        || coalesce(v_product_name, 'your product') || '.';

    ELSIF OLD.status = 'Confirmed' AND NEW.status = 'Completed' THEN
      v_recipient_id := NEW.user_id;
      v_notification_type := 'rental_completed';
      v_message := 'Your rental has been completed.';

    ELSE
      RETURN NEW;
    END IF;
  ELSE
    RETURN NEW;
  END IF;

  IF v_recipient_id IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (user_id, booking_id, type, message)
    VALUES (v_recipient_id, NEW.id, v_notification_type, v_message)
    ON CONFLICT (booking_id, type) WHERE booking_id IS NOT NULL
    DO NOTHING;

  RETURN NEW;
END;
$function$;

-- The trigger invokes this function; clients must not call it directly.
REVOKE ALL ON FUNCTION public.rentloop_create_booking_notification()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER rentloop_booking_notifications_after_change
  AFTER INSERT OR UPDATE OF status ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.rentloop_create_booking_notification();
