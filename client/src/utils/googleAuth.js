/** OAuth client IDs are public configuration, never client secrets. */
export function configuredGoogleClientId(value) {
  const id = typeof value === "string" ? value.trim() : "";
  return /^\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(id) ? id : "";
}
export const googleClientId = configuredGoogleClientId(import.meta.env?.VITE_GOOGLE_CLIENT_ID);
