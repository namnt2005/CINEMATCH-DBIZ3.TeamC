'use client';
// The shared admin menu (SC-34 #2) on app/components/ui/admin-nav.js: the items of lib/admin/menu.js for the role,
// the pages that exist on this branch only, the current page marked, counts in the label.
import AdminNav from '../components/ui/admin-nav.js';
import { useT } from '../../lib/i18n/client.js';
import { adminMenu } from '../../lib/admin/menu.js';

/** @param {{ role: string, current: string, counts?: Record<string, number> }} props */
export default function AdminMenu({ role, current, counts }) {
  const t = useT();
  const items = adminMenu(role, counts).filter(item => item.ready).map(item => ({
    href: item.href,
    label: item.count === null ? t(item.label) : t('adminmenu.item_count', { label: t(item.label), count: item.count })
  }));
  return <AdminNav items={items} current={current} label={t('adminmenu.label')} />;
}
