'use client';
// SC-36 in the order of docs/screens/screen-spec-SC-36.md: title and summary (#3), status chips (#4), list (#5),
// organisation header (#6), document (#7), references (#8), review guide (#9, not stored), Article 13 switch (#10),
// Approve with its preview (#11), reason + Reject (#12), audit note (#13). Status tabs (ui/tabs), the list on
// ui/data-table (X-07). Every text from lib/i18n.
import { useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import { approvalPreview, canReject, canSwitchArt13On, STATUS_TABS } from './queue-view.js';
import Panel from '../../components/ui/panel.js';
import Button from '../../components/ui/button.js';
import Badge from '../../components/ui/badge.js';
import Tabs, { TabPanel } from '../../components/ui/tabs.js';
import DataTable from '../../components/ui/data-table.js';
import Checkbox from '../../components/ui/checkbox.js';
import TextArea from '../../components/ui/text-area.js';
import Notice from '../../components/ui/notice.js';
import EmptyState from '../../components/ui/empty-state.js';
import styles from '../staff.module.css';

const TONE = { pending: 'warning', approved: 'success', rejected: 'danger' };

const vnDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const post = async (url, body) => { const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null); return res?.ok ?? false; };

export default function VerificationQueue({ initial, provinces }) {
  const t = useT();
  const [queue, setQueue] = useState(initial);
  const [tab, setTab] = useState('pending');
  const [selected, setSelected] = useState(initial.requests[0]?.request_id ?? null);
  const [reason, setReason] = useState('');
  const [businessLine, setBusinessLine] = useState(false);
  const [message, setMessage] = useState(null);
  const [docError, setDocError] = useState(null);
  const current = queue.requests.find(r => r.request_id === selected) ?? null;
  const preview = approvalPreview(new Date());

  async function load(next = tab, keep = null) {
    const res = await fetch(`/api/admin/verification?status=${next}`).catch(() => null);
    if (!res?.ok) return;
    const body = await res.json();
    setQueue(body);
    setTab(next);
    setSelected(keep ?? body.requests[0]?.request_id ?? null);
  }
  async function decide(decision) {
    const ok = await post(`/api/admin/verification/${current.request_id}/decision`, decision === 'rejected' ? { decision, reason } : { decision });
    setMessage({ ok, text: t(ok ? 'queue.done' : 'queue.failed') });
    if (ok) { setReason(''); await load(tab); }
  }
  async function art13(on) {
    const ok = await post(`/api/admin/organisations/${current.org.org_id}/art13`, on ? { on, business_line_confirmed: businessLine } : { on });
    setMessage({ ok, text: t(ok ? 'queue.done' : 'queue.failed') });
    if (ok) { setBusinessLine(false); await load(tab, current.request_id); }
  }
  async function openDocument() {
    setDocError(null);
    const res = await fetch(`/api/admin/verification/${current.request_id}/document`).catch(() => null);
    if (res?.ok) window.open((await res.json()).url, '_blank', 'noopener');
    else setDocError(t('queue.document_missing'));
  }

  const columns = [
    { key: 'org', label: t('queue.col.organisation'), render: (r) => r.org.org_name },
    { key: 'status', label: t('queue.col.status'), render: (r) => <Badge tone={TONE[r.status] || 'neutral'} label={t(`verification.status.${r.status}`)} /> },
    { key: 'date', label: t('queue.col.date'), render: (r) => vnDate(r.decided_at || r.submitted_at) },
    { key: 'hq', label: t('queue.col.province'), render: (r) => provinces[r.org.hq_province] || '—' },
    { key: 'open', label: t('queue.col.action'), align: 'end', render: (r) => (
      <Button variant={r.request_id === selected ? 'secondary' : 'outline'} size="compact" aria-current={r.request_id === selected ? 'true' : undefined}
        onClick={() => setSelected(r.request_id)}>{t('queue.view')}</Button>
    ) }
  ];
  return (
    <div className={styles.page}>
      <p className={styles.muted}>{queue.counts.pending ? t('queue.summary', { n: queue.counts.pending, days: queue.oldest_pending_days ?? 0 }) : t('queue.summary_none')}</p>
      <Tabs label={t('queue.title')} idPrefix="queue" value={tab} onChange={(id) => load(id)}
        items={STATUS_TABS.map(s => ({ id: s, label: t(`verification.status.${s}`), count: s !== 'all' ? (queue.counts[s] ?? 0) : undefined }))} />
      {message ? <Notice tone={message.ok ? 'success' : 'danger'} title={message.text} /> : null}
      {STATUS_TABS.map(s => (
        <TabPanel key={s} id={s} value={tab} idPrefix="queue">
          {s !== tab ? null : (
            <div className={styles.columns}>
              <DataTable caption={t('queue.title')} captionHidden columns={columns} rows={queue.requests} rowKey="request_id"
                empty={<EmptyState icon="check" title={t('queue.empty')} />} />
              {current ? (
                <Panel aria-labelledby="detail" padding="large">
                  <div className={styles.stack}>
                    <div className={styles.stackTight}>
                      <h2 id="detail" className={styles.sectionTitle}>{current.org.org_name}</h2>
                      <p className={styles.small}>{t('queue.org_line', { legal_form: current.org.legal_form, province: provinces[current.org.hq_province] || '—', names: current.partner_names.join(', ') || '—' })}</p>
                      <p className={styles.text}>{current.org.service_groups.map(g => t(`partners.group.${g}`)).join(' · ')}</p>
                    </div>
                    <div className={styles.actions}><Button variant="outline" size="small" onClick={openDocument}>{t('queue.open_document')}</Button></div>
                    {docError ? <Notice tone="danger" title={docError} /> : null}
                    <div className={styles.stackTight}>
                      <h3 className={styles.subTitle}>{t('queue.references')}</h3>
                      <ul className={styles.bullets}>{current.reference_projects.map((r, i) => <li key={i}>{r}</li>)}</ul>
                    </div>
                    <fieldset className={styles.fieldset}>
                      <legend className={styles.legend}>{t('queue.guide')}</legend>
                      {['valid', 'name', 'references'].map(k => <Checkbox key={`${current.request_id}-${k}`} label={t(`queue.guide.${k}`)} />)}
                    </fieldset>
                    <Panel as="div" tone="sand">
                      <div className={styles.stackTight}>
                        <h3 className={styles.subTitle}>{t('queue.art13')}: {t(current.org.art13_eligible ? 'queue.art13.yes' : 'queue.art13.no')}</h3>
                        {!current.org.art13_eligible ? (
                          <>
                            <Checkbox label={t('queue.art13_confirm')} checked={businessLine} onChange={e => setBusinessLine(e.target.checked)} />
                            <div className={styles.actions}><Button variant="outline" size="small" disabled={!canSwitchArt13On(businessLine)} onClick={() => art13(true)}>{t('queue.art13_on')}</Button></div>
                          </>
                        ) : <div className={styles.actions}><Button variant="outline" size="small" onClick={() => art13(false)}>{t('queue.art13_off')}</Button></div>}
                      </div>
                    </Panel>
                    {current.status === 'pending' ? (
                      <div className={styles.stack}>
                        <div className={styles.stackTight}>
                          <p className={styles.text} id="approve-preview">{t('queue.approve_preview', { from: vnDate(preview.from), until: vnDate(preview.until) })}</p>
                          <div className={styles.actions}><Button aria-describedby="approve-preview" onClick={() => decide('approved')}>{t('queue.approve')}</Button></div>
                        </div>
                        <div className={styles.stackTight}>
                          <TextArea label={t('queue.reason')} rows={3} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} />
                          <div className={styles.actions}><Button variant="outline" disabled={!canReject(reason)} onClick={() => decide('rejected')}>{t('queue.reject')}</Button></div>
                        </div>
                      </div>
                    ) : current.reason ? <p className={styles.text}>{current.reason}</p> : null}
                    <p className={styles.caption}>{t('queue.audit_note')}</p>
                  </div>
                </Panel>
              ) : queue.requests.length ? <p className={styles.muted}>{t('queue.select')}</p> : null}
            </div>
          )}
        </TabPanel>
      ))}
    </div>
  );
}
