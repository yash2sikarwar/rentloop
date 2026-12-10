import { useEffect, useRef, useState } from 'react';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ACCEPTED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

function validatePhoto(file) {
  if (!file) return 'Choose a photo to continue.';
  const hasSupportedExtension = ACCEPTED_EXTENSIONS.test(file.name);
  const hasSupportedType = !file.type || ACCEPTED_TYPES.has(file.type);
  if (!hasSupportedExtension || !hasSupportedType) {
    return 'Choose a JPG, JPEG, PNG, or WEBP image.';
  }
  if (file.size > MAX_PHOTO_BYTES) return 'The photo must be 10 MB or smaller.';
  if (file.size === 0) return 'The selected photo is empty. Choose another image.';
  return '';
}

function VirtualTryOnModal({ productName, onClose }) {
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState('');
  const inputRef = useRef(null);
  const previewUrlRef = useRef('');
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function handleKeyDown(event) {
      if (event.key === 'Escape') onCloseRef.current();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  function clearPhoto() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = '';
    setPreviewUrl('');
    setPhoto(null);
    setConsent(false);
    setMessage('');
    setError('');
    if (inputRef.current) inputRef.current.value = '';
  }

  function handlePhotoChange(event) {
    const nextPhoto = event.currentTarget.files?.[0];
    if (!nextPhoto) return;

    const validationError = validatePhoto(nextPhoto);
    if (validationError) {
      clearPhoto();
      setError(validationError);
      return;
    }

    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const nextPreviewUrl = URL.createObjectURL(nextPhoto);
    previewUrlRef.current = nextPreviewUrl;
    setPreviewUrl(nextPreviewUrl);
    setPhoto(nextPhoto);
    setError('');
    setMessage('');
  }

  function handleGenerate() {
    if (!photo || !consent) return;
    setMessage('AI try-on generation will be connected in the next phase. Your photo has not been uploaded.');
  }

  return (
    <div
      className="try-on-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="try-on-modal" role="dialog" aria-modal="true" aria-labelledby="try-on-title">
        <button type="button" className="try-on-close" onClick={onClose} aria-label="Close virtual try-on">×</button>
        <p className="tagline">VIRTUAL TRY-ON</p>
        <h2 id="try-on-title">See how it might look</h2>
        <p className="try-on-description">
          Select a photo of yourself to prepare a try-on for <strong>{productName}</strong>.
          AI generation will be available in a later phase.
        </p>

        <label className="try-on-upload-label" htmlFor="try-on-photo">Your photo</label>
        <input
          ref={inputRef}
          id="try-on-photo"
          className="try-on-file-input"
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={handlePhotoChange}
          aria-describedby="try-on-file-help"
        />
        <p className="try-on-help" id="try-on-file-help">JPG, JPEG, PNG, or WEBP. Maximum 10 MB.</p>
        {error && <p className="try-on-error" role="alert">{error}</p>}

        {previewUrl && (
          <div className="try-on-preview">
            <img src={previewUrl} alt="Preview of your selected photo" />
            <div className="try-on-photo-actions">
              <span>{photo.name}</span>
              <button type="button" onClick={() => inputRef.current?.click()}>Change photo</button>
              <button type="button" onClick={clearPhoto}>Remove</button>
            </div>
          </div>
        )}

        <label className="try-on-consent">
          <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
          <span>I consent to this photo being processed to generate a virtual try-on result. The photo stays on this device during this preview phase.</span>
        </label>

        {message && <p className="try-on-message" role="status">{message}</p>}
        <button
          type="button"
          className="rent-btn try-on-generate"
          disabled={!photo || !consent}
          onClick={handleGenerate}
        >
          Generate Try-On
        </button>
      </section>
    </div>
  );
}

export default VirtualTryOnModal;
