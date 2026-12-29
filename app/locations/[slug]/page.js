import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getLocationDetail } from '../../../lib/db/location-detail.js';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { sceneLabel } from '../labels.js';
import { canSeeAuthorityContact, getAuthorityContact, isContactAccessDenied } from '../../../lib/db/contacts.js';
import { noDataLabel, nightShootingLabel, rainyMonthsLabel, monthsToAvoidLabel } from '../../../lib/locations/season-facts.js';
import LocationMap from '../../components/map/location-map.js';
import LocationPhoto from './location-photo.js';
import InterestButton from './interest-button.js';
import AddToCompare from './add-to-compare.js';
import { COMPARE_AND_SHORTLIST } from '../feature-flags.js';
import { listProjects } from '../../../lib/db/projects.js';
import { provinceReadinessMap } from '../../../lib/db/provinces.js';
import { indexText, provincePageHref } from '../../provinces/[slug]/province-view.js';
import Breadcrumb from '../../components/ui/breadcrumb.js';
import StatusBadge from '../../components/ui/status-badge.js';
import Chip from '../../components/ui/chip.js';
import ImageGallery from '../../components/ui/image-gallery.js';
import MetadataCard from '../../components/ui/metadata-card.js';
import ContactGate from '../../components/ui/contact-gate.js';
import Button from '../../components/ui/button.js';
import Notice from '../../components/ui/notice.js';
import Panel from '../../components/ui/panel.js';
import styles from '../locations.module.css';

export const dynamic = 'force-dynamic';

// Empty fields read "no data yet", never "no" (BR-003, SR-113); the page builds these with its language
function labels(t, locale) {
  const noData = noDataLabel(locale);
  return {
    noData,
    yesNo: (value) => (value === true ? t('detail.yes') : value === false ? t('detail.no') : noData),
    crew: (value) => (value ? t(`detail.crew.${value}`) : noData),
    permit: (value) => (value ? t(`detail.permit.${value}`) : noData),
    // verified_at is stored with its own offset; show the calendar date as written (DD/MM/YYYY)
    date: (value) => {
      const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
      return match ? `${match[3]}/${match[2]}/${match[1]}` : noData;
    }
  };
}

// One fact block (SC-16 #8, #9) as a Metadata Card; "no data yet" stays visible and is set in italics
function FactBlock({ title, facts, noData }) {
  return (
    <MetadataCard title={title} missingText={noData}
      rows={facts.map(([label, value]) => ({ label, value: value === noData ? <span className={styles.noData}>{value}</span> : value }))} />
  );
}

/**
 * SC-16 Location detail — header, scene types, availability, approved photos (F-M3-13),
 * Logistics (#8), Seasons and permits (#9), the local authority contact (#10)
 * the provincial readiness block (#11, signed-in only: specs/011-m3-compare R9, Q4) and the mini map with nearby
 * locations (#12).
 * Look: Light v4 tokens and app/components/ui/. States: Default, Loading (loading.js), Error (error.js),
 * NotFound (not-found.js), contact Guest / Member / Pending / Denied / Contact fetch error, photo error,
 * with or without coordinates, season data present or "no data yet".
 */
