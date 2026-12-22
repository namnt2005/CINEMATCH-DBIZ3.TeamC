// SC-01 Landing content (docs/screens/screen-spec-SC-01.md): dictionary keys only, no text here (SYS FR-006).
// Clarifications Q3: nothing on this page names VFDA or shows its logo until VFDA approves it in writing.
// D2 / SR-012, X-01 (22/12/2026): the four modules are built, so every item and Quick content check links to it.
// SR-013: the Article 13 strip waits for wording approved by the VFDA Legal Board.

const live = (key, hint, href) => ({ key, hint, href, status: 'live' });

export const LANDING = Object.freeze({
  eyebrow: 'landing.eyebrow',
  headline: 'landing.headline',
  lead: 'landing.lead',
  start: { key: 'landing.start', href: '/start' },
  quickCheck: { key: 'landing.quick_check', href: '/pre-check', status: 'live' },
  uncertaintiesTitle: 'landing.uncertain.title',
  uncertainties: [
    live('landing.uncertain.content', 'landing.uncertain.content_hint', '/pre-check'),
    live('landing.uncertain.where', 'landing.uncertain.where_hint', '/locations/match'),
    live('landing.uncertain.partner', 'landing.uncertain.partner_hint', '/partners'),
    live('landing.uncertain.deadline', 'landing.uncertain.deadline_hint', '/projects')
  ],
  journeyTitle: 'landing.journey.title',
  journeyStep: 'landing.journey.step',
  journey: [1, 2, 3, 4, 5].map(n => ({ title: `landing.journey.${n}.title`, text: `landing.journey.${n}.text` }))
});

/** Every dictionary key the landing content uses. */
export function landingKeys(content) {
  const keys = [];
  const walk = (v) => {
    if (typeof v === 'string' && /^[a-z_]+(\.[a-z0-9_]+)+$/.test(v)) keys.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(content);
  return [...new Set(keys)];
}

/** The footer line: on the landing page it does not say "operated for VFDA" (Clarifications Q3). */
export const footerTextKey = (pathname) => (pathname === '/' ? 'frame.footer_landing' : 'frame.footer');
