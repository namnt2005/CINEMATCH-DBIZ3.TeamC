'use client';
// The UI kit gallery of /dev/ui: every component of app/components/ui/ in its variants and states.
// All wording comes from the devui.* and ui.* keys of lib/i18n; the sample data are static.
import { useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import styles from './gallery.module.css';
import SiteHeader from '../../components/site-header.js';
import Button from '../../components/ui/button.js';
import SearchField from '../../components/ui/search-field.js';
import FilterDropdown from '../../components/ui/filter-dropdown.js';
import StatusBadge from '../../components/ui/status-badge.js';
import Badge from '../../components/ui/badge.js';
import Chip from '../../components/ui/chip.js';
import LocationCard from '../../components/ui/location-card.js';
import MetadataCard from '../../components/ui/metadata-card.js';
import ImageGallery from '../../components/ui/image-gallery.js';
import ContactGate from '../../components/ui/contact-gate.js';
import UncertaintyItem from '../../components/ui/uncertainty-item.js';
import JourneyStep from '../../components/ui/journey-step.js';
import Icon, { ICON_NAMES } from '../../components/ui/icons.js';
import Logo from '../../components/ui/logo.js';
import TextField from '../../components/ui/text-field.js';
import TextArea from '../../components/ui/text-area.js';
import Select from '../../components/ui/select.js';
import Checkbox from '../../components/ui/checkbox.js';
import RadioGroup from '../../components/ui/radio-group.js';
import FormRow from '../../components/ui/form-row.js';
import FileInput from '../../components/ui/file-input.js';
import Panel from '../../components/ui/panel.js';
import Notice from '../../components/ui/notice.js';
import EmptyState from '../../components/ui/empty-state.js';
import LoadingState from '../../components/ui/loading-state.js';
import ErrorState from '../../components/ui/error-state.js';
import DataTable from '../../components/ui/data-table.js';
import Tabs, { TabPanel } from '../../components/ui/tabs.js';
import Dialog from '../../components/ui/dialog.js';
import ReadinessGauge from '../../components/ui/readiness-gauge.js';
import ProjectNav from '../../components/ui/project-nav.js';
import AdminNav from '../../components/ui/admin-nav.js';
import WorkspaceShell from '../../components/ui/workspace-shell.js';
import Stepper from '../../components/ui/stepper.js';
import Timeline from '../../components/ui/timeline.js';
import Breadcrumb from '../../components/ui/breadcrumb.js';
import PageHeader from '../../components/ui/page-header.js';
import LanguageSwitch from '../../components/ui/language-switch.js';
import Footer from '../../components/ui/footer.js';

const COLOURS = ['ivory', 'paper', 'navy', 'body', 'muted', 'border', 'teal', 'gold', 'sage', 'sand', 'success', 'warning', 'danger'];
const TYPE = ['page-title', 'section-title', 'card-title', 'body', 'control', 'small', 'caption', 'micro'];
const PHOTO = '/brand/brand-landscape-illustration.png';
const ROLES = [
  { key: 'guest', state: { signedIn: false, name: null, role: 'guest', unread: 0 } },
  { key: 'member', state: { signedIn: true, name: null, role: 'member', unread: 3 } },
  { key: 'partner', state: { signedIn: true, name: null, role: 'partner', unread: 0 } },
  { key: 'staff', state: { signedIn: true, name: null, role: 'vfda_staff', unread: 12 } },
  { key: 'legal', state: { signedIn: true, name: null, role: 'vfda_legal', unread: 0 } },
  { key: 'admin', state: { signedIn: true, name: null, role: 'admin', unread: 1 } }
];

function Section({ id, title, children }) {
  return (
    <section aria-labelledby={id} className={styles.section}>
      <h2 id={id} className={styles.sectionTitle}>{title}</h2>
      {children}
    </section>
  );
}

function Variant({ label, children, wide = false }) {
  return (
    <div className={wide ? styles.variantWide : styles.variant}>
      <p className={styles.variantLabel}>{label}</p>
      <div className={styles.variantBody}>{children}</div>
    </div>
  );
}

export default function Gallery() {
  const t = useT();
  const [search, setSearch] = useState('');
  const [chips, setChips] = useState(['night']);
  const [tab, setTab] = useState('all');
  const [dialog, setDialog] = useState(null);
  const [locale, setLocaleChoice] = useState('vi');
  const [radio, setRadio] = useState('b');

  const options = [
    { value: 'all', label: t('devui.sample.filter_all') },
    { value: 'north', label: t('devui.sample.filter_north') },
    { value: 'south', label: t('devui.sample.filter_south') }
  ];
  const toggleChip = (id) => setChips((list) => (list.includes(id) ? list.filter((c) => c !== id) : [...list, id]));
  const navItems = [
    { href: '/dev/ui#overview', label: t('devui.sample.nav_overview') },
    { href: '/dev/ui#content', label: t('devui.sample.nav_content') },
    { href: '/dev/ui#dossier', label: t('devui.sample.nav_dossier') },
    { href: '/dev/ui#timeline', label: t('devui.sample.nav_timeline') }
  ];
  const timelineStates = { done: t('devui.state.done'), current: t('devui.state.current'), upcoming: t('devui.state.upcoming'), late: t('devui.state.late') };
  const stepStates = { done: t('devui.state.done'), current: t('devui.state.current'), todo: t('devui.state.todo') };

  return (
    <main className={styles.page}>
      <PageHeader eyebrow={t('devui.eyebrow')} title={t('devui.title')} lead={<p>{t('devui.lead')}</p>} />

      <Section id="tokens" title={t('devui.section.tokens')}>
        <ul className={styles.swatches}>
          {COLOURS.map((c) => (
            <li key={c} className={styles.swatchItem}>
              <span className={`${styles.swatch} ${styles[`swatch-${c}`]}`} aria-hidden="true" />
              <code className={styles.code}>{`--color-${c}`}</code>
            </li>
          ))}
        </ul>
        <div className={styles.typeScale}>
          {TYPE.map((name) => (
            <p key={name} className={`${styles.typeSample} ${styles[`fs-${name}`]}`}>
              <code className={styles.code}>{`--fs-${name}`}</code> {t('devui.sample.type')}
            </p>
          ))}
        </div>
      </Section>

      <Section id="button" title={t('devui.section.button')}>
        <div className={styles.grid}>
          {['primary', 'secondary', 'outline', 'text'].map((v) => (
            <Variant key={v} label={t(`devui.variant.${v}`)}>
              <Button variant={v}>{t('devui.sample.action')}</Button>
              <Button variant={v} size="small">{t('devui.sample.short')}</Button>
              <Button variant={v} disabled>{t('devui.variant.disabled')}</Button>
            </Variant>
          ))}
          <Variant label={t('devui.variant.compact')}>
            <Button variant="text" size="compact">{t('devui.sample.open')}</Button>
            <Button variant="outline" size="compact">{t('devui.sample.short')}</Button>
          </Variant>
          <Variant label={t('devui.variant.with_icon')}>
            <Button icon="arrow">{t('devui.sample.next')}</Button>
            <Button variant="outline" icon="search" iconPosition="start">{t('devui.sample.search')}</Button>
          </Variant>
          <Variant label={t('devui.variant.link')}>
            <Button href="/dev/ui#button" variant="secondary">{t('devui.sample.open')}</Button>
            <Button href="/dev/ui#button" disabled>{t('devui.variant.disabled')}</Button>
            <Button busy>{t('ui.loading')}</Button>
          </Variant>
        </div>
      </Section>

      <Section id="search" title={t('devui.section.search')}>
        <div className={styles.stack}>
          <SearchField label={t('devui.sample.search')} placeholder={t('devui.sample.search_placeholder')} value={search} onChange={(e) => setSearch(e.target.value)} />
          <SearchField label={t('devui.sample.search')} defaultValue={t('devui.sample.search_value')} />
          <SearchField label={t('devui.sample.search')} placeholder={t('devui.sample.search_placeholder')} disabled />
          <SearchField label={t('devui.sample.search')} defaultValue={t('devui.sample.search_value')} error={t('devui.sample.error')} />
        </div>
      </Section>

      <Section id="filter" title={t('devui.section.filter')}>
        <div className={styles.grid}>
          <FilterDropdown label={t('devui.sample.region')} options={options} defaultValue="all" />
          <FilterDropdown label={t('devui.sample.region')} options={options} defaultValue="north" disabled />
          <FilterDropdown label={t('devui.sample.region')} options={options} defaultValue="south" error={t('devui.sample.error')} />
        </div>
      </Section>

      <Section id="badges" title={t('devui.section.badges')}>
        <div className={styles.row}>
          <StatusBadge status="open" label={t('devui.status.open')} />
          <StatusBadge status="survey_in_progress" label={t('devui.status.survey')} />
          <StatusBadge status="paused" label={t('devui.status.paused')} />
        </div>
        <div className={styles.row}>
          {['neutral', 'success', 'warning', 'danger', 'info'].map((tone) => <Badge key={tone} tone={tone} label={t(`devui.tone.${tone}`)} />)}
        </div>
        <div className={styles.row}>
          {['night', 'river', 'market'].map((id) => (
            <Chip key={id} label={t(`devui.sample.chip_${id}`)} selected={chips.includes(id)} onClick={() => toggleChip(id)} />
          ))}
          <Chip label={t('devui.sample.chip_river')} onRemove={() => {}} removeLabel={t('devui.sample.remove')} />
          <Chip label={t('devui.variant.disabled')} onClick={() => {}} disabled />
        </div>
      </Section>

      <Section id="cards" title={t('devui.section.location_card')}>
        <div className={styles.cards}>
          <LocationCard
            name={t('devui.sample.place_name')} province={t('devui.sample.province')} href="/dev/ui#cards"
            image={{ src: PHOTO, alt: t('devui.sample.photo_alt') }}
            reasonsLabel={t('devui.sample.reasons')} reasons={[t('devui.sample.reason_1'), t('devui.sample.reason_2')]}
            missingLabel={t('devui.sample.missing')} missing={[t('devui.sample.missing_1')]}
            score="86" scoreLabel={t('devui.sample.score')}
            status={<StatusBadge status="open" label={t('devui.status.open')} />}
          />
          <LocationCard
            density="selected" name={t('devui.sample.place_name_2')} province={t('devui.sample.province_2')} href="/dev/ui#cards"
            reasonsLabel={t('devui.sample.reasons')} reasons={[t('devui.sample.reason_1')]} score="72" scoreLabel={t('devui.sample.score')}
            status={<StatusBadge status="survey_in_progress" label={t('devui.status.survey')} />}
          />
          <LocationCard
            density="compact" name={t('devui.sample.place_name_3')} province={t('devui.sample.province')} href="/dev/ui#cards"
            reasons={[t('devui.sample.reason_2')]} score="64" scoreLabel={t('devui.sample.score')}
            status={<StatusBadge status="paused" label={t('devui.status.paused')} />}
          />
        </div>
      </Section>

      <Section id="metadata" title={t('devui.section.metadata')}>
        <div className={styles.cards}>
          <MetadataCard
            title={t('devui.sample.metadata_title')} missingText={t('devui.sample.metadata_missing')}
            verification={<Badge tone="success" label={t('devui.sample.verified')} />}
            rows={[
              { label: t('devui.sample.field_access'), value: t('devui.sample.value_access') },
              { label: t('devui.sample.field_season'), value: t('devui.sample.value_season') },
              { label: t('devui.sample.field_permit'), value: '' }
            ]}
          />
          <MetadataCard
            title={t('devui.sample.metadata_title')} missingText={t('devui.sample.metadata_missing')}
            rows={[{ label: t('devui.sample.field_access'), value: '' }, { label: t('devui.sample.field_season'), value: null }]}
          />
        </div>
      </Section>

      <Section id="gallery" title={t('devui.section.gallery')}>
        <div className={styles.stack}>
          <ImageGallery label={t('devui.sample.gallery')} emptyTitle={t('devui.sample.gallery_empty')} emptyText={t('devui.sample.gallery_empty_text')} />
          <ImageGallery label={t('devui.sample.gallery')} emptyTitle={t('devui.sample.gallery_empty')} photos={[{ src: PHOTO, alt: t('devui.sample.photo_alt'), caption: t('devui.sample.caption') }]} />
          <ImageGallery
            label={t('devui.sample.gallery')} emptyTitle={t('devui.sample.gallery_empty')}
            photos={[1, 2, 3, 4, 5].map((n) => ({ src: `${PHOTO}?v=${n}`, alt: t('devui.sample.photo_alt') }))}
          />
        </div>
      </Section>

      <Section id="gate" title={t('devui.section.contact_gate')}>
        <div className={styles.cards}>
          <ContactGate access="guest" title={t('devui.gate.guest_title')} text={t('devui.gate.guest_text')} action={<Button href="/dev/ui#gate">{t('frame.nav.login')}</Button>} />
          <ContactGate access="member" title={t('devui.gate.member_title')} text={t('devui.gate.member_text')}>
            <p className={styles.plain}>{t('devui.gate.member_contact')}</p>
          </ContactGate>
          <ContactGate access="pending" title={t('devui.gate.pending_title')} text={t('devui.gate.pending_text')} />
          <ContactGate access="denied" title={t('devui.gate.denied_title')} text={t('devui.gate.denied_text')} />
        </div>
      </Section>

      <Section id="landing" title={t('devui.section.landing')}>
        <ul className={styles.stackList}>
          <UncertaintyItem as="li" number="01" question={t('devui.sample.question_1')} availability="soon" soonLabel={t('devui.sample.soon')} />
          <UncertaintyItem as="li" number="02" question={t('devui.sample.question_2')} availability="live" href="/dev/ui#landing" entryLabel={t('devui.sample.entry')} />
        </ul>
        <ol className={styles.steps}>
          {[1, 2, 3].map((n) => (
            <JourneyStep key={n} as="li" number={`0${n}`} title={t(`devui.sample.step_${n}`)} body={t(`devui.sample.step_${n}_text`)} />
          ))}
        </ol>
      </Section>

      <Section id="icons" title={t('devui.section.icons')}>
        <ul className={styles.icons}>
          {ICON_NAMES.map((name) => (
            <li key={name} className={styles.iconItem}><Icon name={name} /><code className={styles.code}>{name}</code></li>
          ))}
          <li className={styles.iconItem}><Icon name="chevron" direction="right" /><code className={styles.code}>{'chevron/right'}</code></li>
          <li className={styles.iconItem}><Icon name="arrow" direction="left" /><code className={styles.code}>{'arrow/left'}</code></li>
        </ul>
        <div className={styles.row}>
          <Logo layout="full" wordmark={t('frame.brand')} />
          <Logo layout="mark" label={t('frame.brand')} />
          <Logo layout="full" size="small" wordmark={t('frame.brand')} />
        </div>
        <div className={`${styles.row} ${styles.dark}`}>
          <Logo layout="full-inverse" wordmark={t('frame.brand')} />
          <Logo layout="mark-inverse" label={t('frame.brand')} />
        </div>
      </Section>

      <Section id="forms" title={t('devui.section.forms')}>
        <form className={styles.stack} onSubmit={(e) => e.preventDefault()} noValidate>
          <FormRow columns={2}>
            <TextField label={t('devui.sample.field_name')} name="sample_name" required requiredLabel={t('ui.required')} hint={t('devui.sample.hint')} />
            <TextField label={t('devui.sample.field_email')} name="sample_email" type="email" defaultValue="crew@example" error={t('devui.sample.email_error')} />
          </FormRow>
          <FormRow columns={3}>
            <TextField label={t('devui.sample.field_title')} name="sample_title" defaultValue={t('devui.sample.search_value')} counter="18/120" />
            <TextField label={t('devui.variant.disabled')} name="sample_disabled" disabled defaultValue={t('devui.sample.search_value')} />
            <Select label={t('devui.sample.region')} name="sample_region" options={options} placeholder={t('devui.sample.choose')} />
          </FormRow>
          <TextArea label={t('devui.sample.field_synopsis')} name="sample_synopsis" hint={t('devui.sample.hint')} counter="0/2000" />
          <TextArea label={t('devui.sample.field_synopsis')} name="sample_synopsis_error" error={t('devui.sample.error')} rows={3} />
          <Select label={t('devui.sample.region')} name="sample_region_error" options={options} placeholder={t('devui.sample.choose')} error={t('devui.sample.error')} />
          <Checkbox label={t('devui.sample.accept')} name="sample_accept" defaultChecked />
          <Checkbox label={t('devui.sample.accept')} name="sample_accept_error" error={t('devui.sample.accept_error')} />
          <Checkbox label={t('devui.variant.disabled')} name="sample_accept_disabled" disabled />
          <RadioGroup
            legend={t('devui.sample.segment')} name="sample_segment" value={radio} onChange={(e) => setRadio(e.target.value)}
            hint={t('devui.sample.hint')}
            options={[
              { value: 'a', label: t('devui.sample.segment_a') },
              { value: 'b', label: t('devui.sample.segment_b'), hint: t('devui.sample.segment_b_hint') },
              { value: 'c', label: t('devui.sample.segment_c'), disabled: true }
            ]}
          />
          <RadioGroup
            legend={t('devui.sample.segment')} name="sample_segment_error" direction="horizontal" error={t('devui.sample.error')}
            options={[{ value: 'a', label: t('devui.sample.segment_a') }, { value: 'b', label: t('devui.sample.segment_b') }]}
          />
          <FileInput
            label={t('devui.sample.file')} buttonLabel={t('devui.sample.file_button')} noFileLabel={t('devui.sample.file_none')}
            accept=".pdf,.docx" maxBytes={10 * 1024 * 1024} hint={t('devui.sample.file_hint')}
            tooLargeMessage={t('ui.file.too_large')} wrongTypeMessage={t('ui.file.wrong_type')}
          />
          <FileInput label={t('devui.sample.file')} buttonLabel={t('devui.sample.file_button')} noFileLabel={t('devui.sample.file_none')} error={t('ui.file.wrong_type')} />
          <FileInput label={t('devui.sample.file')} buttonLabel={t('devui.sample.file_button')} noFileLabel={t('devui.sample.file_none')} disabled />
        </form>
      </Section>

      <Section id="feedback" title={t('devui.section.feedback')}>
        <div className={styles.stack}>
          <div className={styles.grid}>
            <Panel><p className={styles.plain}>{t('devui.tone.neutral')}</p></Panel>
            <Panel tone="sage"><p className={styles.plain}>{t('devui.tone.sage')}</p></Panel>
            <Panel tone="sand" elevated padding="large"><p className={styles.plain}>{t('devui.tone.sand')}</p></Panel>
          </div>
          {['info', 'success', 'warning', 'danger'].map((tone) => (
            <Notice key={tone} tone={tone} title={t(`devui.tone.${tone}`)} role="none" action={tone === 'danger' ? <Button variant="outline" size="small">{t('ui.retry')}</Button> : null}>
              <p>{t('devui.sample.notice')}</p>
            </Notice>
          ))}
          <div className={styles.grid}>
            <EmptyState title={t('devui.sample.empty_title')} text={t('devui.sample.empty_text')} action={<Button variant="secondary" size="small">{t('devui.sample.action')}</Button>} />
            <ErrorState title={t('devui.sample.error_title')} text={t('devui.sample.error_text')} retryLabel={t('ui.retry')} onRetry={() => {}} />
            <Panel><LoadingState label={t('ui.loading')} /></Panel>
          </div>
        </div>
      </Section>

      <Section id="table" title={t('devui.section.table')}>
        <DataTable
          caption={t('devui.sample.table_caption')}
          columns={[
            { key: 'name', label: t('devui.sample.col_name') },
            { key: 'province', label: t('devui.sample.col_province') },
            { key: 'status', label: t('devui.sample.col_status'), render: (row) => <StatusBadge status={row.status} label={t(`devui.status.${row.statusKey}`)} /> },
            { key: 'score', label: t('devui.sample.col_score'), align: 'end' }
          ]}
          rows={[
            { id: 1, name: t('devui.sample.place_name'), province: t('devui.sample.province'), status: 'open', statusKey: 'open', score: 86 },
            { id: 2, name: t('devui.sample.place_name_2'), province: t('devui.sample.province_2'), status: 'survey_in_progress', statusKey: 'survey', score: 72 },
            { id: 3, name: t('devui.sample.place_name_3'), province: t('devui.sample.province'), status: 'paused', statusKey: 'paused', score: 64 }
          ]}
        />
        <DataTable caption={t('devui.sample.table_caption')} captionHidden columns={[{ key: 'name', label: t('devui.sample.col_name') }]} rows={[]}
          empty={<EmptyState title={t('devui.sample.empty_title')} text={t('devui.sample.empty_text')} />} />
      </Section>

      <Section id="tabs" title={t('devui.section.tabs')}>
        <Tabs
          label={t('devui.sample.tabs')} idPrefix="devui" value={tab} onChange={setTab}
          items={[{ id: 'all', label: t('devui.sample.tab_all'), count: 14 }, { id: 'unread', label: t('devui.sample.tab_unread'), count: 3 }, { id: 'archived', label: t('devui.sample.tab_archived') }]}
        />
        {['all', 'unread', 'archived'].map((id) => (
          <TabPanel key={id} id={id} value={tab} idPrefix="devui"><p className={styles.plain}>{t(`devui.sample.tab_${id}`)}</p></TabPanel>
        ))}
        <Tabs
          label={t('devui.sample.tabs')} value="b"
          items={[{ id: 'a', label: t('devui.sample.tab_all'), href: '/dev/ui#tabs' }, { id: 'b', label: t('devui.sample.tab_unread'), href: '/dev/ui#tabs', count: 3 }]}
        />
        <div className={styles.row}>
          <Button variant="outline" onClick={() => setDialog('default')}>{t('devui.sample.open_dialog')}</Button>
          <Button variant="outline" onClick={() => setDialog('danger')}>{t('devui.sample.open_danger')}</Button>
        </div>
        <Dialog
          open={dialog !== null} tone={dialog === 'danger' ? 'danger' : 'default'} onClose={() => setDialog(null)} onConfirm={() => setDialog(null)}
          title={t('devui.sample.dialog_title')} confirmLabel={t('devui.sample.dialog_confirm')} cancelLabel={t('ui.cancel')}
        >
          <p>{t('devui.sample.dialog_text')}</p>
        </Dialog>
      </Section>

      <Section id="progress" title={t('devui.section.progress')}>
        <div className={styles.grid}>
          <ReadinessGauge label={t('devui.sample.gauge_total')} value={null} notCalculatedText={t('devui.sample.not_calculated')} nextStep={t('devui.sample.next_step')} />
          <ReadinessGauge label={t('devui.sample.gauge_content')} value={30} notCalculatedText={t('devui.sample.not_calculated')} href="/dev/ui#progress" hrefLabel={t('devui.sample.open')} />
          <ReadinessGauge label={t('devui.sample.gauge_dossier')} value={60} notCalculatedText={t('devui.sample.not_calculated')} />
          <ReadinessGauge label={t('devui.sample.gauge_locations')} value={90} notCalculatedText={t('devui.sample.not_calculated')} />
        </div>
        <Stepper
          label={t('devui.sample.stepper')} stateLabels={stepStates}
          steps={[
            { label: t('devui.sample.step_1'), state: 'done' }, { label: t('devui.sample.step_2'), state: 'done' },
            { label: t('devui.sample.step_3'), state: 'current' }, { label: t('devui.sample.step_4'), state: 'todo' }, { label: t('devui.sample.step_5'), state: 'todo' }
          ]}
        />
        <Timeline
          label={t('devui.sample.timeline')} stateLabels={timelineStates}
          items={[
            { id: 'a', date: t('devui.sample.date_1'), dateTime: '2027-01-04', label: t('devui.sample.milestone_1'), state: 'done' },
            { id: 'b', date: t('devui.sample.date_2'), dateTime: '2027-02-01', label: t('devui.sample.milestone_2'), state: 'current', note: t('devui.sample.milestone_note') },
            { id: 'c', date: t('devui.sample.date_3'), dateTime: '2027-03-01', label: t('devui.sample.milestone_3'), state: 'upcoming' },
            { id: 'd', date: t('devui.sample.date_4'), dateTime: '2026-12-01', label: t('devui.sample.milestone_4'), state: 'late' }
          ]}
        />
      </Section>

      <Section id="navigation" title={t('devui.section.navigation')}>
        <Breadcrumb label={t('ui.breadcrumb')} items={[{ label: t('frame.nav.locations'), href: '/locations' }, { label: t('devui.sample.province'), href: '/dev/ui#navigation' }, { label: t('devui.sample.place_name') }]} />
        <ProjectNav label={t('devui.sample.project_nav')} items={navItems} current="/dev/ui#content" />
        <WorkspaceShell
          className={styles.shell}
          nav={<AdminNav label={t('devui.sample.admin_nav')} items={navItems} current="/dev/ui#dossier" />}
        >
          <PageHeader headingLevel={2} eyebrow={t('devui.eyebrow')} title={t('devui.sample.workspace_title')} lead={<p>{t('devui.sample.workspace_lead')}</p>} actions={<Button size="small">{t('devui.sample.action')}</Button>} />
        </WorkspaceShell>
        <div className={styles.row}>
          <LanguageSwitch locale={locale} onChange={setLocaleChoice} label={t('frame.language')} />
          <p className={styles.plain}>{t('devui.sample.skip_link')}</p>
        </div>
      </Section>

      <Section id="header" title={t('devui.section.header')}>
        <p className={styles.plain}>{t('devui.sample.header_note')}</p>
        {ROLES.map(({ key, state }) => (
          <Variant key={key} label={t(`devui.role.${key}`)} wide>
            <div className={styles.frame}><SiteHeader state={state} /></div>
          </Variant>
        ))}
        <Variant label={t('devui.section.footer')} wide>
          <div className={styles.frame}>
            <Footer text={t('frame.footer_landing')} label={t('ui.footer_nav')} links={[{ href: '/privacy', label: t('frame.privacy') }, { href: '/terms', label: t('frame.terms') }]} />
          </div>
        </Variant>
      </Section>
    </main>
  );
}
