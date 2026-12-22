'use client';
// SC-03 in the order of docs/screens/screen-spec-SC-03.md: title (#2), summary box with its counter (#3, #4), language
// (#5), hints (#6), three optional questions (#7), the button (#8), privacy line and consent box (#9, D12), the rule set
// (#10) and the disclaimer (#11). The summary is sent once and never stored; the result is kept in this browser only (D3).
// Look: Light v4 (docs/design/figma/SC-03-1440.png), tokens and app/components/ui/. States: Empty, Ready, Checking,
// Over limit (counter past 200, error under the box), Error (danger notice). The submit button stays a native
// submit button element with the look of ui/button, as tests/unit/precheck-min-words.test.js reads it.
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '../../lib/i18n/client.js';
import { countWords, MAX_WORDS, FLAG_KEYS, FLAG_VALUES } from '../../lib/content-check/words.js';
import { canCheck, consentVisible, sessionKey, minWordsHint } from '../../lib/content-check/view.js';
import Panel from '../components/ui/panel.js';
import TextArea from '../components/ui/text-area.js';
import ChoiceChip from '../components/ui/choice-chip.js';
import Checkbox from '../components/ui/checkbox.js';
import Button from '../components/ui/button.js';
import Notice from '../components/ui/notice.js';
import Chip from '../components/ui/chip.js';
import { cx } from '../components/ui/cx.js';
import buttonStyles from '../components/ui/button.module.css';
import styles from './precheck.module.css';

const HINTS = ['people', 'military', 'heritage', 'history'];
const looksVietnamese = (text) => /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(text);
const DRAFT = 'cinematch.precheck.draft';

export default function PrecheckForm({ basis }) {
  const t = useT();
  const router = useRouter();
  const [text, setText] = useState('');
  const [lang, setLang] = useState('en');
  const [langTouched, setLangTouched] = useState(false);
  const [flags, setFlags] = useState({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const abort = useRef(null);
  const words = countWords(text);
  const hint = minWordsHint(text);

  // SC-48 *Edit summary and re-check* brings the previous text back (kept in this browser only)
  useEffect(() => {
    try { const draft = sessionStorage.getItem(DRAFT); if (draft) { const d = JSON.parse(draft); setText(d.text || ''); if (d.lang) setLang(d.lang); } } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => { if (!langTouched && text) setLang(looksVietnamese(text) ? 'vi' : 'en'); }, [text, langTouched]);

  async function submit(e) {
    e.preventDefault();
    if (!canCheck(text) || busy) return;
    setBusy(true);
    setError(null);
    abort.current = new AbortController();
    const body = { text, lang, flags: Object.keys(flags).length ? flags : undefined, consent_advanced: consentVisible(basis) && consent ? true : undefined };
    const res = await fetch('/api/precheck', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: abort.current.signal }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (res?.ok) {
      try {
        sessionStorage.setItem(sessionKey(out.brief_id), JSON.stringify({ ...out, text, lang }));
        sessionStorage.setItem(DRAFT, JSON.stringify({ text, lang }));
      } catch { /* the result page then shows what the server keeps */ }
      router.push(`/pre-check/r/${out.brief_id}`);
      return;
    }
    if (res?.status === 429) setError(t(out.signed_in ? 'precheck.error.rate_member' : 'precheck.error.rate_guest'));
    else if (res?.status === 422 && out.fields) setError(t(Object.values(out.fields)[0]));
    else if (res) setError(t('precheck.error.failed'));
  }

  const over = words > MAX_WORDS;
  const off = !canCheck(text) || busy;
  return (
    <main className={styles.page}>
      <div className={styles.frame}>
        <header className={styles.head}>
          <h1 className={styles.title}>{t('precheck.title')}</h1>
          <p className={styles.lead}>{t('precheck.lead')}</p>
        </header>
        <div className={styles.layout}>
          <Panel padding="large" elevated>
            <form onSubmit={submit} className={styles.form}>
              <TextArea id="summary" rows={10} value={text} disabled={busy} placeholder={t('precheck.summary.placeholder')}
                onChange={e => setText(e.target.value)} label={t('precheck.summary.label')}
                counter={t('precheck.counter', { n: words })} error={over ? t('precheck.error.words') : null} />
              <fieldset className={styles.group}>
                <legend className={styles.legend}>{t('precheck.lang.label')}</legend>
                <div className={styles.options}>
                  {['en', 'vi'].map(l => (
                    <ChoiceChip key={l} name="lang" value={l} checked={lang === l} label={t(`precheck.lang.${l}`)}
                      onChange={() => { setLang(l); setLangTouched(true); }} />
                  ))}
                </div>
              </fieldset>
              <fieldset className={styles.group}>
                <legend className={styles.legend}>{t('precheck.questions.title')}</legend>
                {FLAG_KEYS.map(k => (
                  <div key={k} role="radiogroup" aria-label={t(`precheck.question.${k}`)}>
                    <p className={styles.question}>{t(`precheck.question.${k}`)}</p>
                    <div className={styles.options}>
                      {FLAG_VALUES.map(v => (
                        <ChoiceChip key={v} name={k} value={v} checked={flags[k] === v} label={t(`precheck.answer.${v}`)}
                          onChange={() => setFlags(f => ({ ...f, [k]: v }))} />
                      ))}
                    </div>
                  </div>
                ))}
              </fieldset>
              {consentVisible(basis) ? (
                <Checkbox checked={consent} onChange={e => setConsent(e.target.checked)} label={t('precheck.consent')} />
              ) : null}
              <div className={styles.actions}>
                <button type="submit" aria-describedby={hint ? 'precheck-min-words' : undefined} disabled={off} aria-busy={busy || undefined} className={cx(buttonStyles.button, buttonStyles.primary)}>{busy ? t('precheck.checking') : t('precheck.submit')}</button>
                {busy ? <Button variant="outline" onClick={() => { abort.current?.abort(); setBusy(false); }}>{t('precheck.cancel')}</Button> : null}
              </div>
              {hint ? <p id="precheck-min-words" className={styles.hint}>{t(hint.key, hint.vars)}</p> : null}
              {error ? <Notice tone="danger">{error}</Notice> : null}
              <p className={styles.note}>{t('precheck.privacy')}</p>
              <p className={styles.note}>{t('precheck.disclaimer')}</p>
            </form>
          </Panel>
          <aside className={styles.aside}>
            <Panel padding="large" aria-labelledby="hints">
              <h2 id="hints" className={styles.panelTitle}>{t('precheck.hints.title')}</h2>
              <ul className={styles.chips}>
                {HINTS.map(h => <li key={h}><Chip label={t(`precheck.hint.${h}`)} /></li>)}
              </ul>
            </Panel>
            <Panel padding="large" aria-labelledby="basis">
              <h2 id="basis" className={styles.panelTitle}>{t('precheck.basis.title')}</h2>
              <p className={styles.text}>{t('precheck.basis', { version: basis.rule_version ?? '—', count: basis.approved_count })}</p>
              <p className={styles.text}><a href="/requirements" className={styles.link}>{t('precheck.library')}</a></p>
            </Panel>
          </aside>
        </div>
      </div>
    </main>
  );
}
