import { projectParam } from '../../partners/project-param.js';
import CompareClient from './compare-client.js';

export const dynamic = 'force-dynamic';

/**
 * SC-17 Location comparison (/locations/compare, specs/011-m3-compare; FR-016, FR-017). A static folder, so Next.js
 * resolves it before app/locations/[slug] (research R3). The page reads only its address (R1): ids, the SC-14 query
 * and project=, so a reload or a shared link shows the same table. The table itself loads in the browser.
 */
export default function ComparePage({ searchParams = {} }) {
  const query = {
    scene_types: String(searchParams.scene_types || '').split(',').map((s) => s.trim()).filter(Boolean),
    crew_size: searchParams.crew_size || null,
    shoot_month: searchParams.shoot_month || searchParams.month || null
  };
  return <CompareClient ids={String(searchParams.ids || '')} query={query} projectId={projectParam(searchParams)} />;
}
