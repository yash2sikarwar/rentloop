import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { validateProductFields } from './productUtils';
import RentalPriceSuggestion from './RentalPriceSuggestion';
import ProductImageInput from './ProductImageInput';
import { uploadProductImage, validateProductImageFile } from './productImageStorage';

function EditProduct({ user, product, categories, onClose, onProductUpdated }) {
  const [name, setName] = useState(product.name || '');
  const [category, setCategory] = useState(
    product.category || categories[0] || 'Cameras'
  );
  const [pricePerDay, setPricePerDay] = useState(
    product.price !== undefined && product.price !== null
      ? String(product.price)
      : ''
  );
  const [description, setDescription] = useState(product.description || '');
  const [imageUrl, setImageUrl] = useState(product.imageUrl || '');
  const [imageFile, setImageFile] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInProgress = useRef(false);
  const existingImageUrl = product.imageUrl || '';

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose?.();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  async function handleSubmit(event) {
    event.preventDefault();

    if (submissionInProgress.current) {
      return;
    }

    if (!user?.id) {
      setErrorMessage('Please log in before editing a product.');
      return;
    }

    const validationResult = validateProductFields({
      name,
      category,
      pricePerDay,
      description,
      imageUrl: imageUrl.trim() || (!imageFile ? existingImageUrl : ''),
    });

    if (validationResult.error) {
      setErrorMessage(validationResult.error);
      return;
    }

    const imageFileError = imageFile ? validateProductImageFile(imageFile) : '';
    if (imageFileError) {
      setErrorMessage(imageFileError);
      return;
    }

    setErrorMessage('');
    submissionInProgress.current = true;
    setIsSubmitting(true);
    let imageWasUploaded = false;

    try {
      let submittedImageUrl = validationResult.data.image_url;
      if (imageFile) {
        const uploadResult = await uploadProductImage(imageFile, user.id);
        if (uploadResult.error || !uploadResult.publicUrl) {
          setErrorMessage(uploadResult.error || 'The image URL could not be prepared.');
          return;
        }
        submittedImageUrl = uploadResult.publicUrl;
        imageWasUploaded = uploadResult.uploaded;
      }

      const { data: updatedProduct, error } = await supabase
        .from('products')
        .update({ ...validationResult.data, image_url: submittedImageUrl })
        .eq('id', product.id)
        .eq('owner_id', user.id)
        .select()
        .maybeSingle();

      if (error || !updatedProduct) {
        setErrorMessage(
          imageWasUploaded
            ? 'The image uploaded, but the listing could not be updated. The uploaded image was left in Storage; retrying may upload another copy.'
            : error?.message || 'Unable to update this listing. Please refresh and try again.'
        );
        return;
      }

      onProductUpdated?.(updatedProduct);
    } catch {
      setErrorMessage(
        imageWasUploaded
          ? 'The image uploaded, but the listing could not be updated. The uploaded image was left in Storage; retrying may upload another copy.'
          : 'Unable to update this listing. Please refresh and try again.'
      );
    } finally {
      submissionInProgress.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="auth-container"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-product-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose?.();
        }
      }}
    >
      <form className="auth-form add-product-form" onSubmit={handleSubmit}>
        <button
          type="button"
          className="auth-close-btn"
          aria-label="Close edit product modal"
          disabled={isSubmitting}
          onClick={() => onClose?.()}
        >
          ×
        </button>

        <h2 id="edit-product-modal-title">Edit Listing</h2>
        <p className="auth-subtitle">
          Update your item details and pricing anytime.
        </p>

        <label htmlFor="edit-product-name">Product Name</label>
        <input
          id="edit-product-name"
          type="text"
          placeholder="e.g., Sony Mirrorless Camera"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />

        <label htmlFor="edit-product-category">Category</label>
        <select
          id="edit-product-category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          required
        >
          {categories.map((categoryOption) => (
            <option key={categoryOption} value={categoryOption}>
              {categoryOption}
            </option>
          ))}
        </select>

        <label htmlFor="edit-product-price">Price per Day (₹)</label>
        <input
          id="edit-product-price"
          type="number"
          min="1"
          step="any"
          placeholder="e.g., 350"
          value={pricePerDay}
          onChange={(event) => setPricePerDay(event.target.value)}
          required
        />

        <label htmlFor="edit-product-description">Description</label>
        <textarea
          id="edit-product-description"
          rows={3}
          placeholder="Describe condition, accessories included, or ideal use..."
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />

        <RentalPriceSuggestion
          category={category}
          name={name}
          description={description}
          ownerId={user?.id}
          onApply={setPricePerDay}
        />

        <ProductImageInput
          idPrefix="edit-product"
          imageUrl={imageUrl}
          onImageUrlChange={setImageUrl}
          imageFile={imageFile}
          onImageFileChange={setImageFile}
          existingImageUrl={existingImageUrl}
          disabled={isSubmitting}
        />

        <button
          type="submit"
          className="auth-submit-btn"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Saving Changes...' : 'Save Changes'}
        </button>

        {errorMessage && (
          <p className="auth-message auth-message-error">{errorMessage}</p>
        )}
      </form>
    </div>
  );
}

export default EditProduct;
