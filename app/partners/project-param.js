// project= on the partner pages (X-05, handoff §5): read from the URL, carried on every link and through sign-in
// (next=) until the request is sent. Pure and import-free (it also runs in the browser), so the pages and
// tests/unit/project-param.test.js share it. The id test is the one of lib/api/partners.js isUuidLike.
const isUuidLike = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/** The project id of `?project=`, or null when it is missing or not an id. */
export const projectParam = (searchParams) => {
  const value = searchParams?.project;
  return typeof value === 'string' && isUuidLike(value) ? value : null;
};

/** The href with `project=` added (after any query it already has); unchanged without a project. */
export function withProject(href, projectId) {
  if (!projectId) return href;
  const [path, hash] = String(href).split('#');
  return `${path}${path.includes('?') ? '&' : '?'}project=${encodeURIComponent(projectId)}${hash !== undefined ? `#${hash}` : ''}`;
}

/** The sign-in page that comes back to `path` (with its query, so project= survives). */
export const loginHref = (path) => `/login?next=${encodeURIComponent(path)}`;

/** SC-19 #11, SC-20 #13: Send request — guests sign in first; both keep project=. */
export const requestHref = (slug, signedIn, projectId) => {
  const target = withProject(`/partners/${slug}/request`, projectId);
  return signedIn ? target : loginHref(target);
};
