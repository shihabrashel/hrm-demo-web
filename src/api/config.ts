export function apiUrl(path: string): string {
  const version = import.meta.env.VITE_API_VERSION?.trim().replace(/^v/i, '')
  if (!version || !/^\d+(?:\.\d+)*$/.test(version)) {
    throw new Error("Set a valid VITE_API_VERSION in the web project's .env file, then restart the dev server.")
  }
  return `/api/v${version}${path}`
}
