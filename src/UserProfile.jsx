import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';

function UserProfile({ user, onClose }) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const saveInProgress = useRef(false);

  useEffect(() => {
    let isCancelled = false;

    async function loadProfile() {
      setLoading(true);
      setErrorMessage('');
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, phone, avatar_url')
        .eq('id', user.id)
        .maybeSingle();

      if (isCancelled) return;
      if (error || !data) {
        setErrorMessage('Your profile could not be loaded. Please try again.');
        setLoading(false);
        return;
      }

      setFullName(data.full_name || '');
      setPhone(data.phone || '');
      setAvatarUrl(data.avatar_url || '');
      setAvatarFailed(false);
      setLoading(false);
    }

    loadProfile();
    return () => { isCancelled = true; };
  }, [user.id, reloadCount]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !saving) onClose?.();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saveInProgress.current || loading) return;

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    if (!trimmedName) {
      setErrorMessage('Please enter your full name.');
      setSuccessMessage('');
      return;
    }

    if (trimmedPhone) {
      const digitCount = (trimmedPhone.match(/\d/g) || []).length;
      if (!/^\+?[\d().\s-]+$/.test(trimmedPhone) || digitCount < 3 || digitCount > 20) {
        setErrorMessage('Enter a phone number with 3–20 digits. International prefixes and common separators are supported.');
        setSuccessMessage('');
        return;
      }
    }

    saveInProgress.current = true;
    setSaving(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({ full_name: trimmedName, phone: trimmedPhone || null })
        .eq('id', user.id)
        .select('full_name, phone, avatar_url')
        .maybeSingle();

      if (error || !data) {
        setErrorMessage('Your profile could not be saved. Please try again.');
        return;
      }

      setFullName(data.full_name || '');
      setPhone(data.phone || '');
      setAvatarUrl(data.avatar_url || '');
      setSuccessMessage('Your profile has been updated.');
    } catch {
      setErrorMessage('Your profile could not be saved. Please try again.');
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  }

  const initials = fullName.trim().slice(0, 1).toUpperCase() || 'R';

  return (
    <div
      className="auth-container"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-profile-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose?.();
      }}
    >
      <form className="auth-form profile-form" onSubmit={handleSubmit}>
        <button
          type="button"
          className="auth-close-btn"
          aria-label="Close profile"
          disabled={saving}
          onClick={onClose}
        >
          ×
        </button>

        <h2 id="user-profile-title">Your Profile</h2>
        <p className="auth-subtitle">Manage the name and phone number on your RentLoop account.</p>

        {loading ? (
          <p className="profile-status" role="status">Loading your profile...</p>
        ) : errorMessage && !fullName && !phone && !avatarUrl ? (
          <div className="profile-load-error" role="alert">
            <p>{errorMessage}</p>
            <button type="button" className="rent-btn" onClick={() => setReloadCount((count) => count + 1)}>
              Try Again
            </button>
          </div>
        ) : (
          <>
            <div className="profile-avatar" aria-label="Profile photo">
              {avatarUrl && !avatarFailed ? (
                <img src={avatarUrl} alt="Your profile" onError={() => setAvatarFailed(true)} />
              ) : (
                <span aria-hidden="true">{initials}</span>
              )}
            </div>

            <label htmlFor="profile-full-name">Full Name</label>
            <input
              id="profile-full-name"
              type="text"
              autoComplete="name"
              maxLength={100}
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value);
                setErrorMessage('');
                setSuccessMessage('');
              }}
              disabled={saving}
              required
            />

            <label htmlFor="profile-email">Email</label>
            <input id="profile-email" type="email" value={user.email || ''} disabled readOnly />

            <label htmlFor="profile-phone">Phone (optional)</label>
            <input
              id="profile-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={32}
              placeholder="Include country code if you like"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                setErrorMessage('');
                setSuccessMessage('');
              }}
              disabled={saving}
            />

            {errorMessage && <p className="auth-message auth-message-error" role="alert">{errorMessage}</p>}
            {successMessage && <p className="auth-message auth-message-success" role="status">{successMessage}</p>}

            <button type="submit" className="auth-submit-btn" disabled={saving}>
              {saving ? 'Saving Profile...' : 'Save Profile'}
            </button>
          </>
        )}
      </form>
    </div>
  );
}

export default UserProfile;
