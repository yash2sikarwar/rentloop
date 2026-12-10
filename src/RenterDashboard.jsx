import { useEffect, useState } from 'react';
import RentalAssistant from './RentalAssistant';
import ProductRating from './ProductRating';
import ProductReviews from './ProductReviews';
import ReviewForm from './ReviewForm';
import useProductRatingSummary from './useProductRatingSummary';
import { supabase } from './supabase';
import VirtualTryOnModal from './VirtualTryOnModal';

function RenterDashboard({
  user,
  onLogin,
  categories,
  searchTerm,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  products,
  loading,
  error,
  onRetryProducts,
  selectedProduct,
  onViewProduct,
  onClearSearch,
  startDate,
  endDate,
  today,
  earliestReturnDate,
  rentalDays,
  totalPrice,
  bookingConfirmed,
  bookingError,
  isBookingLoading,
  onStartDateChange,
  onEndDateChange,
  onRequestBooking,
  onCloseProduct,
  bookings,
  bookingsLoading,
  bookingsError,
  cancellingBookingId,
  onCancelBooking,
  showBookingHistory,
}) {
  const [reviewedBookingIds, setReviewedBookingIds] = useState([]);
  const [submittedReviewBookingIds, setSubmittedReviewBookingIds] = useState([]);
  const [reviewedBookingsLoading, setReviewedBookingsLoading] = useState(false);
  const [reviewedBookingsError, setReviewedBookingsError] = useState('');
  const [ratingRefreshKey, setRatingRefreshKey] = useState(0);
  const [isTryOnOpen, setIsTryOnOpen] = useState(false);
  const completedBookingIds = bookings
    .filter((booking) => booking.status === 'Completed' && booking.productId)
    .map((booking) => booking.id);
  const completedBookingIdsKey = completedBookingIds.join(',');
  const ratingProductIds = [
    ...products.map((product) => product.id),
    selectedProduct?.id,
  ].filter(Boolean);
  const { summaries: ratingSummaries, loading: ratingsLoading, error: ratingsError } =
    useProductRatingSummary(ratingProductIds, ratingRefreshKey);

  useEffect(() => {
    let isActive = true;
    const bookingIds = completedBookingIdsKey ? completedBookingIdsKey.split(',') : [];
    if (!user?.id || bookingIds.length === 0) {
      return () => { isActive = false; };
    }

    async function loadReviewedBookingIds() {
      setReviewedBookingsLoading(true);
      setReviewedBookingsError('');
      const { data, error: queryError } = await supabase
        .from('product_reviews')
        .select('booking_id')
        .eq('reviewer_id', user.id)
        .in('booking_id', bookingIds);

      if (!isActive) return;
      if (queryError) {
        setReviewedBookingIds([]);
        setReviewedBookingsError('Review status could not be checked. Please refresh and try again.');
      } else {
        setReviewedBookingIds((data || []).map((item) => item.booking_id));
      }
      setReviewedBookingsLoading(false);
    }

    loadReviewedBookingIds();
    return () => { isActive = false; };
  }, [user?.id, completedBookingIdsKey]);

  function handleReviewSubmitted(bookingId) {
    setReviewedBookingIds((current) => [...new Set([...current, bookingId])]);
    setSubmittedReviewBookingIds((current) => [...new Set([...current, bookingId])]);
    setRatingRefreshKey((current) => current + 1);
  }

  const availableProducts = products.filter((product) =>
    product.availabilityStatus === 'available'
  );
  const productsById = new Map(availableProducts.map((product) => [product.id, product]));
  const preferenceBookings = bookings.filter((booking) =>
    !['cancelled', 'rejected'].includes((booking.status || '').toLowerCase())
  );
  const bookedProductIds = new Set(preferenceBookings.map((booking) => booking.productId).filter(Boolean));
  const categoryCounts = new Map();
  const bookedDailyPrices = [];

  preferenceBookings.forEach((booking) => {
    const previouslyAvailableProduct = productsById.get(booking.productId);
    if (previouslyAvailableProduct?.category) {
      const category = previouslyAvailableProduct.category;
      categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
    }

    const rentalDaysCount = Number(booking.rentalDays);
    const totalPrice = Number(booking.totalPrice);
    if (rentalDaysCount > 0 && Number.isFinite(totalPrice) && totalPrice >= 0) {
      bookedDailyPrices.push(totalPrice / rentalDaysCount);
    }
  });

  const hasPreferenceData = categoryCounts.size > 0 || bookedDailyPrices.length > 0;
  const minimumBookedPrice = bookedDailyPrices.length ? Math.min(...bookedDailyPrices) : null;
  const maximumBookedPrice = bookedDailyPrices.length ? Math.max(...bookedDailyPrices) : null;
  const recommendations = availableProducts
    .filter((product) => product.ownerId !== user?.id && !bookedProductIds.has(product.id))
    .map((product, index) => {
      const categoryCount = categoryCounts.get(product.category) || 0;
      const priceMatches = minimumBookedPrice !== null &&
        product.price >= minimumBookedPrice && product.price <= maximumBookedPrice;
      const score = categoryCount * 3 + (priceMatches ? 2 : 0);
      const explanation = categoryCount > 0 && priceMatches
        ? `Matches your previous ${product.category.toLowerCase()} rental and price range`
        : categoryCount > 0
          ? `Based on your previous ${product.category.toLowerCase()} rental${categoryCount > 1 ? 's' : ''}`
          : priceMatches
            ? 'Matches the price range of your previous rentals'
            : 'A general suggestion from available rentals';

      return { product, index, score, explanation };
    })
    .sort((first, second) => second.score - first.score || first.index - second.index)
    .slice(0, 4);

  const filteredProducts = products.filter((product) => {
    const search = searchTerm.toLowerCase();
    const matchesSearch =
      product.name.toLowerCase().includes(search) ||
      product.category.toLowerCase().includes(search);
    const matchesCategory = selectedCategory === 'All' || product.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  function showProducts(category) {
    onCategoryChange(category);
    onCloseProduct();
    document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="renter-dashboard">
      <section className="hero" id="home">
        <p className="tagline">OWN LESS. EXPERIENCE MORE.</p>
        <h1>Don't Buy It.<br /><span>Rent It.</span></h1>
        <p className="hero-description">
          Everything you need, exactly when you need it. Discover, rent, and
          return items with ease.
        </p>
        <div className="search-box">
          <input
            type="text"
            placeholder="Search cameras, bikes, laptops..."
            value={searchTerm}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          <button
            type="button"
            onClick={() => document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Search
          </button>
        </div>
        <p className="popular">Popular: Cameras · Bikes · Laptops · Tools</p>
      </section>

      <section className="categories" id="explore">
        <h2>What are you looking for?</h2>
        <p className="section-description">Find the right item for the right moment.</p>
        <div className="category-grid">
          {categories.map((category) => (
            <button
              type="button"
              className={`category-card ${selectedCategory === category.name ? 'active-category' : ''}`}
              key={category.name}
              onClick={() => showProducts(category.name)}
            >
              <div className="category-icon">{category.icon}</div>
              <h3>{category.name}</h3>
              <p>{category.description}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="products" id="products">
        <div className="products-heading">
          <div>
            <p className="tagline">YOUR NEXT RENTAL</p>
            <h2>Popular on RentLoop</h2>
            <p>Great things to rent, without the cost of owning.</p>
          </div>
        </div>

        <div className="filter-buttons">
          {['All', ...categories.map((category) => category.name)].map((category) => (
            <button
              type="button"
              key={category}
              className={selectedCategory === category ? 'filter-active' : ''}
              onClick={() => onCategoryChange(category)}
            >
              {category}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="products-status"><p>Loading available rentals...</p></div>
        ) : error ? (
          <div className="products-status products-error">
            <p>{error}</p>
            <button type="button" className="rent-btn" onClick={onRetryProducts}>Try Again</button>
          </div>
        ) : (
          <>
            <p className="results-count">
              {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'} found
            </p>
            <div className="product-grid">
              {filteredProducts.map((product) => (
                <div className="product-card" key={product.id}>
                  <div className={`product-image ${product.style}`}>
                    {product.imageUrl ? <img src={product.imageUrl} alt={product.name} /> : product.icon}
                  </div>
                  <div className="product-info">
                    <span className="product-category">{product.category}</span>
                    <h3>{product.name}</h3>
                    <ProductRating summary={ratingSummaries[product.id]} loading={ratingsLoading} error={ratingsError} />
                    <p>{product.description}</p>
                    <div className="product-bottom">
                      <span className="price">₹{product.price} <small>/ day</small></span>
                      <button type="button" className="rent-btn" onClick={() => onViewProduct(product)}>
                        View Item
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {filteredProducts.length === 0 && (
              <div className="no-results">
                <h3>No items found</h3>
                <p>Try another search or select a different category.</p>
                <button type="button" className="rent-btn" onClick={onClearSearch}>Clear Search</button>
              </div>
            )}
          </>
        )}
      </section>

      <section className="recommendations-section" aria-labelledby="recommendations-title">
        <div className="products-heading">
          <div>
            <p className="tagline">THOUGHTFUL PICKS</p>
            <h2 id="recommendations-title">Recommended for You</h2>
            <p>
              {hasPreferenceData
                ? 'Suggestions based on your previous rentals and current availability.'
                : 'A few currently available rentals to explore.'}
            </p>
          </div>
        </div>

        {(loading || (user && bookingsLoading)) ? (
          <div className="products-status"><p>Finding rentals to recommend...</p></div>
        ) : error ? (
          <div className="products-status products-error">
            <p>Recommendations are unavailable because the product catalog could not be loaded.</p>
            <button type="button" className="rent-btn" onClick={onRetryProducts}>Try Again</button>
          </div>
        ) : (
          <>
            {bookingsError && <p className="recommendations-history-note" role="status">{bookingsError}</p>}
            {recommendations.length === 0 ? (
              <div className="no-results recommendations-empty">
                <h3>No recommendations right now</h3>
                <p>There are no other available rentals to suggest at the moment.</p>
              </div>
            ) : (
              <div className="product-grid">
                {recommendations.map(({ product, explanation }) => (
                  <div className="product-card" key={product.id}>
                    <div className={`product-image ${product.style}`}>
                      {product.imageUrl ? <img src={product.imageUrl} alt={product.name} /> : product.icon}
                    </div>
                    <div className="product-info">
                      <span className="product-category">{product.category}</span>
                      <h3>{product.name}</h3>
                      <ProductRating summary={ratingSummaries[product.id]} loading={ratingsLoading} error={ratingsError} />
                      <p>{product.description}</p>
                      <p className="recommendation-explanation">{explanation}</p>
                      <div className="product-bottom">
                        <span className="price">₹{product.price} <small>/ day</small></span>
                        <button type="button" className="rent-btn" onClick={() => onViewProduct(product)}>
                          View Item
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <RentalAssistant user={user} onLogin={onLogin} />

      {selectedProduct && (
        <section className="detail-page" id="product-details">
          <button type="button" className="back-btn" onClick={onCloseProduct}>← Back to products</button>
          <div className="detail-card">
            <div className={`detail-image ${selectedProduct.style}`}>
              {selectedProduct.imageUrl ? <img src={selectedProduct.imageUrl} alt={selectedProduct.name} /> : selectedProduct.icon}
            </div>
            <div className="detail-info">
              <span className="product-category">{selectedProduct.category}</span>
              <h2>{selectedProduct.name}</h2>
              <ProductRating summary={ratingSummaries[selectedProduct.id]} loading={ratingsLoading} error={ratingsError} />
              <p>{selectedProduct.description}</p>
              <div className="detail-price">₹{selectedProduct.price}<span> / day</span></div>
              {selectedProduct.category === 'Fashion & Clothing' && (
                <button type="button" className="try-on-trigger" onClick={() => setIsTryOnOpen(true)}>
                  ✨ Try On
                </button>
              )}
              <ProductReviews productId={selectedProduct.id} refreshKey={ratingRefreshKey} />
              <hr />
              <h3>Book your rental</h3>
              <label htmlFor="start-date">Rental start date</label>
              <input id="start-date" type="date" min={today} value={startDate} onChange={onStartDateChange} />
              <label htmlFor="end-date">Return date</label>
              <input
                id="end-date"
                type="date"
                min={earliestReturnDate}
                value={endDate}
                onChange={onEndDateChange}
              />
              <div className="booking-summary">
                <p>Price per day: <strong>₹{selectedProduct.price}</strong></p>
                <p>Rental duration: <strong>{rentalDays} day(s)</strong></p>
                <div className="total-price">Estimated total: ₹{totalPrice}</div>
              </div>
              {bookingError && <p className="booking-error">{bookingError}</p>}
              <button type="button" className="rent-btn book-btn" disabled={isBookingLoading} onClick={onRequestBooking}>
                {isBookingLoading ? 'Sending Request...' : 'Request Booking'}
              </button>
              {bookingConfirmed && (
                <div className="booking-success">
                  <h3>Booking request sent! Waiting for owner approval.</h3>
                  <p>Item: {selectedProduct.name}</p>
                  <p>Start date: {startDate}</p>
                  <p>Return date: {endDate}</p>
                  <p>Duration: {rentalDays} day(s)</p>
                  <p>Estimated total: ₹{totalPrice}</p>
                  <p>You can track approval status or cancel this request anytime in My Booking History.</p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {isTryOnOpen && selectedProduct?.category === 'Fashion & Clothing' && (
        <VirtualTryOnModal
          key={selectedProduct.id}
          productName={selectedProduct.name}
          onClose={() => setIsTryOnOpen(false)}
        />
      )}

      {showBookingHistory && (
        <section className="booking-history" id="booking-history">
          <h2>My Booking History</h2>
          <p className="history-subtitle">Track your rental requests, approvals, and completed bookings.</p>
          {bookings.length === 0 ? (
            <p className="no-bookings">You haven't made any bookings yet.</p>
          ) : (
            <div className="history-list">
              {bookings.map((booking) => {
                const bookingStatus = booking.status || 'Confirmed';
                const normalizedStatus = bookingStatus.toLowerCase();
                const canCancel = normalizedStatus === 'pending' || normalizedStatus === 'confirmed';
                const isCancelling = cancellingBookingId === booking.id;
                return (
                  <div className="history-card" key={booking.id}>
                    <h3>{booking.productName}</h3>
                    <p>Start date: {booking.startDate}</p>
                    <p>Return date: {booking.endDate}</p>
                    <p>Duration: {booking.rentalDays} day(s)</p>
                    <div className="history-total">Total amount: ₹{booking.totalPrice}</div>
                    <div className="history-actions">
                      <span className={`booking-status ${normalizedStatus}`}>{bookingStatus}</span>
                      {canCancel && (
                        <button
                          type="button"
                          className="cancel-booking-btn"
                          disabled={cancellingBookingId !== null}
                          onClick={() => onCancelBooking(booking)}
                        >
                          {isCancelling ? 'Cancelling...' : 'Cancel Booking'}
                        </button>
                      )}
                    </div>
                    {bookingStatus === 'Completed' && booking.productId && (
                      reviewedBookingsError ? (
                        <p className="review-form-error" role="alert">{reviewedBookingsError}</p>
                      ) : reviewedBookingsLoading ? (
                        <p className="review-form-note" role="status">Checking whether you have reviewed this booking…</p>
                      ) : submittedReviewBookingIds.includes(booking.id) ? (
                        <p className="review-form-success" role="status">Thanks for sharing your review!</p>
                      ) : !reviewedBookingIds.includes(booking.id) && (
                        <ReviewForm
                          bookingId={booking.id}
                          productId={booking.productId}
                          userId={user?.id}
                          onSubmitted={handleReviewSubmitted}
                        />
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
      <footer id="how-it-works">
        <h2>RentLoop.</h2>
        <p>Access more. Own less. Live more.</p>
      </footer>
    </div>
  );
}

export default RenterDashboard;
