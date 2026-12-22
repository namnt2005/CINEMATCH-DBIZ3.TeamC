// Rows from node:sqlite (offline source) have a null prototype, which React refuses to pass from a Server Component
// to a Client Component. Pages hand their data over as plain JSON values (the same as the SC-12 timeline did).
export const plain = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
