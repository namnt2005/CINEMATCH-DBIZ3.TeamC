'use client';
// SC-02, in the order of docs/screens/screen-spec-SC-02.md: progress (#2) → question 1 (#3) → questions 2
// and 3 (#4–#5) → question 4 (#6) → See the result, locked until the required answers are there →
// result with the reason (#8–#9) and the Needed / Not needed table from segment_requirement (#10) →
// Create a project with this segment (#11, sign-in needed) and Choose another segment (#12).
// Look: Light v4 (docs/design/figma/SC-02-390.png), tokens and app/components/ui/. The routing logic is unchanged.
import { useEffect, useState } from 'react';
import { useLocale, useSignedIn, useT } from '../../lib/i18n/client.js';
import { decide, splitRequirements, needsLegalCaveat } from '../../lib/router/decide.js';
import { RELEASES, PRODUCERS, NEEDS } from '../../lib/router/answers.js';
import {
  EMPTY_ANSWERS, progress, visibleQuestions, setAnswer, isComplete, reasonText, confirmAction,
  saveAnswers, loadAnswers, chooseCard, saveResult, shownSegment, chosenByYou, cardsFor
} from './router-view.js';
import Panel from '../components/ui/panel.js';
import Button from '../components/ui/button.js';
import Notice from '../components/ui/notice.js';
import Icon from '../components/ui/icons.js';
import ChoiceChip from '../components/ui/choice-chip.js';
import { cx } from '../components/ui/cx.js';
import styles from './router.module.css';

const QUESTIONS = {
  1: { field: 'q1_shoot_in_vn', options: [[true, 'router.q1.yes'], [false, 'router.q1.no']], label: 'router.q1' },
  2: { field: 'q2_release', options: RELEASES.map(v => [v, `router.q2.${v}`]), label: 'router.q2' },
  3: { field: 'q3_producer', options: PRODUCERS.map(v => [v, `router.q3.${v}`]), label: 'router.q3' }
};

