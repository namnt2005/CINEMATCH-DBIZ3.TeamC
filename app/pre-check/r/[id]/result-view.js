'use client';
// SC-48 in the order of docs/screens/screen-spec-SC-48.md: title and run details (#2), attention level scale (#3),
// counts (#4), submitted text with numbered highlights (#5, #6), finding cards (#7–#10), actions (#11–#13) and the
// disclaimer (#14). The text and the passages come only from this browser's copy of the check (D3).
// Look: Light v4 tokens and app/components/ui/. States: findings; No findings (with the keyword-mode limit line);
// Check unavailable (could_not_check); session expired (text not kept in this browser); save requires access.
import { useEffect, useState } from 'react';
import { useLocale, useT } from '../../../../lib/i18n/client.js';
import { countWords } from '../../../../lib/content-check/words.js';
import { highlightSegments, resultMessage, methodLineKey, keywordLimitKey, resultFromStored, sessionKey } from '../../../../lib/content-check/view.js';
import { LEVELS } from '../../../../lib/content-check/attention.js';
import FindingCard from '../../finding-card.js';
import Panel from '../../../components/ui/panel.js';
import Button from '../../../components/ui/button.js';
import Notice from '../../../components/ui/notice.js';
import Select from '../../../components/ui/select.js';
import EmptyState from '../../../components/ui/empty-state.js';
import { cx } from '../../../components/ui/cx.js';
import styles from '../../precheck.module.css';

const vnDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');

export default function ResultView({ stored, signedIn, projects }) {
  const t = useT();
  const locale = useLocale();
  const [copy, setCopy] = useState(null);
  const [project, setProject] = useState(projects[0]?.project_id ?? '');
  const [message, setMessage] = useState(null);
  useEffect(() => { try { setCopy(JSON.parse(sessionStorage.getItem(sessionKey(stored.brief_id)) || 'null')); } catch { setCopy(null); } }, [stored.brief_id]);
  const result = resultFromStored(stored, copy);
  const answer = copy && copy.brief_id === stored.brief_id ? copy : { ...stored, state: stored.findings.length ? 'findings' : stored.attention_level ? 'none' : 'could_not_check' };
  const line = resultMessage(answer);
  const method = methodLineKey(answer);
  const limit = keywordLimitKey(answer);

  async function save() {
    const findings = (copy?.findings || []).map(f => ({ rule_code: f.rule_code, quoted_text: f.quoted_text }));
    const res = await fetch(`/api/projects/${project}/content-checks`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: copy.text, lang: copy.lang, rule_version: stored.rule_version, findings }) }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    const name = projects.find(p => p.project_id === project)?.project_name ?? '';
    if (res?.status === 201) setMessage({ ok: true, text: t('precheck.save.done', { project: name }), href: `/projects/${project}/content` });
    else setMessage({ ok: false, text: t(out.error === 'RULE_SET_CHANGED' ? 'precheck.save.rule_set_changed' : 'precheck.save.failed') });
  }

  return (
    <main className={styles.page}>
      <div className={styles.frame}>
        <header className={styles.head}>
          <h1 className={styles.title}>{t('precheck.result.title')}</h1>
          <p className={styles.details}>{t('precheck.result.details', { date: vnDate(stored.created_at), version: stored.rule_version, words: result.text ? countWords(result.text) : '—', lang: t(`precheck.lang.${stored.lang}`) })}</p>
        </header>
        {method || limit ? (
          <Notice tone="warning" role="note">
            {method ? <p>{t(method)}</p> : null}
            {limit ? <p>{t(limit)}</p> : null}
          </Notice>
        ) : null}

        <Panel padding="large" aria-labelledby="level">
          <h2 id="level" className={styles.panelTitle}>{t('precheck.level.label')}</h2>
          <ol className={styles.scale}>
            {LEVELS.map(l => (
              <li key={l} aria-current={stored.attention_level === l ? 'true' : undefined}
                className={cx(styles.level, stored.attention_level === l && styles.levelOn)}>{t(`precheck.level.${l}`)}</li>
            ))}
          </ol>
          <div className={styles.stack}>
            <p className={styles.text}>{t('precheck.counts', stored.counts)}</p>
            {line ? (answer.state === 'could_not_check'
              ? <Notice tone="danger">{t(line.key, line.vars)}</Notice>
              : <Notice tone="success">{t(line.key, line.vars)}</Notice>) : null}
          </div>
        </Panel>

        <div className={styles.resultLayout}>
          <Panel padding="large" aria-labelledby="text">
            <h2 id="text" className={styles.panelTitle}>{t('precheck.submitted_text')}</h2>
            {result.text ? (
              <p className={styles.passage}>
                {highlightSegments(result.text, result.findings).map((s, i) => (s.finding ? (
                  <a key={i} href={`#finding-${s.finding.n}`} className={styles.markLink}>
                    <mark aria-label={`${t(s.finding.labelKey)} ${s.finding.n}`} className={cx(styles.mark, s.finding.severity === 'action' && styles.markAction)}>{s.text}<sup>{s.finding.n}</sup></mark>
                  </a>
                ) : <span key={i}>{s.text}</span>))}
              </p>
            ) : <Notice tone="info">{t('precheck.text_not_kept')}</Notice>}
          </Panel>
          {result.findings.length ? (
            <ul className={styles.findings}>
              {result.findings.map(f => <FindingCard key={f.n} finding={{ ...f, is_sample: f.is_sample }} />)}
            </ul>
          ) : (
            <EmptyState icon="check" title={line ? t(line.key, line.vars) : t('precheck.counts', stored.counts)} />
          )}
        </div>

        <Panel padding="large">
          <div className={styles.stack}>
            <div className={styles.bar}>
              <Button variant="outline" href="/pre-check">{t('precheck.edit')}</Button>
              {!signedIn ? <Button variant="outline" href={`/login?next=${encodeURIComponent(`/pre-check/r/${stored.brief_id}`)}`}>{t('precheck.save.login')}</Button> : null}
              <Button variant="secondary" href="/consult">{t('precheck.ask_vfda')}</Button>
            </div>
            {signedIn && !result.text ? <p className={styles.note}>{t('precheck.save.no_text')}</p> : null}
            {signedIn && result.text && result.findings.length ? (projects.length ? (
              <div className={styles.save}>
                <Select label={t('precheck.save.choose')} value={project} onChange={e => setProject(e.target.value)}
                  options={projects.map(p => ({ value: p.project_id, label: p.project_name }))} />
                <Button onClick={save}>{t('precheck.save')}</Button>
              </div>
            ) : <p className={styles.note}>{t('precheck.save.none')}</p>) : null}
            {message ? (
              <Notice tone={message.ok ? 'success' : 'danger'}>
                {message.text}{message.href ? <> · <a href={message.href} className={styles.link}>{t('content.title')}</a></> : null}
              </Notice>
            ) : null}
          </div>
        </Panel>
        <p className={styles.note}>{t('precheck.disclaimer')}</p>
      </div>
    </main>
  );
}
