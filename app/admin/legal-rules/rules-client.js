'use client';
// SC-37 in the order of docs/screens/screen-spec-SC-37.md: title and rule-set summary (#3), *+ New rule* (#4), filters
// (#5, #6), rule table with status, version and row actions (#7–#10, Create revision D2), editor (#11–#19: code, topic and
// segments, severity, titles, descriptions, Points to consider and fallback keywords, citation), *Save draft* (#20),
// *Approve and sign* with a confirmation (#21), version history (#22) and the audit note (#23). admin reads only (D9):
// a read-only notice, no write control, and a refused action (403) says only the Legal Board may sign or retire.
// A missing citation keeps *Approve and sign* off and marks the field. Sign and Retire ask first in ui/dialog.
import { useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import { rowActions, canSign, missingForSign, historyRows } from '../../../lib/legal/view.js';
import Panel from '../../components/ui/panel.js';
import Button from '../../components/ui/button.js';
import Badge from '../../components/ui/badge.js';
import DataTable from '../../components/ui/data-table.js';
import FilterDropdown from '../../components/ui/filter-dropdown.js';
import TextField from '../../components/ui/text-field.js';
import TextArea from '../../components/ui/text-area.js';
import Select from '../../components/ui/select.js';
import Checkbox from '../../components/ui/checkbox.js';
import RadioGroup from '../../components/ui/radio-group.js';
import FormRow from '../../components/ui/form-row.js';
import Notice from '../../components/ui/notice.js';
import Dialog from '../../components/ui/dialog.js';
import EmptyState from '../../components/ui/empty-state.js';
import styles from '../staff.module.css';

const TONE = { draft: 'warning', approved: 'success', retired: 'neutral' };
import { TOPICS, SEVERITIES, SEGMENTS } from '../../../lib/legal/input.js';

const EMPTY = { rule_code: '', topic: 'security', severity: 'notice', title_vi: '', title_en: '', description_vi: '', description_en: '', guidance_vi: '', guidance_en: '',
  citation: '', keywords_vi: [], keywords_en: [], segments: ['A', 'B', 'C'] };
const words = (s) => s.split(',').map(w => w.trim()).filter(Boolean);

async function call(url, method, body) {
  const res = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
  return { res, out: res ? await res.json().catch(() => ({})) : {} };
}

export default function RulesClient({ initial, history, canWrite }) {
  const t = useT();
  const [data, setData] = useState(initial);
  const [versions, setVersions] = useState(history);
  const [topic, setTopic] = useState('');
  const [status, setStatus] = useState('');
  const [rule, setRule] = useState(null);
  const [message, setMessage] = useState(null);
  const [errors, setErrors] = useState({});
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);
  const editable = canWrite && rule && (rule.status === 'draft' || !rule.rule_id);
  const set = (k, v) => setRule(r => ({ ...r, [k]: v }));

  async function reload(keepId) {
    const [{ out: list }, { out: hist }] = await Promise.all([call('/api/admin/legal-rules', 'GET'), call('/api/admin/rule-set-versions', 'GET')]);
    if (list.rules) setData(list);
    if (hist.versions) setVersions(hist.versions);
    if (keepId) { const { out } = await call(`/api/admin/legal-rules/${keepId}`, 'GET'); if (out.rule_id) setRule(out); }
  }
  async function open(id) { setErrors({}); setMessage(null); const { out } = await call(`/api/admin/legal-rules/${id}`, 'GET'); if (out.rule_id) setRule(out); }
  async function save() {
    setBusy(true);
    const body = { ...rule };
    const { res, out } = rule.rule_id ? await call(`/api/admin/legal-rules/${rule.rule_id}`, 'PATCH', body) : await call('/api/admin/legal-rules', 'POST', body);
    setBusy(false);
    if (res?.ok) { setMessage({ ok: true, text: t('rules.saved') }); setErrors({}); await reload(out.rule_id); }
    else if (res?.status === 403) setMessage({ ok: false, text: t('rules.error.forbidden') });
    else { setErrors(out.fields || {}); setMessage({ ok: false, text: t(out.error === 'CODE_EXISTS' ? 'rules.error.code_exists' : 'rules.failed') }); }
  }
  async function act(action, target = rule) {
    setAsk(null);
    setBusy(true);
    const { res, out } = await call(`/api/admin/legal-rules/${target.rule_id}/${action}`, 'POST');
    setBusy(false);
    if (res?.ok) {
      const text = action === 'sign' ? t('rules.signed', { code: target.rule_code, version: out.rule_version })
        : action === 'retire' ? t('rules.retired') : t('rules.revised', { revision: out.revision, previous: out.revision - 1, code: target.rule_code });
      setMessage({ ok: true, text });
      await reload(out.rule_id ?? target.rule_id);
    } else if (out.error === 'CITATION_REQUIRED') {
      setErrors({ citation: 'rules.error.citation' });
      setMessage({ ok: false, text: t('rules.error.citation') });
    } else if (res?.status === 403 || out.error === 'FORBIDDEN') {
      setMessage({ ok: false, text: t('rules.error.forbidden') });
    } else setMessage({ ok: false, text: t('rules.failed') });
  }
  const confirmFirst = (action, target = rule) => (action === 'revise' ? act(action, target) : setAsk({ action, target }));

  const shown = data.rules.filter(r => (!topic || r.topic === topic) && (!status || r.status === status));
  const missing = rule && rule.rule_id && editable ? missingForSign(rule) : [];
  const fieldError = (k) => (errors[k] ? t(errors[k]) : k === 'citation' && missing.includes('citation') ? t('rules.error.citation') : undefined);
  const text = (k, max) => (
    <TextField label={t(`rules.field.${k}`)} value={rule[k] ?? ''} maxLength={max} disabled={!editable || (k === 'rule_code' && Boolean(rule.rule_id))}
      onChange={e => set(k, k === 'rule_code' ? e.target.value.toUpperCase() : e.target.value)} error={fieldError(k)} />
  );
  const area = (k) => <TextArea label={t(`rules.field.${k}`)} rows={3} value={rule[k] ?? ''} disabled={!editable} onChange={e => set(k, e.target.value)} error={fieldError(k)} />;
  const columns = [
    { key: 'code', label: t('rules.col.rule'), render: (r) => (
      <Button variant="text" size="compact" onClick={() => open(r.rule_id)} aria-current={rule?.rule_id === r.rule_id ? 'true' : undefined}>{`${r.rule_code} · ${r.title_en}`}</Button>
    ) },
    { key: 'topic', label: t('rules.field.topic'), render: (r) => t(`rules.topic.${r.topic}`) },
    { key: 'status', label: t('rules.filter.status'), render: (r) => (
      <span className={styles.row}><Badge tone={TONE[r.status] || 'neutral'} label={t(`rules.status.${r.status}`)} />{r.is_sample ? <Badge tone="info" label={t('rules.sample_short')} /> : null}</span>
    ) },
    { key: 'version', label: t('rules.col.version'), render: (r) => `${t('rules.revision', { n: r.revision })} · ${r.rule_version ?? '—'}` },
    ...(canWrite ? [{ key: 'actions', label: t('rules.col.actions'), align: 'end', render: (r) => (
      <span className={styles.actions}>
        {rowActions(r).filter(a => a !== 'edit' && a !== 'view').map(a => <Button key={a} variant="outline" size="compact" onClick={() => confirmFirst(a, r)}>{t(`rules.action.${a}`)}</Button>)}
      </span>
    ) }] : [])
  ];

  return (
    <div className={styles.page}>
      <div className={`${styles.row} ${styles.between}`}>
        <p className={styles.muted}>{t('rules.summary', { version: data.rule_version ?? '—', approved: data.counts.approved ?? 0, draft: data.counts.draft ?? 0, retired: data.counts.retired ?? 0 })}</p>
        {canWrite ? <Button size="small" onClick={() => { setRule({ ...EMPTY }); setErrors({}); setMessage(null); }}>{t('rules.new')}</Button> : null}
      </div>
      {!canWrite ? <Notice tone="info" title={t('rules.readonly')} /> : null}
      {message ? <Notice tone={message.ok ? 'success' : 'danger'} title={message.text} /> : null}
      <div className={`${styles.filters} ${styles.filters3}`}>
        <FilterDropdown label={t('rules.filter.topic')} value={topic} onChange={e => setTopic(e.target.value)}
          options={[{ value: '', label: t('rules.filter.all') }, ...TOPICS.map(x => ({ value: x, label: t(`rules.topic.${x}`) }))]} />
        <FilterDropdown label={t('rules.filter.status')} value={status} onChange={e => setStatus(e.target.value)}
          options={[{ value: '', label: t('rules.filter.all') }, ...['draft', 'approved', 'retired'].map(x => ({ value: x, label: `${t(`rules.status.${x}`)} (${data.counts[x] ?? 0})` }))]} />
      </div>
      <div className={styles.columns}>
        <section aria-labelledby="list" className={styles.stackTight}>
          <h2 id="list" className={styles.sectionTitle}>{t('rules.list.title')}</h2>
          <DataTable caption={t('rules.list.title')} captionHidden columns={columns} rows={shown} rowKey="rule_id"
            empty={<EmptyState icon="search" title={t(data.rules.length ? 'rules.list.none_filter' : 'rules.list.empty')} />} />
        </section>
        <Panel aria-labelledby="editor" padding="large">
          <div className={styles.stack}>
            <h2 id="editor" className={styles.sectionTitle}>{rule ? `${rule.rule_code || t('rules.new')} · ${rule.status ? t(`rules.status.${rule.status}`) : t('rules.status.draft')}` : t('rules.editor.empty')}</h2>
            {rule ? (
              <>
                {rule.is_sample ? <Notice tone="warning" role="none" title={t('rules.sample')} /> : null}
                {rule.status === 'approved' ? <a href={`/requirements/${rule.rule_slug}`} className={styles.link}>{t('rules.public_link')}</a> : null}
                <FormRow columns={2}>
                  {text('rule_code', 40)}
                  <Select label={t('rules.field.topic')} disabled={!editable} value={rule.topic} onChange={e => set('topic', e.target.value)}
                    options={TOPICS.map(x => ({ value: x, label: t(`rules.topic.${x}`) }))} />
                </FormRow>
                <fieldset className={styles.fieldset} aria-describedby={fieldError('segments') ? 'segments-error' : undefined}>
                  <legend className={styles.legend}>{t('rules.field.segments')}</legend>
                  <div className={styles.row}>
                    {SEGMENTS.map(x => <Checkbox key={x} label={x} disabled={!editable} checked={(rule.segments || []).includes(x)}
                      onChange={e => set('segments', e.target.checked ? [...(rule.segments || []), x] : (rule.segments || []).filter(y => y !== x))} />)}
                  </div>
                  {fieldError('segments') ? <p id="segments-error" role="alert" className={styles.small}>{fieldError('segments')}</p> : null}
                </fieldset>
                <RadioGroup legend={t('rules.field.severity')} name="severity" direction="horizontal" disabled={!editable} value={rule.severity}
                  onChange={e => set('severity', e.target.value)} options={SEVERITIES.map(x => ({ value: x, label: t(`precheck.severity.${x}`) }))} />
                <FormRow columns={2}>{text('title_en', 200)}{text('title_vi', 200)}</FormRow>
                <FormRow columns={2}>{area('description_en')}{area('description_vi')}</FormRow>
                <FormRow columns={2}>{area('guidance_en')}{area('guidance_vi')}</FormRow>
                <FormRow columns={2}>
                  <TextField label={t('rules.field.keywords_en')} disabled={!editable} value={(rule.keywords_en || []).join(', ')} onChange={e => set('keywords_en', words(e.target.value))} error={fieldError('keywords_en')} />
                  <TextField label={t('rules.field.keywords_vi')} disabled={!editable} value={(rule.keywords_vi || []).join(', ')} onChange={e => set('keywords_vi', words(e.target.value))} error={fieldError('keywords_vi')} />
                </FormRow>
                {text('citation', 200)}
                {rule.approved_by ? <p className={styles.small}>{t('rules.signed_line', { date: String(rule.approved_at || '').slice(0, 10), version: rule.rule_version })}</p> : null}
                {editable ? (
                  <div className={styles.stackTight}>
                    <div className={styles.actions}>
                      <Button variant="outline" busy={busy} onClick={save}>{t('rules.save')}</Button>
                      {rule.rule_id ? <Button disabled={!canSign(rule)} aria-describedby={!canSign(rule) ? 'sign-blocked' : undefined} onClick={() => confirmFirst('sign')}>{t('rules.sign')}</Button> : null}
                    </div>
                    {rule.rule_id && !canSign(rule) ? <p id="sign-blocked" className={styles.small}>{t('rules.sign_blocked', { fields: missing.map(k => t(`rules.field.${k}`)).join(', ') })}</p> : null}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        </Panel>
      </div>
      <Panel aria-labelledby="history">
        <div className={styles.stackTight}>
          <h2 id="history" className={styles.sectionTitle}>{t('rules.history.title')}</h2>
          {versions.length === 0 ? <p className={styles.small}>{t('rules.history.empty')}</p> : (
            <ol className={styles.bullets}>
              {historyRows(versions).map(v => <li key={v.rule_version}><strong>{v.rule_version}</strong> · {String(v.created_at || '').slice(0, 10)}{v.signed.length ? ` · ${t('rules.history.signed', { codes: v.signed.join(', ') })}` : ''}{v.retired.length ? ` · ${t('rules.history.retired', { codes: v.retired.join(', ') })}` : ''}</li>)}
            </ol>
          )}
        </div>
      </Panel>
      <p className={styles.caption}>{t('rules.audit_note')}</p>
      <Dialog open={Boolean(ask)} onClose={() => setAsk(null)} onConfirm={() => act(ask.action, ask.target)} busy={busy}
        tone={ask?.action === 'retire' ? 'danger' : 'default'} cancelLabel={t('ui.cancel')}
        title={ask ? t(ask.action === 'sign' ? 'rules.sign' : 'rules.action.retire') : ''}
        confirmLabel={ask ? t(ask.action === 'sign' ? 'rules.sign' : 'rules.action.retire') : undefined}>
        {ask ? <p className={styles.text}>{`${ask.target.rule_code} — ${t(ask.action === 'sign' ? 'rules.confirm.sign' : 'rules.confirm.retire')}`}</p> : null}
      </Dialog>
    </div>
  );
}
