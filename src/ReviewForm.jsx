import { useEffect, useState } from 'react';
import { supabase } from './supabase';

function ReviewForm({ bookingId, productId, userId, onSubmitted }) {
  const [eligibility, setEligibility] = useState('checking');
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const trimmedReview = review.trim();

  useEffect(() => {
    let isActive = true;

    async function checkEligibility() {
      if (!bookingId || !productId || !userId) {
        setEligibility('unavailable');
        return;
      }

      const { data, error: rpcError } = await supabase.rpc(
        'can_submit_product_review',
        { p_booking_id: bookingId, p_product_id: productId }
      );
      if (!isActive) return;
      if (rpcError) {
        setEligibility('error');
        setError('We could not verify this booking for a review. Please try again later.');
      } else {
        setEligibility(data === true ? 'eligible' : 'unavailable');
      }
    }

    checkEligibility();
    return () => { isActive = false; };
  }, [bookingId, productId, userId]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving || eligibility !== 'eligible') return;
    if (!rating) {
      setError('Choose a star rating from 1 to 5.');
      return;
    }
    if (trimmedReview.length < 5 || trimmedReview.length > 500) {
      setError('Your review must be between 5 and 500 characters.');
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { error: insertError } = await supabase
        .from('product_reviews')
        .insert({
          booking_id: bookingId,
          product_id: productId,
          reviewer_id: userId,
          rating,
          review: trimmedReview,
        });

      if (insertError) {
        setError(insertError.code === '23505'
          ? 'A review has already been submitted for this booking.'
          : 'Your review could not be submitted. Please try again.');
        return;
      }

      setMessage('Thanks for sharing your review!');
      setEligibility('submitted');
      onSubmitted?.(bookingId);
    } catch {
      setError('Your review could not be submitted. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (eligibility === 'unavailable' || eligibility === 'submitted') return null;
  if (eligibility === 'checking') {
    return <p className="review-form-note" role="status">Checking review eligibility…</p>;
  }
  if (eligibility === 'error') {
    return <p className="review-form-error" role="alert">{error}</p>;
  }

  return (
    <form className="review-form" onSubmit={handleSubmit}>
      <h4>How was your rental?</h4>
      <fieldset className="review-stars" disabled={saving}>
        <legend>Choose a rating from 1 to 5 stars</legend>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            type="button"
            key={star}
            className={star <= rating ? 'selected' : ''}
            aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
            aria-pressed={rating === star}
            onClick={() => setRating(star)}
          >★</button>
        ))}
      </fieldset>
      <label htmlFor={`review-${bookingId}`}>Your review</label>
      <textarea
        id={`review-${bookingId}`}
        value={review}
        onChange={(event) => setReview(event.target.value)}
        minLength={5}
        maxLength={500}
        rows={3}
        required
        disabled={saving}
        placeholder="Share a few details about your rental…"
      />
      <div className="review-form-footer">
        <span>{trimmedReview.length}/500 characters</span>
        <button type="submit" className="rent-btn" disabled={saving || !rating || trimmedReview.length < 5}>
          {saving ? 'Submitting…' : 'Submit review'}
        </button>
      </div>
      {error && <p className="review-form-error" role="alert">{error}</p>}
      {message && <p className="review-form-success" role="status">{message}</p>}
    </form>
  );
}

export default ReviewForm;
