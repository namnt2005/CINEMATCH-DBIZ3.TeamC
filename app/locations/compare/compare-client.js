'use client';
// SC-17 Location comparison (specs/011-m3-compare; FR-016, FR-017, SR-181 … SR-185, BR-003, Q4). States: Default
// (2–4 columns), Empty (0–1), 4 full (no add slot), Too many (address with more than 4: the first 4 and a notice),
// Loading, Error (the basket is kept). The table is a real <table> that scrolls in its own frame with the criteria
// column pinned; ✓ / △ / *to verify* always come with words. *Remove* only takes a location out of the browser
// basket (decision 10). Project mode (R5, R7, FR-018): with project= the columns carry the project's roles and
// *Set as primary* / *Set as backup* write the shortlist (owner / edit; a view member sees them disabled with the
// reason; a guest gets links to sign in; a member without project= chooses a project first). A shortlisted location
// that is no longer published keeps its column, without set buttons (BR-008). Look: Light v4 tokens and
// app/components/ui/ (frames not exported: build-log §3).
import React, { useEffect, useState } from 'react';
import { useLocale, useT } from '../../../lib/i18n/client.js';
import { fromAddress, read, remove, write, MAX_COMPARE } from '../../../lib/locations/basket.js';
import { availabilityText } from '../labels.js';
import { compareHref, searchHref, noteText, readinessText, setAction, STATE_SYMBOL } from './compare-view.js';
import PageHeader from '../../components/ui/page-header.js';
import Panel from '../../components/ui/panel.js';
import Button from '../../components/ui/button.js';
import Notice from '../../components/ui/notice.js';
import Badge from '../../components/ui/badge.js';
import Select from '../../components/ui/select.js';
import StatusBadge from '../../components/ui/status-badge.js';
import EmptyState from '../../components/ui/empty-state.js';
import ErrorState from '../../components/ui/error-state.js';
import LoadingState from '../../components/ui/loading-state.js';
import Icon from '../../components/ui/icons.js';
import { cx } from '../../components/ui/cx.js';
import { withProject } from '../../partners/project-param.js';
import styles from './compare.module.css';

function Photo({ url, alt }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return <div className={styles.photoMissing} aria-hidden="true"><Icon name="photo" /></div>;
  return <img src={url} alt={alt} className={styles.photo} onError={() => setFailed(true)} />;
}

