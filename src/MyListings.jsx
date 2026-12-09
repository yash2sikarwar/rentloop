import { useState } from 'react';
import { supabase } from './supabase';
import ProductRating from './ProductRating';
import useProductRatingSummary from './useProductRatingSummary';

function MyListings({
  user,
  listings,
  loading,
  error,
  onRetry,
  onOpenAddProduct,
  onEditProduct,
  onListingUpdated,
  onListingDeleted,
}) {
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const { summaries: ratingSummaries, loading: ratingsLoading, error: ratingsError } =
    useProductRatingSummary(listings.map((product) => product.id));

  const isBusy = togglingId !== null || deletingId !== null;

  async function handleToggleAvailability(product) {
    if (!user?.id || isBusy) {
      return;
    }

    const nextStatus =
      product.availabilityStatus === 'available' ? 'unavailable' : 'available';

    setActionError('');
    setTogglingId(product.id);

    try {
      const { data: updatedProduct, error: updateError } = await supabase
        .from('products')
        .update({ availability_status: nextStatus })
        .eq('id', product.id)
        .eq('owner_id', user.id)
        .select()
        .maybeSingle();

      if (updateError || !updatedProduct) {
        setActionError(
          updateError?.message ||
            'Could not update listing availability. Please refresh and try again.'
        );
        return;
      }

      onListingUpdated?.(updatedProduct);
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDeleteListing(product) {
    if (!user?.id || isBusy) {
      return;
    }

    const shouldDelete = window.confirm(
      `Are you sure you want to delete "${product.name}"? Existing booking history will be preserved.`
    );

    if (!shouldDelete) {
      return;
    }

    setActionError('');
    setDeletingId(product.id);

    try {
      const { data: deletedProduct, error: deleteError } = await supabase
        .from('products')
        .delete()
        .eq('id', product.id)
        .eq('owner_id', user.id)
        .select()
        .maybeSingle();

      if (deleteError || !deletedProduct) {
        setActionError(
          deleteError?.message ||
            'Could not delete this listing. Please refresh and try again.'
        );
        return;
      }

      onListingDeleted?.(deletedProduct.id);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="my-listings" id="my-listings">
      <div className="my-listings-header">
        <div>
          <h2>My Listings</h2>
          <p className="history-subtitle">
            Manage the items you have listed for rent on RentLoop.
          </p>
        </div>

        <button
          type="button"
          className="add-product-btn"
          onClick={onOpenAddProduct}
        >
          + Add Product
        </button>
      </div>

      {actionError && (
        <div className="my-listings-error" role="alert">
          <span>{actionError}</span>
          <button
            type="button"
            className="my-listings-error-close"
            aria-label="Dismiss error message"
            onClick={() => setActionError('')}
          >
            ×
          </button>
        </div>
      )}

      {loading ? (
        <p className="no-bookings">Loading your listings...</p>
      ) : error ? (
        <div className="no-bookings my-listings-fetch-error">
          <p>{error}</p>
          <button type="button" className="rent-btn" onClick={onRetry}>
            Try Again
          </button>
        </div>
      ) : listings.length === 0 ? (
        <div className="no-bookings my-listings-empty">
          <p>You haven't listed any products yet.</p>
          <button
            type="button"
            className="rent-btn"
            onClick={onOpenAddProduct}
          >
            List Your First Item
          </button>
        </div>
      ) : (
        <div className="my-listings-grid">
          {listings.map((product) => {
            const isAvailable = product.availabilityStatus === 'available';
            const isToggling = togglingId === product.id;
            const isDeleting = deletingId === product.id;

            return (
              <div className="product-card my-listing-card" key={product.id}>
                <div className={`product-image ${product.style}`}>
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt={product.name} />
                  ) : (
                    product.icon
                  )}
                </div>

                <div className="product-info">
                  <div className="listing-meta-row">
                    <span className="product-category">
                      {product.category}
                    </span>

                    <span
                      className={`listing-status ${
                        isAvailable ? 'available' : 'unavailable'
                      }`}
                    >
                      {isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                  </div>

                  <h3>{product.name}</h3>
                  <ProductRating summary={ratingSummaries[product.id]} loading={ratingsLoading} error={ratingsError} />
                  <p>
                    {product.description || 'No description provided yet.'}
                  </p>

                  <div className="listing-price-row">
                    <span className="price">
                      ₹{product.price} <small>/ day</small>
                    </span>
                  </div>

                  <div className="listing-actions">
                    <button
                      type="button"
                      className="listing-action-btn edit-listing-btn"
                      disabled={isBusy}
                      onClick={() => {
                        setActionError('');
                        onEditProduct?.(product);
                      }}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="listing-action-btn toggle-listing-btn"
                      disabled={isBusy}
                      onClick={() => handleToggleAvailability(product)}
                    >
                      {isToggling
                        ? 'Updating...'
                        : isAvailable
                          ? 'Mark Unavailable'
                          : 'Mark Available'}
                    </button>

                    <button
                      type="button"
                      className="listing-action-btn delete-listing-btn"
                      disabled={isBusy}
                      onClick={() => handleDeleteListing(product)}
                    >
                      {isDeleting ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default MyListings;
