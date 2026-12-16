import { useSyncExternalStore } from 'react'
import { clearArchiveCache, readArchive } from '../../../website/src/lib/archiveLookup'
import { API } from './feed'

type Mode = { mode: 'live' | 'archive'; capturedAt?: string; snapshot?: string }
const configUrl = process.env.EXPO_PUBLIC_ARCHIVE_CONFIG_URL || 'https://npl.co.zw/archive/config.json'
let current: Mode = { mode: 'live' }
let updated = 0
let pending: Promise<Mode> | undefined
const listeners = new Set<() => void>()
export function archiveMediaUrl(value: string) { return new URL(value, configUrl).href }
export function isArchiveMode() { return current.mode === 'archive' }
export function useArchiveMode() { return useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn) } }, () => current, () => current) }
export async function refreshArchiveMode(force = false): Promise<Mode> {
  if (!force && Date.now() - updated < 60_000) return current
  if (pending) return pending
  pending = (async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10_000)
    let response: Response
    try { response = await fetch(configUrl, { signal: controller.signal, cache: 'no-store' }) } finally { clearTimeout(timer) }
    let next: Mode
    if (current.mode === 'live' && (response.status === 404 || (response.ok && response.headers.get('content-type')?.includes('text/html')))) next = { mode: 'live' }
    else {
      if (!response.ok) throw new Error('NPL feed settings are unavailable.')
      const value = await response.json() as Mode
      if (!['live', 'archive'].includes(value.mode)) throw new Error('Invalid NPL feed settings.')
      next = value
    }
    if (JSON.stringify(next) !== JSON.stringify(current)) { current = next; clearArchiveCache(); listeners.forEach(fn => fn()) }
    updated = Date.now()
    return current
  })().finally(() => { pending = undefined })
  return pending
}
export async function archiveAwareRequest<T>(path: string, signal?: AbortSignal, init?: RequestInit): Promise<T> {
  const config = await refreshArchiveMode()
  if (config.mode === 'archive') {
    if (init?.method && init.method !== 'GET') throw new Error('The NPL archive is read-only.')
    const url = new URL('/archive', configUrl)
    const localDevelopment = process.env.NODE_ENV !== 'production' && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)
    if (url.protocol !== 'https:' && !localDevelopment) throw new Error('Invalid archive location.')
    return await readArchive(url.href, path, signal) as T
  }
  const response = await fetch(API + path, { ...init, signal })
  if (!response.ok) throw new Error(response.status === 404 ? 'This content is no longer available.' : 'Could not load NPL information. Try again.')
  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}