async function send(method, path, body) {
  try {
    const res = await fetch(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

function ChoiceQuestion({ n, answers, onAnswer, editing, onEdit }) {
  const t = useT();
  const q = QUESTIONS[n];
  const value = answers[q.field];
  const answered = value !== null && value !== undefined;
  const label = q.options.find(([v]) => v === value)?.[1];
  return (
    <fieldset className={styles.question}>
      <legend className={styles.legend}>
        <span className={styles.qMeta}>
          <span>{t('router.question_n', { n })}</span>
          {answered && !editing ? <Button variant="text" size="small" onClick={onEdit}>{t('router.edit')}</Button> : null}
        </span>
        <span className={styles.qText}>{t(q.label)}</span>
      </legend>
      {answered && !editing ? (
        <p className={styles.options}><span className={styles.chosen}><Icon name="check" size="small" />{t(label)}</span></p>
      ) : (
        <div className={styles.options}>
          {q.options.map(([v, key]) => (
            <ChoiceChip key={String(v)} name={q.field} checked={value === v} onChange={() => onAnswer(q.field, v)} label={t(key)} />
          ))}
        </div>
      )}
    </fieldset>
  );
}

function NeedsQuestion({ answers, onAnswer }) {
  const t = useT();
  const list = answers.q4_needs || [];
  const toggle = (need) => onAnswer('q4_needs', list.includes(need) ? list.filter(x => x !== need) : [...list, need]);
  return (
    <fieldset className={styles.question}>
      <legend className={styles.legend}>
        <span className={styles.qMeta}><span>{t('router.question_n', { n: 4 })} {t('router.optional')}</span></span>
        <span className={styles.qText}>{t('router.q4')}</span>
      </legend>
      <div className={styles.options}>
        {NEEDS.map(need => (
          <ChoiceChip key={need} type="checkbox" checked={list.includes(need)} onChange={() => toggle(need)} label={t(`router.q4.${need}`)} />
        ))}
      </div>
    </fieldset>
  );
}

function SegmentCard({ letter, onPick }) {
  const t = useT();
  return (
    <button type="button" onClick={() => onPick(letter)} className={styles.segmentCard}>
      <strong>{t('router.segment_label', { letter })}</strong>
      <span className={styles.segmentCardText}>{t(`router.segment.${letter}`)}</span>
    </button>
  );
}

function Result({ result, view, requirements, onPick }) {
  const t = useT();
  const locale = useLocale();
  const signedIn = useSignedIn();
  const [showOthers, setShowOthers] = useState(false);
  const segment = shownSegment(view);
  const action = confirmAction({ signedIn, segment });
  const list = splitRequirements(segment, requirements, locale);

  if (!segment) {
    // SC-02 Error state: no rule matches — choose directly or ask VFDA, with the three cards
    return (
      <div className={styles.resultBody}>
        <h2 className={styles.segmentTitle}>{t('router.no_match.title')}</h2>
        <p className={styles.text}>{t('router.no_match.text')}</p>
        <div className={styles.cards}>
          {cardsFor(view).map(letter => <SegmentCard key={letter} letter={letter} onPick={onPick} />)}
        </div>
        <p className={styles.muted}>{t('router.ask_vfda')} · {t('landing.soon')}</p>
      </div>
    );
  }

  const rows = [...list.needed.map(r => ({ ...r, needed: true })), ...list.not_needed.map(r => ({ ...r, needed: false }))];
  return (
    <div className={styles.resultBody}>
      <div>
        <p className={styles.eyebrow}>{t('router.result')}</p>
        <h2 className={styles.segmentTitle}><span className={styles.letter}>{segment}</span>{t(`router.segment.${segment}`)}</h2>
      </div>
      {chosenByYou(view) ? (
        <p className={styles.text}>
          <strong>{t('router.chosen')}</strong>
          {view.computed ? <span> · {t('router.suggested', { name: t('router.segment_label', { letter: view.computed }) })}</span> : null}
        </p>
      ) : (
        <p className={styles.text}>{reasonText(t, result.decided_by)} {t('router.reason_q4')}</p>
      )}
      {view.saved === 'failed' ? <Notice tone="danger">{t('router.save_failed')}</Notice> : null}

      <h3 className={styles.subTitle}>{t('router.means')}</h3>
      <ul className={styles.requirements} aria-label={`${t('router.needed')} / ${t('router.not_needed')}`}>
        {rows.map(r => (
          <li key={r.code} className={styles.requirement}>
            <strong>{r.needed ? t('router.needed') : t('router.not_needed')} · {r.label}</strong>
          </li>
        ))}
      </ul>
      {/* Segment C: "not legal advice" caveat (needsLegalCaveat), kept */}
      {needsLegalCaveat(segment) ? <Notice tone="warning" role="note">{t('router.caveat')}</Notice> : null}

      <Button href={action.href} fullWidth>
        {t('router.create')}{signedIn ? null : <> · {t('router.create_login')}</>}
      </Button>

      <div className={styles.others}>
        <Button variant="outline" fullWidth aria-expanded={showOthers} onClick={() => setShowOthers(v => !v)}>{t('router.other')}</Button>
        {showOthers ? (
          <div className={styles.cards}>
            {cardsFor(view).map(letter => <SegmentCard key={letter} letter={letter} onPick={onPick} />)}
          </div>
        ) : null}
        <p className={styles.muted}>{t('router.ask_vfda')} · {t('landing.soon')}</p>
      </div>
    </div>
  );
}

export default function RouterForm({ rules, requirements }) {
  const t = useT();
  const [answers, setAnswers] = useState(EMPTY_ANSWERS);
  const [editing, setEditing] = useState(null);
  const [result, setResult] = useState(null);   // { id, decided_by }
  const [view, setView] = useState(null);       // { computed, override, saved }
  const [stale, setStale] = useState(false);

  // Answers in progress are kept in this tab only; nothing reaches the server before See the result (spec §3)
  useEffect(() => { setAnswers(loadAnswers(window.sessionStorage)); }, []);

  function onAnswer(field, value) {
    const next = setAnswer(answers, field, value);
    setAnswers(next);
    saveAnswers(window.sessionStorage, next);
    setEditing(null);
    if (result) setStale(true);
  }

  async function seeResult() {
    if (!isComplete(answers)) return;
    const body = { ...answers, q4_needs: answers.q4_needs || [] };
    const local = decide(body, rules); // instant, from the same table the server uses (BR-001)
    setResult({ id: null, decided_by: local.decided_by });
    setView({ computed: local.segment, override: null, saved: 'pending' });
    setStale(false);
    const stored = await send('POST', '/api/router/decisions', body);
    setResult({ id: stored?.segment_decision_id ?? null, decided_by: stored?.decided_by ?? local.decided_by });
    setView(v => saveResult({ ...v, computed: stored ? stored.segment : v.computed }, Boolean(stored)));
  }

  async function onPick(letter) {
    const next = chooseCard(view, letter);
    setView(next);
    // BR-003: every choice is recorded on the stored row
    const saved = result?.id ? await send('PATCH', `/api/router/decisions/${result.id}`, { segment_override: letter }) : null;
    setView(v => saveResult(v, Boolean(saved)));
  }

  const shown = visibleQuestions(answers);
  const complete = isComplete(answers);
  const done = progress(answers);

  return (
    <main className={styles.frame}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <h1 className={styles.title}>{t('router.title')}</h1>
          <p className={styles.lead}>{t('router.lead')}</p>
        </div>
        <div className={styles.progress} aria-live="polite">
          <p className={styles.progressLabel}>{t('router.progress', { n: done })}</p>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={done} aria-label={t('router.progress', { n: done })} className={styles.track}>
            <div className={styles.bar} style={{ width: `${(done / 4) * 100}%` }} />
          </div>
        </div>
      </div>

      <div className={styles.layout}>
        <section className={styles.questions}>
          {shown.filter(n => n !== 4).map(n => (
            <ChoiceQuestion key={n} n={n} answers={answers} onAnswer={onAnswer} editing={editing === n} onEdit={() => setEditing(n)} />
          ))}
          {shown.includes(4) ? <NeedsQuestion answers={answers} onAnswer={onAnswer} /> : null}
          <div className={styles.submit}>
            <Button fullWidth disabled={!complete} onClick={seeResult} aria-describedby={complete ? undefined : 'see-hint'}>
              {t('router.see_result')}
            </Button>
            {complete ? null : <p id="see-hint" className={styles.hint}>{t('router.see_result_hint')}</p>}
          </div>
        </section>

        <Panel padding="large" aria-live="polite" className={cx(styles.result, result && !stale && styles.resultActive)}>
          {!result ? <p className={styles.muted}>{t('router.empty')}</p>
            : stale ? <p className={styles.muted}>{t('router.stale')}</p>
              : <Result result={result} view={view} requirements={requirements} onPick={onPick} />}
        </Panel>
      </div>
    </main>
  );
}
