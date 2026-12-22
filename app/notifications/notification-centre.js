'use client';
// SC-09, in the order of docs/screens/screen-spec-SC-09.md: title and unread count (#2) → All / Unread (#3)
// → Mark all as read (#4) → rows (#5–#9) → Show older (#10); then the empty, error and success states.
// Rows are the user's own, newest first (SR-241, SR-242). The screens they point to (SC-25, SC-32, SC-33)
// are not built yet, so rows have no *Open* button for now.
// Look: Light v4 tokens and app/components/ui/ (states Loading → loading.js, All empty, Unread empty, Retry).
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '../../lib/i18n/client.js';
import { formatDate, formatTime } from '../../lib/i18n/format.js';
import PageHeader from '../components/ui/page-header.js';
import Tabs from '../components/ui/tabs.js';
import Button from '../components/ui/button.js';
import Badge from '../components/ui/badge.js';
import Notice from '../components/ui/notice.js';
import EmptyState from '../components/ui/empty-state.js';
import ErrorState from '../components/ui/error-state.js';
import AuthFrame from '../components/auth/frame.js';
import styles from './notifications.module.css';

/** Readable label of an event and the detail from its payload (FR-009, contracts/notifications.contract.md). */
export function eventText(t, { event_type: type, payload = {} }) {
  const label = t(`notification.event.${type}`);
  const title = label === `notification.event.${type}` ? t('notification.event.other') : label;
  const detail = payload.project || payload.org || payload.province
    || (payload.days_left ? t('notification.days_left', { days: payload.days_left }) : '');
  return { title, detail };
}

async function post(body) {
  const res = await fetch('/api/notifications/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error('notification.error.mark');
  return res.json();
}

export default function NotificationCentre({ initial, unreadOnly }) {
  const t = useT();
  const router = useRouter();
  const [rows, setRows] = useState(initial?.notifications ?? []);
  const [unread, setUnread] = useState(initial?.unread_count ?? 0);
  const [hasMore, setHasMore] = useState(Boolean(initial?.has_more));
  const [failed] = useState(initial === null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [notice, setNotice] = useState(null);

  async function markOne(id) {
    setRows(list => list.map(n => (n.notification_id === id ? { ...n, read_at: new Date().toISOString() } : n)));
    try {
      const { unread_count } = await post({ ids: [id] });
      setUnread(unread_count);
      router.refresh(); // the header badge follows
    } catch {
      // Error state: the row returns to unread with a short message
      setRows(list => list.map(n => (n.notification_id === id ? { ...n, read_at: null } : n)));
      setNotice({ type: 'error', text: t('notification.error.mark') });
    }
  }

  async function markAll() {
    try {
      const { unread_count } = await post({ all: true });
      setRows(list => (unreadOnly ? [] : list.map(n => ({ ...n, read_at: n.read_at || new Date().toISOString() }))));
      setUnread(unread_count);
      setNotice({ type: 'success', text: t('notification.all_marked') });
      router.refresh();
    } catch {
      setNotice({ type: 'error', text: t('notification.error.mark') });
    }
  }

  async function loadOlder() {
    setLoadingOlder(true);
    const before = rows.at(-1)?.created_at;
    try {
      const res = await fetch(`/api/notifications?${new URLSearchParams({ unread_only: String(unreadOnly), before })}`);
      if (!res.ok) throw new Error('notification.error.load');
      const data = await res.json();
      setRows(list => [...list, ...data.notifications]);
      setHasMore(data.has_more);
    } catch {
      setNotice({ type: 'error', text: t('notification.error.load') });
    }
    setLoadingOlder(false);
  }

  // #3: the tabs are links, so ?filter=unread stays in the URL
  const tabs = [
    { id: 'all', label: t('notification.tab.all'), href: '/notifications' },
    { id: 'unread', label: t('notification.tab.unread'), href: '/notifications?filter=unread' }
  ];

  return (
    <AuthFrame>
      <div className={styles.page}>
        <PageHeader
          title={t('notification.title')}
          lead={unread > 0 ? <Badge tone="danger" label={t('notification.unread_count', { count: unread })} /> : null}
          actions={unread > 0 ? <Button variant="outline" onClick={markAll}>{t('notification.mark_all')}</Button> : null}
        />
        <Tabs items={tabs} value={unreadOnly ? 'unread' : 'all'} label={t('notification.filter')} />

        {notice ? <Notice tone={notice.type === 'error' ? 'danger' : 'success'}>{notice.text}</Notice> : null}

        {failed ? (
          <ErrorState title={t('notification.error.load')} retryLabel={t('notification.retry')} onRetry={() => router.refresh()} />
        ) : rows.length === 0 ? (
          <EmptyState icon="check" title={unreadOnly ? t('notification.empty.unread') : t('notification.empty.all')} />
        ) : (
          <ul className={styles.list}>
            {rows.map(n => {
              const { title, detail } = eventText(t, n);
              const isUnread = !n.read_at;
              return (
                <li key={n.notification_id} className={`${styles.row} ${isUnread ? styles.unread : ''}`}>
                  <span aria-hidden="true" className={styles.dot} />
                  <div className={styles.body}>
                    <div className={styles.text}>
                      <p className={styles.eventTitle}>
                        {isUnread ? <span className="visually-hidden">{t('notification.unread')} </span> : null}
                        {title}
                      </p>
                      {detail ? <p className={styles.detail}>{detail}</p> : null}
                      <p className={styles.when}>{t('notification.when', { date: formatDate(n.created_at), time: formatTime(n.created_at) })}</p>
                    </div>
                    {isUnread ? <Button variant="text" size="small" onClick={() => markOne(n.notification_id)}>{t('notification.mark_one')}</Button> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {hasMore && !failed ? (
          <div className={styles.more}>
            <Button variant="outline" onClick={loadOlder} busy={loadingOlder}>
              {loadingOlder ? t('notification.loading') : t('notification.older')}
            </Button>
          </div>
        ) : null}
      </div>
    </AuthFrame>
  );
}
