import { localAdapter } from '../../../../../lib/storage/vfda-reports.js';

export const dynamic = 'force-dynamic';

// Offline stand-in for the signed Storage links of `vfda-reports` (specs/010-m10-backoffice T083): node:sqlite only,
// never in production and never when Supabase is configured. Read only.
const closed = () => process.env.NODE_ENV === 'production' || Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
const pathOf = (params) => (params?.path || []).join('/');

export async function GET(req, { params }) {
  if (closed()) return new Response(null, { status: 404 });
  const bytes = await localAdapter().read(pathOf(params)).catch(() => null);
  return bytes ? new Response(bytes, { status: 200, headers: { 'content-type': 'application/pdf' } }) : new Response(null, { status: 404 });
}
