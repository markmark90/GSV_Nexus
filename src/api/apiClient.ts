export const apiBaseUrl = import.meta.env.DEV ? '' : 'http://127.0.0.1:5000'

export function apiFetch(path: string, init?: RequestInit) {
  return fetch(`${apiBaseUrl}${path}`, { ...init, credentials: 'include' })
}