export default function CompareClient({ ids = '', query = {}, projectId = null, signedIn = false, projects = [] }) {
  const t = useT();
  const locale = useLocale();
  const parsed = fromAddress(ids);
  const tooMany = parsed.slugs.length === MAX_COMPARE && parsed.dropped.length > 0;
  const [slugs, setSlugs] = useState(parsed.slugs);
  const [data, setData] = useState(null);
  const [project, setProject] = useState(projectId);
  const [loading, setLoading] = useState(parsed.slugs.length >= 2 || Boolean(projectId));
  const [error, setError] = useState(false);
  const [removedNote, setRemovedNote] = useState('');
  const [setNote, setSetNote] = useState(null);
  const [busy, setBusy] = useState('');

  // R5: with project= and no ids, the API answers with the project's shortlist
  const load = async (list, inProject = project) => {
    if (list.length < 2 && !inProject) { setLoading(false); return; }
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(compareHref(list, query, inProject).replace('/locations/compare', '/api/locations/compare'));
      if (!res.ok) throw new Error('compare');
      const body = await res.json();
      setData(body);
      if (list.length === 0) setSlugs(body.columns.map((c) => c.slug));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  // The address is read once: ids and the query do not change while the page is open (R1)
  useEffect(() => { load(parsed.slugs); }, []);

  // R7: a member without project= picks one of their projects; the address keeps it (X-05)
  const onChoose = (event) => {
    const chosen = event.target.value || null;
    if (!chosen) return;
    setProject(chosen);
    setSetNote(null);
    window.history.replaceState({}, '', compareHref(slugs, query, chosen));
    load(slugs, chosen);
  };

  // FR-018: one write path (POST /api/projects/:id/shortlist); the strip names the demoted primary
  const onSet = async (column, role) => {
    setBusy(`${column.slug}:${role}`);
    setSetNote(null);
    try {
      const res = await fetch(`/api/projects/${project}/shortlist`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ location_slug: column.slug, role })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSetNote({ tone: 'danger', lines: [t(body.error ? `compare.set.error.${body.error}` : 'compare.set.error')] });
        return;
      }
      const demoted = body.demoted?.location_slug ?? null;
      setData((d) => ({ ...d, columns: d.columns.map((c) => {
        if (c.slug === column.slug) return { ...c, shortlist_role: role };
        if (c.slug === demoted) return { ...c, shortlist_role: 'backup' };
        return c;
      }) }));
      const lines = [t(`compare.set.done_${role}`, { name: column.name_en })];
      if (body.demoted) lines.push(t('compare.set.demoted', { name: body.demoted.name_en }));
      if (body.locations_score !== null && body.locations_score !== undefined) lines.push(t('compare.set.score', { score: body.locations_score }));
      setSetNote({ tone: 'success', lines });
    } catch {
      setSetNote({ tone: 'danger', lines: [t('compare.set.error')] });
    } finally {
      setBusy('');
    }
  };

  const onRemove = (column) => {
    const next = slugs.filter((s) => s !== column.slug);
    write(window.sessionStorage, remove(read(window.sessionStorage), column.slug));
    window.history.replaceState({}, '', compareHref(next, query, project));
    setSlugs(next);
    setRemovedNote(t('compare.removed', { name: column.name_en }));
  };

  // Columns still shown, in address order (Remove filters locally; the data does not change)
  const indexes = data ? data.columns.map((c, i) => (slugs.includes(c.slug) ? i : -1)).filter((i) => i >= 0) : [];
  const columns = indexes.map((i) => data.columns[i]);
  const month = data?.context?.shoot_month ?? null;
  const crew = query.crew_size || null;
  const back = withProject(searchHref(query), project);
  const permission = data?.context?.project?.permission ?? null;
  const action = setAction({ signedIn, permission, projectId: project, slugs, query });
  const projectTitle = data?.context?.project?.title ?? null;

  const rowLabel = (key) => {
    if (key === 'crew' && crew) return t('compare.row.crew_size', { crew: t(`crew.${crew}`) });
    if (key === 'weather' && month) return t('compare.row.weather_month', { month });
    return t(`compare.row.${key}`);
  };

  const count = loading ? slugs.length : columns.length;
  const header = (
    <PageHeader title={t('compare.title', { count, max: MAX_COMPARE })}
      lead={[projectTitle ? t('compare.context.project', { title: projectTitle }) : null,
        month ? t('compare.context.month', { month }) : t('compare.context.none')].filter(Boolean).join(' · ')} />
  );

  let body;
  if (loading) {
    body = <LoadingState label={t('compare.loading')} lines={8} />;
  } else if (error) {
    body = <ErrorState title={t('compare.error')} onRetry={() => load(slugs)} retryLabel={t('ui.retry')} />;
  } else if (!data || columns.length < 2) {
    body = (
      <EmptyState icon="map" title={t('compare.empty.title')} text={t('compare.empty.text')}
        action={<Button variant="secondary" href={back}>{t('compare.back')}</Button>} />
    );
  } else {
    const addSlot = columns.length < MAX_COMPARE;
    body = (
      <Panel padding="large" className={styles.stack}>
        {/* SC-17 #5: hidden when 4 columns are filled */}
        {action.kind === 'choose' ? (
          <div className={styles.choose}>
            {projects.length ? (
              <Select id="compare-project" label={t('compare.set.choose_label')} placeholder={t('compare.set.choose_placeholder')}
                options={projects.map((p) => ({ value: p.project_id, label: p.project_name }))} defaultValue="" onChange={onChoose} />
            ) : <p className={styles.note}>{t('compare.set.choose_none')}</p>}
          </div>
        ) : null}
        {action.kind === 'set' && action.disabled ? <p id="compare-set-reason" className={styles.note}>{t(action.reason)}</p> : null}
        {addSlot ? (
          <div className={styles.actions}>
            <Button variant="outline" size="small" href={back} icon="arrow">{t('compare.add', { left: MAX_COMPARE - columns.length })}</Button>
          </div>
        ) : null}
        <div className={styles.frame} role="region" aria-labelledby="compare-caption" tabIndex={0}>
          <table className={styles.table}>
            <caption id="compare-caption" className="visually-hidden">{t('compare.caption', { count: columns.length })}</caption>
            <thead>
              <tr>
                <th scope="col" className={styles.criteria}><span className="visually-hidden">{t('compare.criteria')}</span></th>
                {columns.map((col) => (
                  <th scope="col" key={col.slug} className={styles.location}>
                    <Photo url={col.image_url} alt={t('detail.photo.alt', { name: col.name_en })} />
                    <a href={withProject(`/locations/${col.slug}`, projectId)} className={styles.name}>{col.name_en}</a>
                    <span className={styles.province}>{col.province}</span>
                    {col.availability ? <span className={styles.badgeRow}><StatusBadge status={col.availability} label={availabilityText(t, col.availability)} /></span> : null}
                    {col.shortlist_role ? <span className={styles.badgeRow}><Badge tone={col.shortlist_role === 'primary' ? 'success' : 'info'} label={t(`compare.set.role.${col.shortlist_role}`)} /></span> : null}
                    {col.published ? null : <span className={styles.unpublished}>{t('compare.unpublished')}</span>}
                    <span className={styles.score}>
                      {col.score === null ? <>{'—'} <span className={styles.scoreLabel}>{t('compare.score_none')}</span></>
                        : <>{col.score} <span className={styles.scoreLabel}>{t('compare.score')}</span></>}
                    </span>
                    {col.published && action.kind !== 'choose' ? (
                      <span className={styles.setButtons}>
                        {['primary', 'backup'].filter((role) => col.shortlist_role !== role).map((role) => (action.kind === 'login' ? (
                          <Button key={role} variant="outline" size="small" href={action.href}>{t(`compare.set.${role}`)}</Button>
                        ) : (
                          <Button key={role} variant={role === 'primary' ? 'secondary' : 'outline'} size="small" disabled={action.disabled}
                            busy={busy === `${col.slug}:${role}`} onClick={() => onSet(col, role)}
                            aria-label={t(`compare.set.${role}_label`, { name: col.name_en })}
                            aria-describedby={action.disabled ? 'compare-set-reason' : undefined}>{t(`compare.set.${role}`)}</Button>
                        )))}
                      </span>
                    ) : null}
                    <Button variant="text" size="small" onClick={() => onRemove(col)}
                      aria-label={t('compare.remove_label', { name: col.name_en })}>{t('compare.remove')}</Button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className={styles.criteria}>{rowLabel(row.key)}</th>
                  {indexes.map((i) => {
                    const cell = row.cells[i];
                    if (row.key === 'province_readiness') {
                      const r = readinessText(t, cell, locale);
                      return (
                        <td key={data.columns[i].slug}>
                          <span className={styles.index}>{r.value}</span>
                          {r.note ? <span className={styles.note}>{r.note}</span> : null}
                          {cell.href ? <a href={cell.href} className={styles.readinessLink}>{t('compare.readiness.open')}</a> : null}
                        </td>
                      );
                    }
                    return (
                      <td key={data.columns[i].slug} className={styles[cell.state]}>
                        {STATE_SYMBOL[cell.state] ? <span aria-hidden="true" className={styles.symbol}>{STATE_SYMBOL[cell.state]}</span> : null}
                        <span className={cell.state === 'to_verify' ? styles.verify : 'visually-hidden'}>{t(`compare.state.${cell.state}`)}</span>
                        <span className={styles.note}>{noteText(t, cell.note)}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.legend}>
          <span><span aria-hidden="true" className={styles.meets}>✓</span> {t('compare.state.meets')}</span>
          <span><span aria-hidden="true" className={styles.caution}>△</span> {t('compare.state.caution')}</span>
          <span><span className={styles.verify}>{t('compare.state.to_verify')}</span> {t('compare.legend.to_verify')}</span>
        </p>
      </Panel>
    );
  }

  return (
    <main className={styles.page}>
      {header}
      {tooMany ? <Notice tone="warning" title={t('compare.too_many')} /> : null}
      {data?.dropped?.length ? <Notice tone="info">{t('compare.dropped', { count: data.dropped.length })}</Notice> : null}
      <p role="status" className="visually-hidden">{removedNote}</p>
      {setNote ? (
        <Notice tone={setNote.tone} role={setNote.tone === 'success' ? 'status' : 'alert'}>{setNote.lines.join(' ')}</Notice>
      ) : null}
      {body}
    </main>
  );
}
