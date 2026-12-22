'use client';
// SC-38 in the order of docs/screens/screen-spec-SC-38.md: pending count (#3), type filter (#4), queue oldest first (#5)
// with "Updated after submission" (#6), item header (#7), public and submitted versions side by side (#8), date of the
// public version (#9), reason with a counter (#10), Approve (#11), Hide with reason (#12), audit note (#13).
// Only app/components/ui/ and tokens; every text from lib/i18n (FR-001, FR-002, BR-001, BR-002).
import { useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import { formatDate, formatTime } from '../../../lib/i18n/format.js';
import Panel from '../../components/ui/panel.js';
import Chip from '../../components/ui/chip.js';
import Badge from '../../components/ui/badge.js';
import Button from '../../components/ui/button.js';
import TextArea from '../../components/ui/text-area.js';
import Notice from '../../components/ui/notice.js';
import DataTable from '../../components/ui/data-table.js';
import EmptyState from '../../components/ui/empty-state.js';
import LoadingState from '../../components/ui/loading-state.js';
import ErrorState from '../../components/ui/error-state.js';
import styles from './moderation.module.css';

const TYPES = [null, 'org_profile', 'location_image'];
const REASON_MIN = 10;
const REASON_MAX = 1000;

async function getJson(url) {
  const res = await fetch(url, { cache: 'no-store' }).catch(() => null);
  if (!res?.ok) return null;
  return res.json().catch(() => null);
}

export default function ModerationClient({ initialQueue, initialItem, provinces = {} }) {
  const t = useT();
  const [queue, setQueue] = useState(initialQueue);
  const [queueFailed, setQueueFailed] = useState(!initialQueue);
  const [type, setType] = useState(null);
  const [selectedId, setSelectedId] = useState(initialItem?.content_id ?? null);
  const [item, setItem] = useState(initialItem);
  const [itemState, setItemState] = useState(initialItem ? 'ready' : initialQueue?.items?.length ? 'failed' : 'none');
  const [step, setStep] = useState('list');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(null);
  const [failure, setFailure] = useState(null);

  const items = queue?.items ?? [];
  const shown = type ? items.filter(i => i.content_type === type) : items;
  const countOf = (kind) => (kind ? items.filter(i => i.content_type === kind).length : items.length);
  const when = (value) => ({ date: formatDate(value), time: formatTime(value) });

  async function open(contentId, { toItem = true } = {}) {
    setSelectedId(contentId);
    setReason('');
    setReasonError(null);
    setFailure(null);
    if (toItem) setStep('item');
    if (!contentId) { setItem(null); setItemState('none'); return; }
    setItemState('loading');
    const next = await getJson(`/api/admin/moderation/${contentId}`);
    setItem(next);
    setItemState(next ? 'ready' : 'failed');
  }

  async function reload({ keepType = type } = {}) {
    const next = await getJson('/api/admin/moderation');
    if (!next) { setQueueFailed(true); return null; }
    setQueue(next);
    setQueueFailed(false);
    const visible = keepType ? next.items.filter(i => i.content_type === keepType) : next.items;
    await open(visible[0]?.content_id ?? null, { toItem: false });
    setStep('list');
    return next;
  }

  function chooseType(kind) {
    setType(kind);
    setSuccess(null);
    const visible = kind ? items.filter(i => i.content_type === kind) : items;
    if (!visible.some(i => i.content_id === selectedId)) open(visible[0]?.content_id ?? null, { toItem: false });
  }

  async function decide(decision) {
    if (!item || busy) return;
    const text = reason.trim();
    if (decision === 'hidden' && (text.length < REASON_MIN || text.length > REASON_MAX)) {
      setReasonError(t('moderation.error.reason'));
      return;
    }
    setBusy(true);
    setFailure(null);
    setSuccess(null);
    const res = await fetch(`/api/admin/moderation/${item.content_id}/decision`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(decision === 'hidden' ? { decision, reason: text } : { decision })
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (res?.ok) {
      setSuccess(decision === 'approved' ? t('moderation.success.approve') : t('moderation.success.hide', { name: item.submitted_by_name || '' }));
      await reload();
      return;
    }
    if (res?.status === 422 && body?.fields?.reason) { setReasonError(t(body.fields.reason)); return; }
    if (res?.status === 409) { setFailure(t('moderation.error.not_pending')); await reload(); return; }
    setFailure(t('moderation.error.save'));
  }

  const display = (field, value) => {
    if (value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) return t('moderation.compare.empty_value');
    if (field === 'service_groups') return value.map(g => t(`partners.group.${g}`)).join(', ');
    if (field === 'provinces') return value.map(p => provinces[Number(p)] ?? String(p)).join(', ');
    if (field === 'hq_province') return provinces[Number(value)] ?? String(value);
    if (field === 'working_languages') return value.map(l => String(l).toUpperCase()).join(', ');
    if (Array.isArray(value)) return value.join(', ');
    return String(value);
  };

  const typeLabel = (kind) => t(`moderation.type.${kind}`);

  if (queueFailed) {
    return <ErrorState title={t('moderation.error.load')} onRetry={() => reload()} retryLabel={t('moderation.retry')} />;
  }

  const queueColumns = [
    {
      key: 'item', label: t('moderation.queue.col.item'),
      render: (row) => (
        <div className={styles.queueItem}>
          <Button variant="text" size="compact" onClick={() => open(row.content_id)}
            aria-current={row.content_id === selectedId ? 'true' : undefined}>
            {row.target_name}
          </Button>
          <span className={styles.meta}>{typeLabel(row.content_type)}</span>
          {row.resubmitted ? <Badge tone="warning" label={t('moderation.updated_after_submission')} /> : null}
          {row.content_id === selectedId ? <Badge tone="info" label={t('moderation.queue.open_now')} /> : null}
        </div>
      )
    },
    {
      key: 'submitted', label: t('moderation.queue.col.submitted'),
      render: (row) => <span className={styles.meta}>{t('moderation.queue.submitted', { name: row.submitted_by_name || '', ...when(row.submitted_at) })}</span>
    }
  ];

  const changed = (item?.compare || []).filter(r => r.changed).length;
  const compareColumns = [
    { key: 'field', label: t('moderation.compare.field'), render: (row) => t(`moderation.field.${row.field}`) },
    { key: 'public_value', label: t('moderation.compare.public'), render: (row) => <span className={styles.value}>{display(row.field, row.public_value)}</span> },
    {
      key: 'submitted_value', label: t('moderation.compare.submitted'),
      render: (row) => (row.changed
        ? <ins className={styles.inserted}>{display(row.field, row.submitted_value)}</ins>
        : <span className={styles.value}>{display(row.field, row.submitted_value)}</span>)
    },
    {
      key: 'changed', label: t('moderation.compare.changed'),
      render: (row) => (row.changed ? <Badge tone="warning" label={t('moderation.compare.changed')} /> : <span className={styles.meta}>{t('moderation.compare.unchanged')}</span>)
    }
  ];

  const publicHref = item?.content_type === 'location_image'
    ? (item?.image?.location_slug ? `/locations/${item.image.location_slug}` : null)
    : (item?.organisation_slug ? `/partners/${item.organisation_slug}` : null);

  return (
    <div className={styles.page}>
      <div className={styles.summary}>
        <Badge tone={items.length ? 'warning' : 'neutral'} label={t('moderation.pending_count', { count: queue?.pending ?? 0 })} />
      </div>

      {success ? <Notice tone="success">{success}</Notice> : null}
      {failure ? <Notice tone="danger">{failure}</Notice> : null}

      {items.length === 0 ? (
        <EmptyState
          title={t('moderation.empty')}
          text={queue?.last_decision_at ? t('moderation.empty.last_decision', when(queue.last_decision_at)) : t('moderation.empty.no_decision')}
        />
      ) : (
        <div className={styles.columns} data-step={step}>
          <Panel className={styles.queue} aria-labelledby="moderation-queue-title">
            <h2 id="moderation-queue-title" className={styles.sectionTitle}>{t('moderation.queue.title')}</h2>
            <div role="group" aria-label={t('moderation.filter.label')} className={styles.filters}>
              <p className={styles.filterLabel}>{t('moderation.filter.label')}</p>
              <div className={styles.chips}>
                {TYPES.map(kind => (
                  <Chip key={kind ?? 'all'} selected={type === kind} onClick={() => chooseType(kind)}
                    label={t(kind ? `moderation.filter.${kind}` : 'moderation.filter.all', { count: countOf(kind) })} />
                ))}
              </div>
            </div>
            <DataTable className={styles.queueTable} columns={queueColumns} rows={shown} rowKey="content_id" caption={t('moderation.queue.caption')} captionHidden
              empty={<EmptyState title={t('moderation.empty')}
                text={queue?.last_decision_at ? t('moderation.empty.last_decision', when(queue.last_decision_at)) : t('moderation.empty.no_decision')} />} />
          </Panel>

          <Panel className={styles.detail} padding="large" aria-labelledby="moderation-item-title">
            <div className={styles.back}>
              <Button variant="text" size="small" onClick={() => setStep('list')}>{t('moderation.back_to_queue')}</Button>
            </div>
            {itemState === 'loading' ? <LoadingState label={t('moderation.loading_item')} lines={6} /> : null}
            {itemState === 'failed' ? <ErrorState title={t('moderation.error.item')} onRetry={() => open(selectedId)} retryLabel={t('moderation.retry')} /> : null}
            {itemState === 'ready' && item ? (
              <article className={styles.item}>
                <header className={styles.itemHeader}>
                  <p className={styles.meta}>{typeLabel(item.content_type)}</p>
                  <h2 id="moderation-item-title" className={styles.sectionTitle}>{item.target_name}</h2>
                  <p className={styles.meta}>{t('moderation.item.submitted', { name: item.submitted_by_name || '', ...when(item.submitted_at) })}</p>
                  <div className={styles.badges}>
                    {item.resubmitted ? <Badge tone="warning" label={t('moderation.updated_after_submission')} /> : null}
                    {item.content_type === 'org_profile' ? <Badge tone="info" label={t('moderation.item.changed_count', { count: changed })} /> : null}
                  </div>
                  {publicHref ? (
                    <Button variant="outline" size="small" href={publicHref} target="_blank" rel="noreferrer">
                      {t(item.content_type === 'location_image' ? 'moderation.item.view_location' : 'moderation.item.view_profile')} {t('moderation.item.new_tab')}
                    </Button>
                  ) : null}
                </header>

                {item.content_type === 'org_profile' ? (
                  <>
                    {/* From 768 px: the four-column table. Below 768 px: the public version, then the submitted one,
                        each full width (only one of the two is displayed, so a screen reader meets one) */}
                    <DataTable className={styles.compareTable} columns={compareColumns} rows={item.compare || []} rowKey="field"
                      caption={t('moderation.compare.caption')} />
                    <div className={styles.compareStack}>
                      <h3 className={styles.compareTitle}>{t('moderation.compare.caption')}</h3>
                      <section className={styles.version} aria-label={t('moderation.compare.public')}>
                        <h4 className={styles.versionTitle}>{t('moderation.compare.public')}</h4>
                        <dl className={styles.fields}>
                          {(item.compare || []).map(row => (
                            <div key={row.field} className={styles.fieldRow}>
                              <dt className={styles.fieldName}>{t(`moderation.field.${row.field}`)}</dt>
                              <dd className={styles.fieldValue}><span className={styles.value}>{display(row.field, row.public_value)}</span></dd>
                            </div>
                          ))}
                        </dl>
                      </section>
                      <section className={styles.version} aria-label={t('moderation.compare.submitted')}>
                        <h4 className={styles.versionTitle}>{t('moderation.compare.submitted')}</h4>
                        <dl className={styles.fields}>
                          {(item.compare || []).map(row => (
                            <div key={row.field} className={styles.fieldRow} data-changed={row.changed ? 'true' : undefined}>
                              <dt className={styles.fieldName}>
                                {t(`moderation.field.${row.field}`)}
                                {row.changed ? <Badge tone="warning" label={t('moderation.compare.changed')} /> : null}
                              </dt>
                              <dd className={styles.fieldValue}>
                                {row.changed
                                  ? <ins className={styles.inserted}>{display(row.field, row.submitted_value)}</ins>
                                  : <span className={styles.value}>{display(row.field, row.submitted_value)}</span>}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </section>
                    </div>
                  </>
                ) : (
                  <figure className={styles.photo}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- the submitted photo is shown as stored, outside next/image */}
                    <img src={item.image?.url} alt={t('moderation.image.alt', { name: item.target_name || '' })} className={styles.image} />
                    <figcaption className={styles.meta}>
                      <span>{t('moderation.image.source', { source: item.image?.image_source || t('moderation.compare.empty_value') })}</span>
                      <span>{t('moderation.image.usage_right', { right: item.image?.usage_right || t('moderation.compare.empty_value') })}</span>
                    </figcaption>
                  </figure>
                )}

                <p className={styles.meta}>
                  {item.last_approved_at ? t('moderation.last_public', { date: formatDate(item.last_approved_at) }) : t('moderation.last_public_none')}
                </p>

                <TextArea label={t('moderation.reason.label')} value={reason} rows={4} maxLength={REASON_MAX}
                  hint={t('moderation.reason.hint')} counter={t('moderation.reason.counter', { count: reason.trim().length })}
                  error={reasonError || undefined}
                  onChange={(e) => { setReason(e.target.value); if (reasonError) setReasonError(null); }} />

                <div className={styles.actions}>
                  <Button variant="primary" busy={busy} onClick={() => decide('approved')}>{t('moderation.action.approve')}</Button>
                  <Button variant="outline" busy={busy} onClick={() => decide('hidden')}>{t('moderation.action.hide')}</Button>
                </div>
                <p className={styles.note}>{t('moderation.audit_note')}</p>
              </article>
            ) : null}
          </Panel>
        </div>
      )}
    </div>
  );
}
