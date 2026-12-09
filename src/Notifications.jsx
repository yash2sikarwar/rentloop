import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';

const notificationTypes = {
  booking_request: { icon: '📩', fallback: 'You have a new booking request.' },
  booking_confirmed: { icon: '✅', fallback: 'Your booking request was approved.' },
  booking_rejected: { icon: '💬', fallback: 'The owner declined your booking request.' },
  booking_cancelled: { icon: '↩️', fallback: 'A renter cancelled a booking for your listing.' },
  rental_completed: { icon: '🎉', fallback: 'Your rental has been completed.' },
};

function formatNotificationDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function addNotification(current, notification) {
  const existing = current.find((item) => item.id === notification.id);
  const next = existing
    ? current.map((item) => item.id === notification.id ? notification : item)
    : [notification, ...current];
  return next.sort((first, second) =>
    new Date(second.created_at).getTime() - new Date(first.created_at).getTime()
  );
}

function Notifications({ userId, dashboardKey }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [realtimeUnavailable, setRealtimeUnavailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const panelRef = useRef(null);
  const unreadCount = notifications.filter((notification) => !notification.read_at).length;

  useEffect(() => {
    let isActive = true;

    async function loadNotifications() {
      const { data, error: queryError } = await supabase
        .from('notifications')
        .select('id, user_id, booking_id, type, message, created_at, read_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (!isActive) return;
      if (queryError) {
        setError('Notifications could not be loaded. Please try again.');
        setLoading(false);
        return;
      }

      setNotifications((data || []).filter((item) => item.user_id === userId));
      setError('');
      setLoading(false);
    }

    const channel = supabase
      .channel(`notifications-${userId}-${dashboardKey}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const notification = payload.new;
          if (!isActive || notification?.user_id !== userId || !notification?.id) return;
          setNotifications((current) => addNotification(current, notification));
        },
      )
      .subscribe((status) => {
        if (!isActive) return;
        if (status === 'SUBSCRIBED') setRealtimeUnavailable(false);
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtimeUnavailable(true);
        }
      });

    loadNotifications();

    return () => {
      isActive = false;
      void supabase.removeChannel(channel);
    };
  }, [userId, dashboardKey, reloadCount]);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (!panelRef.current?.contains(event.target)) setOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  async function markNotificationRead(notification) {
    if (notification.read_at || savingId || markingAllRead) return;
    setSavingId(notification.id);
    setError('');

    try {
      const readAt = new Date().toISOString();
      const { data, error: updateError } = await supabase
        .from('notifications')
        .update({ read_at: readAt })
        .eq('id', notification.id)
        .eq('user_id', userId)
        .is('read_at', null)
        .select('id, read_at')
        .maybeSingle();

      if (updateError || !data) {
        setError('This notification could not be marked as read. Please try again.');
        return;
      }

      setNotifications((current) => current.map((item) =>
        item.id === data.id ? { ...item, read_at: data.read_at } : item
      ));
    } catch {
      setError('This notification could not be marked as read. Please try again.');
    } finally {
      setSavingId(null);
    }
  }

  async function markAllNotificationsRead() {
    if (!unreadCount || savingId || markingAllRead) return;
    setMarkingAllRead(true);
    setError('');

    try {
      const readAt = new Date().toISOString();
      const { data, error: updateError } = await supabase
        .from('notifications')
        .update({ read_at: readAt })
        .eq('user_id', userId)
        .is('read_at', null)
        .select('id, read_at');

      if (updateError) {
        setError('Notifications could not be marked as read. Please try again.');
        return;
      }

      const readAtById = new Map((data || []).map((item) => [item.id, item.read_at]));
      setNotifications((current) => current.map((item) => readAtById.has(item.id)
        ? { ...item, read_at: readAtById.get(item.id) }
        : item
      ));
    } catch {
      setError('Notifications could not be marked as read. Please try again.');
    } finally {
      setMarkingAllRead(false);
    }
  }

  return (
    <div className="notification-nav-item" ref={panelRef}>
      <button
        type="button"
        className="notification-nav-button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">🔔</span>
        <span>Notifications</span>
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>

      {open && (
        <section className="notification-panel" aria-label="Your notifications">
          <header className="notification-panel-header">
            <div>
              <h2>Notifications</h2>
              <p>{unreadCount ? `${unreadCount} unread` : 'You are all caught up'}</p>
            </div>
            <button
              type="button"
              className="notification-mark-all"
              onClick={markAllNotificationsRead}
              disabled={!unreadCount || markingAllRead || savingId !== null}
            >
              {markingAllRead ? 'Marking...' : 'Mark all read'}
            </button>
          </header>

          {realtimeUnavailable && (
            <p className="notification-realtime-note">Live updates are unavailable. Your notification list can still be refreshed.</p>
          )}
          {error && <p className="notification-error" role="alert">{error}</p>}

          {loading ? (
            <p className="notification-empty-state" role="status">Loading notifications...</p>
          ) : error && notifications.length === 0 ? (
            <button type="button" className="notification-retry" onClick={() => setReloadCount((count) => count + 1)}>
              Retry
            </button>
          ) : notifications.length === 0 ? (
            <p className="notification-empty-state">No notifications yet.</p>
          ) : (
            <ul className="notification-list">
              {notifications.map((notification) => {
                const presentation = notificationTypes[notification.type] || {
                  icon: '🔔',
                  fallback: 'You have a new RentLoop notification.',
                };
                const message = typeof notification.message === 'string' && notification.message.trim()
                  ? notification.message
                  : presentation.fallback;

                return (
                  <li className={`notification-item ${notification.read_at ? 'read' : 'unread'}`} key={notification.id}>
                    <span className="notification-type-icon" aria-hidden="true">{presentation.icon}</span>
                    <div className="notification-item-content">
                      <p>{message}</p>
                      <time dateTime={notification.created_at}>{formatNotificationDate(notification.created_at)}</time>
                      {!notification.read_at && (
                        <button
                          type="button"
                          className="notification-mark-one"
                          onClick={() => markNotificationRead(notification)}
                          disabled={savingId !== null || markingAllRead}
                        >
                          {savingId === notification.id ? 'Saving...' : 'Mark as read'}
                        </button>
                      )}
                    </div>
                    {!notification.read_at && <span className="notification-unread-dot" aria-label="Unread" />}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

export default Notifications;
