-- Product reviews are linked to a completed booking and publicly exposed only
-- through views that omit booking and reviewer identifiers.

CREATE TABLE public.product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL
    CONSTRAINT product_reviews_booking_id_fkey
    REFERENCES public.bookings(id) ON DELETE RESTRICT,
  product_id uuid
    CONSTRAINT product_reviews_product_id_fkey
    REFERENCES public.products(id) ON DELETE SET NULL,
  reviewer_id uuid NOT NULL
    CONSTRAINT product_reviews_reviewer_id_fkey
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  rating smallint NOT NULL
    CONSTRAINT product_reviews_rating_check CHECK (rating BETWEEN 1 AND 5),
  review text NOT NULL
    CONSTRAINT product_reviews_review_length_check
    CHECK (char_length(btrim(review)) BETWEEN 5 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_reviews_booking_id_key UNIQUE (booking_id)
);

CREATE INDEX IF NOT EXISTS product_reviews_product_id_idx
  ON public.product_reviews (product_id)
  WHERE product_id IS NOT NULL;

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.product_reviews
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.product_reviews TO authenticated;

CREATE OR REPLACE FUNCTION public.can_submit_product_review(
  p_booking_id uuid,
  p_product_id uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT p_booking_id IS NOT NULL
    AND p_product_id IS NOT NULL
    AND auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.bookings AS booking
      JOIN public.products AS product
        ON product.id = booking.product_id
      WHERE booking.id = p_booking_id
        AND booking.user_id = auth.uid()
        AND booking.status = 'Completed'
        AND booking.product_id = p_product_id
        AND product.id = p_product_id
        AND product.owner_id IS NOT NULL
        AND product.owner_id <> auth.uid()
    );
$function$;

ALTER FUNCTION public.can_submit_product_review(uuid, uuid)
  OWNER TO postgres;

REVOKE ALL PRIVILEGES ON FUNCTION public.can_submit_product_review(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_submit_product_review(uuid, uuid)
  TO authenticated;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'product_reviews'
      AND policyname = 'Reviewers can read own product reviews'
  ) THEN
    CREATE POLICY "Reviewers can read own product reviews"
      ON public.product_reviews
      FOR SELECT
      TO authenticated
      USING (reviewer_id = (SELECT auth.uid()));
  END IF;
END;
$migration$;

DROP POLICY IF EXISTS "Renters can review own completed bookings"
  ON public.product_reviews;
CREATE POLICY "Renters can review own completed bookings"
  ON public.product_reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (
    reviewer_id = (SELECT auth.uid())
    AND public.can_submit_product_review(booking_id, product_id)
  );

-- These views intentionally use the view owner's privileges (the default,
-- compatible behavior on PostgreSQL versions before security_invoker views).
-- The view owner can bypass base-table RLS, but each view exposes only its
-- fixed public projection. Do not grant client access to the base table to anon.
CREATE OR REPLACE VIEW public.product_reviews_public
  WITH (security_barrier = true)
AS
  SELECT id, product_id, rating, review, created_at
  FROM public.product_reviews
  WHERE product_id IS NOT NULL;

CREATE OR REPLACE VIEW public.product_rating_summary
  WITH (security_barrier = true)
AS
  SELECT
    product_id,
    round(avg(rating)::numeric, 1) AS average_rating,
    count(*)::bigint AS review_count
  FROM public.product_reviews
  WHERE product_id IS NOT NULL
  GROUP BY product_id;

REVOKE ALL PRIVILEGES ON TABLE public.product_reviews_public,
  public.product_rating_summary FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.product_reviews_public,
  public.product_rating_summary TO anon, authenticated;
