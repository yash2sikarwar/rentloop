function ProductRating({ summary, loading = false, error = '' }) {
  if (loading) {
    return <p className="product-rating muted" role="status">Loading rating…</p>;
  }

  if (error) {
    return <p className="product-rating muted">Ratings unavailable</p>;
  }

  const count = Number(summary?.review_count || 0);
  if (!count) {
    return <p className="product-rating muted">No reviews yet</p>;
  }

  const average = Number(summary.average_rating);
  return (
    <p className="product-rating" aria-label={`${average.toFixed(1)} out of 5 stars, ${count} reviews`}>
      <span className="product-rating-star" aria-hidden="true">★</span>
      <strong>{average.toFixed(1)}</strong>
      <span>({count} {count === 1 ? 'review' : 'reviews'})</span>
    </p>
  );
}

export default ProductRating;
