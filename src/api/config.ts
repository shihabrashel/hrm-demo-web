export function apiUrl(path: string): string {
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '')
  if (!baseUrl) {
    throw new Error("Set VITE_API_BASE_URL in the web project's .env file, then restart the dev server.")
  }
  const parsed = new URL(baseUrl)
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.search || parsed.hash || parsed.username || parsed.password) {
    throw new Error('VITE_API_BASE_URL must be an HTTP(S) URL without credentials, query parameters, or a fragment.')
  }
  const version = import.meta.env.VITE_API_VERSION?.trim().replace(/^v/i, '')
  if (!version || !/^\d+(?:\.\d+)*$/.test(version)) {
    throw new Error("Set a valid VITE_API_VERSION in the web project's .env file, then restart the dev server.")
  }
  return `${baseUrl}/api/v${version}${path}`
}