export default async function LocationDetailPage({ params }) {
  const location = await getLocationDetail(params.slug);
  if (!location) notFound();

  // Guests never reach authority_contact, so the page source holds no phone number (BR-005, SR-111, SC-004)
  // Supabase session from the cookies (@supabase/ssr); x-mock-role only counts in `npm test` (T073)
  const session = await getSession({ headers: headers() });
  const { t, locale } = await getI18n();
  const L = labels(t, locale);
  const NO_DATA = L.noData;
  // Back to this page after sign-in (SC-04 SR-025)
  const loginHref = `/login?next=${encodeURIComponent(`/locations/${location.slug}`)}`;
  let contact = null;
  let contactDenied = false;
  let contactFailed = false;
  if (canSeeAuthorityContact(session)) {
    try {
      contact = await getAuthorityContact(location.location_id, session);
    } catch (err) {
      // The database refused the read (e.g. the session expired): show "no access", keep the page.
      // Any other failure: frame *Contact fetch error*, the rest of the page still shows.
      if (isContactAccessDenied(err)) contactDenied = true;
      else contactFailed = true;
    }
  }

  // M7 R10: the caller's projects for *I'm interested in this location* (members only; staff have none)
  const signedIn = Boolean(session.isAuthenticated && session.userId);
  const myProjects = signedIn
    ? ((await listProjects(session).catch(() => ({ projects: [] }))).projects || []).map(p => ({ project_id: p.project_id, project_name: p.project_name, permission: p.permission, stage: p.stage }))
    : [];
  // SC-16 #11 (SR-112, Q4): the same values as SC-18, read only for a signed-in user, so a guest page holds no index
  const provinceIndex = signedIn
    ? (await provinceReadinessMap([location.province.province_id]).catch(() => ({})))[location.province.province_id] ?? null
    : null;
  const hasCoordinates = Number.isFinite(location.coordinates?.lat) && Number.isFinite(location.coordinates?.lng);
  const contactTitle = t('location.contact.title');

  let contactBlock;
  if (contactDenied) {
    contactBlock = <ContactGate access="denied" title={contactTitle} text={t('location.contact.denied')}
      action={<Button variant="outline" size="small" href={loginHref}>{t('location.contact.login')}</Button>} />;
  } else if (contactFailed) {
    contactBlock = <ContactGate access="denied" title={contactTitle} text={t('detail.contact.error')}
      action={<Button variant="outline" size="small" href={`/locations/${location.slug}`}>{t('ui.retry')}</Button>} />;
  } else if (canSeeAuthorityContact(session) && !contact) {
    // Published, but staff changed the contact and it awaits verification again (decision D4)
    contactBlock = <ContactGate access="pending" title={contactTitle} text={t('detail.contact.pending')} />;
  } else if (canSeeAuthorityContact(session)) {
    contactBlock = (
      <ContactGate access="member" title={contactTitle}>
        <dl className={styles.contact}>
          {[
            [t('detail.contact.authority'), contact?.authority_name || NO_DATA],
            [t('detail.contact.person'), contact?.contact_name || NO_DATA],
            [t('detail.contact.phone'), contact?.contact_phone || NO_DATA],
            [t('detail.contact.verified_on'), L.date(contact?.verified_at)]
          ].map(([label, value]) => (
            <div key={label} className={styles.contactRow}>
              <dt>{label}</dt>
              <dd className={value === NO_DATA ? styles.noData : undefined}>{value}</dd>
            </div>
          ))}
        </dl>
      </ContactGate>
    );
  } else {
    contactBlock = (
      <ContactGate access="guest" title={contactTitle} text={t('location.contact.members_only')}
        action={
          <div className={styles.actions}>
            <Button href={loginHref}>{t('location.contact.login')}</Button>
            <Button variant="text" href={`/signup?next=${encodeURIComponent(`/locations/${location.slug}`)}`}>{t('location.contact.signup')}</Button>
          </div>
        } />
    );
  }

  return (
    <main className={styles.page}>
      <Breadcrumb label={t('ui.breadcrumb')} items={[
        { label: t('search.title'), href: '/locations' },
        { label: location.province.name, href: provincePageHref(location.province.slug, signedIn) },
        { label: location.name_en }
      ]} />

      {/* Names + province (SC-16 #5) and availability (SC-16 #4) */}
      <header className={styles.top}>
        <div className={styles.heading}>
          <h1 className={styles.title}>{location.name_en}</h1>
          <p className={styles.subtitle} lang="vi">{location.name_vi}</p>
          <p className={styles.muted}>{location.province.name}</p>
          {/* Scene types */}
          <div className={styles.chips}>
            {location.scene_types.map(type => <Chip key={type} label={sceneLabel(t, type)} />)}
          </div>
          {['vfda_staff', 'admin'].includes(session.role) ? null : (
            <InterestButton locationId={location.location_id} signedIn={signedIn} projects={myProjects} loginHref={loginHref} />
          )}
          {/* SC-16 #13, behind the flag (specs/011-m3-compare R12) */}
          {COMPARE_AND_SHORTLIST ? <AddToCompare slug={location.slug} /> : null}
        </div>
        {location.availability ? <StatusBadge status={location.availability} label={t(`availability.${location.availability}`)} /> : null}
      </header>

      {/* Photo gallery — approved photos only, each with source and usage right (SC-16 #3, FR-003) */}
      {location.images.length === 0 ? (
        <ImageGallery label={t('detail.photo.alt', { name: location.name_en })} emptyTitle={t('detail.no_photos')} />
      ) : (
        <div className={styles.photos}>
          {location.images.map(image => (
            <LocationPhoto key={image.image_url} image={image} alt={t('detail.photo.alt', { name: location.name_en })} />
          ))}
        </div>
      )}

      <div className={styles.facts}>
        {/* Logistics (SC-16 #8) */}
        <FactBlock
          title={t('detail.logistics.title')}
          noData={NO_DATA}
          facts={[
            [t('detail.logistics.crew'), L.crew(location.logistics.crew_capacity)],
            [t('detail.logistics.airport'), location.airport_km === null ? NO_DATA : t('detail.km', { km: location.airport_km })],
            [t('detail.logistics.lodging'), L.yesNo(location.logistics.lodging_20km)],
            [t('detail.logistics.power'), L.yesNo(location.logistics.grid_power)],
            [t('detail.logistics.truck'), L.yesNo(location.logistics.truck_access)]
          ]}
        />

        {/* Seasons and permits (SC-16 #9) */}
        <FactBlock
          title={t('detail.season.title')}
          noData={NO_DATA}
          facts={[
            [t('detail.season.avoid'), monthsToAvoidLabel(location.season.months_to_avoid, locale)],
            [t('detail.season.rainy'), rainyMonthsLabel(location.season.rainy_months, locale)],
            [t('detail.season.night'), nightShootingLabel(location.season.night_shooting_allowed, locale)],
            [t('detail.season.permit'), L.permit(location.permit_complexity)],
            [t('detail.season.restriction'), location.restriction_note || NO_DATA]
          ]}
        />

        {/* Local authority contact (SC-16 #10) */}
        {contactBlock}

        {/* Provincial readiness (SC-16 #11), signed-in only */}
        {provinceIndex ? (
          <MetadataCard
            title={t('province.index')}
            missingText={NO_DATA}
            rows={[
              { label: location.province.name, value: <>
                <strong>{indexText(provinceIndex.index, locale)}</strong>
                {provinceIndex.index === null ? <span className={styles.small}> · {t('province.not_enough')}</span> : null}
              </> },
              { label: t('province.components'), value: [t('province.used', { k: provinceIndex.components_used }), provinceIndex.small_sample ? t('province.small_sample') : null].filter(Boolean).join(' · ') },
              { label: t('compare.readiness.open'), value: <a href={`/provinces/${provinceIndex.slug}`} className={styles.link}>{location.province.name}</a> }
            ]}
          />
        ) : null}
      </div>

      {/* Mini map + nearby published locations within 30 km (SC-16 #12, F-M3-14) */}
      <Panel padding="large" aria-labelledby="nearby" className={styles.stack}>
        <h2 id="nearby" className={styles.panelTitle}>{t('detail.nearby.title')}</h2>
        {hasCoordinates
          ? <LocationMap center={location.coordinates} name={location.name_en} label={t('detail.map', { name: location.name_en })} nearby={location.nearby_locations} />
          : <Notice tone="info">{t('detail.map.none')}</Notice>}
        {location.nearby_locations.length === 0 ? (
          <p className={styles.muted}>{t('detail.nearby.none')}</p>
        ) : (
          <ul className={styles.nearby}>
            {location.nearby_locations.map(place => (
              <li key={place.slug}>
                <a href={`/locations/${place.slug}`} className={styles.link}>
                  {place.name_vi} <span className={styles.small}>({place.name_en})</span>
                </a>
                <span className={styles.km}>{t('detail.km', { km: place.distance_km.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB') })}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </main>
  );
}
