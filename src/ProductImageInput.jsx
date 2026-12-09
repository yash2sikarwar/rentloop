import { useEffect, useRef, useState } from 'react';
import { MAX_PRODUCT_IMAGE_BYTES, validateProductImageFile } from './productImageStorage';

function ProductImageInput({
  imageUrl,
  onImageUrlChange,
  imageFile,
  onImageFileChange,
  existingImageUrl = '',
  disabled = false,
  idPrefix,
}) {
  const [previewUrl, setPreviewUrl] = useState('');
  const [fileError, setFileError] = useState('');
  const previewUrlRef = useRef('');

  function clearPreview() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = '';
    setPreviewUrl('');
  }

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  function handleFileChange(event) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    const validationError = validateProductImageFile(file);
    if (validationError) {
      onImageFileChange(null);
      clearPreview();
      setFileError(validationError);
      event.currentTarget.value = '';
      return;
    }

    clearPreview();
    const nextPreviewUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextPreviewUrl;
    setPreviewUrl(nextPreviewUrl);
    setFileError('');
    onImageUrlChange('');
    onImageFileChange(file);
  }

  function handleImageUrlChange(event) {
    const nextUrl = event.target.value;
    onImageUrlChange(nextUrl);
    if (nextUrl.trim()) {
      onImageFileChange(null);
      clearPreview();
      setFileError('');
    }
  }

  const visibleImageUrl = previewUrl || imageUrl.trim() || existingImageUrl;
  const maxSizeMb = MAX_PRODUCT_IMAGE_BYTES / (1024 * 1024);

  return (
    <div className="product-image-input">
      <label htmlFor={`${idPrefix}-image-file`}>Product Image (optional)</label>
      <input
        id={`${idPrefix}-image-file`}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        disabled={disabled}
      />
      <p className="product-image-help">JPEG, PNG, or WebP. Maximum {maxSizeMb} MB.</p>
      {fileError && <p className="product-image-error" role="alert">{fileError}</p>}
      {imageFile && <p className="product-image-help">Selected: {imageFile.name}</p>}

      {visibleImageUrl && (
        <div className="product-image-preview">
          <img src={visibleImageUrl} alt={imageFile ? 'Selected product image preview' : 'Current product image'} />
        </div>
      )}

      <label htmlFor={`${idPrefix}-image-url`}>Or use an image URL</label>
      <input
        id={`${idPrefix}-image-url`}
        type="url"
        placeholder="https://example.com/item-photo.jpg"
        value={imageUrl}
        onChange={handleImageUrlChange}
        disabled={disabled}
      />
      {existingImageUrl && (
        <p className="product-image-help">Leave the URL unchanged or blank to keep the current image.</p>
      )}
    </div>
  );
}

export default ProductImageInput;
