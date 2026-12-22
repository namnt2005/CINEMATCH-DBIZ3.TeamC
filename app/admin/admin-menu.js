'use client';
// The shared admin menu (SC-34 #2) on app/components/ui/admin-nav.js: the items of lib/admin/menu.js for the role,
// the pages that exist on this branch only, the current page marked, counts in the label. The counts are the
// overview tiles (GET /api/admin/overview, specs/010-m10-backoffice T102); a page may pass its own fresher counts.
// When the overview cannot be read, the menu shows no counts.
import { useEffect, useState } from 'react';
import AdminNav from '../components/ui/admin-nav.js';
import { useT } from '../../lib/i18n/client.js';
import { adminMenu } from '../../lib/admin/menu.js';

/** Tile counts by menu key from an overview body; failed tiles are left out. */
export function countsOf(overview) {
  return Object.fromEntries((overview?.tiles || []).filter(tile => Number.isFinite(tile.count)).map(tile => [tile.key, tile.count]));
}

/** @param {{ role: string, current: string, counts?: Record<string, number>, overview?: object }} props */
export default function AdminMenu({ role, current, counts, overview }) {
  const t = useT();
  const [fetched, setFetched] = useState(null);

  useEffect(() => {
    if (overview) return undefined;
    let live = true;
    fetch('/api/admin/overview', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(body => { if (live && body) setFetched(countsOf(body)); })
      .catch(() => null);
    return () => { live = false; };
  }, [overview]);

  const merged = { ...(overview ? countsOf(overview) : fetched || {}), ...(counts || {}) };
  const items = adminMenu(role, merged).filter(item => item.ready).map(item => ({
    href: item.href,
    label: item.count === null ? t(item.label) : t('adminmenu.item_count', { label: t(item.label), count: item.count })
  }));
  return <AdminNav items={items} current={current} label={t('adminmenu.label')} />;
}
