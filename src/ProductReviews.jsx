import { useEffect, useState } from 'react';
import { supabase } from './supabase';

function formatReviewDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function ProductReviews({ productId, refreshKey = 0 }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(Boolean(productId));
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let isActive = true;
    if (!productId) {
      return () => { isActive = false; };
    }

    async function loadReviews() {
      setLoading(true);
      setError('');
      const { data, error: queryError } = await supabase
        .from('product_reviews_public')
        .select('id, product_id, rating, review, created_at')
        .eq('product_id', productId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (!isActive) return;
      if (queryError) {
        setError('Reviews could not be loaded. Please try again.');
      } else {
        setReviews(data || []);
      }
      setLoading(false);
    }

    loadReviews();
    return () => { isActive = false; };
  }, [productId, retryKey, refreshKey]);

  if (!productId) return null;

  return (
    <section className="product-reviews" aria-labelledby="product-reviews-title">
      <h3 id="product-reviews-title">Customer reviews</h3>
      {loading ? (
        <p className="product-reviews-note" role="status">Loading reviews…</p>
      ) : error ? (
        <div className="product-reviews-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setRetryKey((key) => key + 1)}>Try again</button>
        </div>
      ) : reviews.length === 0 ? (
        <p className="product-reviews-note">No reviews yet.</p>
      ) : (
        <ul className="product-reviews-list">
          {reviews.map((item) => (
            <li className="product-review" key={item.id}>
              <div className="product-review-meta">
                <span className="product-review-stars" aria-label={`${item.rating} out of 5 stars`}>
                  {'★'.repeat(item.rating)}{'☆'.repeat(5 - item.rating)}
                </span>
                <time dateTime={item.created_at}>{formatReviewDate(item.created_at)}</time>
              </div>
              <p>{item.review}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default ProductReviews;
