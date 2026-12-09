import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { validateProductFields } from './productUtils';
import RentalPriceSuggestion from './RentalPriceSuggestion';
import ProductImageInput from './ProductImageInput';
import { uploadProductImage, validateProductImageFile } from './productImageStorage';

function AddProduct({ user, categories, onClose, onProductAdded }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categories[0] || 'Cameras');
  const [pricePerDay, setPricePerDay] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInProgress = useRef(false);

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
      setErrorMessage('Please log in before adding a product.');
      return;
    }

    const validationResult = validateProductFields({
      name,
      category,
      pricePerDay,
      description,
      imageUrl,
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

      const { data: insertedProduct, error } = await supabase
        .from('products')
        .insert({
          owner_id: user.id,
          ...validationResult.data,
          image_url: submittedImageUrl,
          availability_status: 'available',
        })
        .select()
        .single();

      if (error || !insertedProduct) {
        setErrorMessage(
          imageWasUploaded
            ? 'The image uploaded, but the product could not be saved. The uploaded image was left in Storage; retrying may upload another copy.'
            : error?.message || 'Unable to add product right now. Please try again.'
        );
        return;
      }

      onProductAdded?.(insertedProduct);
    } catch {
      setErrorMessage(
        imageWasUploaded
          ? 'The image uploaded, but the product could not be saved. The uploaded image was left in Storage; retrying may upload another copy.'
          : 'Unable to add product right now. Please try again.'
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
      aria-labelledby="add-product-modal-title"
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
          aria-label="Close add product modal"
          disabled={isSubmitting}
          onClick={() => onClose?.()}
        >
          ×
        </button>

        <h2 id="add-product-modal-title">List an Item for Rent</h2>
        <p className="auth-subtitle">
          Share your gear with the RentLoop community and earn per day.
        </p>

        <label htmlFor="product-name">Product Name</label>
        <input
          id="product-name"
          type="text"
          placeholder="e.g., Sony Mirrorless Camera"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />

        <label htmlFor="product-category">Category</label>
        <select
          id="product-category"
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

        <label htmlFor="product-price">Price per Day (₹)</label>
        <input
          id="product-price"
          type="number"
          min="1"
          step="any"
          placeholder="e.g., 350"
          value={pricePerDay}
          onChange={(event) => setPricePerDay(event.target.value)}
          required
        />

        <label htmlFor="product-description">Description</label>
        <textarea
          id="product-description"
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
          idPrefix="product"
          imageUrl={imageUrl}
          onImageUrlChange={setImageUrl}
          imageFile={imageFile}
          onImageFileChange={setImageFile}
          disabled={isSubmitting}
        />

        <button
          type="submit"
          className="auth-submit-btn"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Adding Product...' : 'Add Product'}
        </button>

        {errorMessage && (
          <p className="auth-message auth-message-error">{errorMessage}</p>
        )}
      </form>
    </div>
  );
}

export default AddProduct;
