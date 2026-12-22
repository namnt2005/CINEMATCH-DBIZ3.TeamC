'use client';
// SC-16 *I'm interested in this location* (M7 FR-001, R10): records the interest for one of the member's
// owner / edit projects, which drafts (or extends) that project's notice for the province on SC-32.
// Look: Light v4, app/components/ui/.
import { useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import { interestChoice } from '../../projects/[id]/provinces/provinces-view.js';
import Button from '../../components/ui/button.js';
import Select from '../../components/ui/select.js';
import Notice from '../../components/ui/notice.js';
import styles from './detail.module.css';

export default function InterestButton({ locationId, signedIn, projects, loginHref }) {
  const t = useT();
  const choice = interestChoice({ signedIn, projects });
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState(choice.projects?.[0]?.project_id ?? '');
  const [done, setDone] = useState(null);
  const [failed, setFailed] = useState(null);

  if (choice.kind === 'signin') return <div><Button variant="secondary" href={loginHref}>{t('notices.interest.signin')}</Button></div>;
  if (choice.kind === 'none') return <a href="/projects" className={styles.link}>{t('notices.interest.none')}</a>;
  if (done) return <a role="status" href={`/projects/${done}/provinces`} className={styles.done}>{t('notices.interest.done')}</a>;

  async function save(e) {
    e.preventDefault();
    setFailed(null);
    const res = await fetch(`/api/projects/${projectId}/interests`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ location_id: locationId }) }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    if (res?.status === 201) setDone(projectId);
    else setFailed(t(body.error === 'ALREADY_SENT' ? 'notices.interest.already_sent' : 'notices.interest.failed'));
  }

  if (!open) return <div><Button variant="secondary" onClick={() => setOpen(true)}>{t('notices.interest.button')}</Button></div>;
  return (
    <form onSubmit={save} className={styles.interest}>
      <Select label={t('notices.interest.choose')} value={projectId} onChange={e => setProjectId(e.target.value)}
        options={choice.projects.map(p => ({ value: p.project_id, label: p.project_name }))} />
      <Button type="submit">{t('notices.interest.button')}</Button>
      {failed ? <Notice tone="danger" className={styles.error}>{failed}</Notice> : null}
    </form>
  );
}
