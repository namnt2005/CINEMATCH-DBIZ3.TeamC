// A value a GET form carries without showing it (SC-19 keeps group, project= and the Verified-only default in the URL).
/** @param {{ name: string, value: string }} props */
export default function HiddenField({ name, value }) {
  return <input type="hidden" name={name} value={value} />;
}
