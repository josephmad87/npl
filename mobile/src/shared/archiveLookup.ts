/** Query a captured set of public resources without contacting the API. */
export type Archive = { capturedAt: string; lists: Record<string, Record<string, unknown>[]>; resources: Record<string, unknown> }
export function archiveLookup(archive: Archive, request: string): unknown {
  const url = new URL(request.replace(/^\/public/, ''), 'https://archive.invalid')
  const path = decodeURIComponent(url.pathname)
  const listName = path.slice(1)
  if (Object.prototype.hasOwnProperty.call(archive.lists, listName)) {
    const params = url.searchParams
    let items = archive.lists[listName]
    for (const key of ['category', 'season_id', 'league_id', 'team_id', 'match_id', 'media_type']) {
      const value = params.get(key)
      if (!value) continue
      items = items.filter(row => {
        if (key === 'team_id' && (listName === 'results' || listName === 'fixtures')) return String(row.home_team_id) === value || String(row.away_team_id) === value
        if (key === 'league_id' && (listName === 'results' || listName === 'fixtures')) {
          const season = row.season as { league?: { id?: number } } | undefined
          return String(season?.league?.id ?? row.league_id) === value
        }
        return String(row[key]) === value
      })
    }
    const query = params.get('q')?.toLocaleLowerCase()
    if (query) items = items.filter(row => ['name', 'title', 'slug', 'excerpt', 'full_name', 'description', 'venue'].some(key => String(row[key] ?? '').toLocaleLowerCase().includes(query)))
    if (listName === 'teams' && params.get('include_inactive') !== 'true') items = items.filter(row => row.status !== 'inactive')
    const page = Math.max(1, Number(params.get('page')) || 1)
    const size = Math.max(1, Number(params.get('page_size')) || 20)
    return { items: items.slice((page - 1) * size, page * size), total: items.length, page, page_size: size, pages: Math.ceil(items.length / size) }
  }
  const key = path + (url.searchParams.has('season_id') ? '?season_id=' + url.searchParams.get('season_id') : '')
  if (!Object.prototype.hasOwnProperty.call(archive.resources, key)) throw new Error('This content was not captured in the archive.')
  return archive.resources[key]
}

type Manifest = { capturedAt: string; lists: Record<string, string>; resources: Record<string, string> }
const files = new Map<string, Promise<unknown>>()
export function clearArchiveCache() { files.clear() }
function loadFile(url: string): Promise<unknown> {
  let cached = files.get(url)
  if (!cached) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15_000)
    cached = fetch(url, { signal: controller.signal }).then(response => { if (!response.ok) throw new Error('Archive unavailable.'); return response.json() }).catch(error => { files.delete(url); throw error }).finally(() => clearTimeout(timeout))
    files.set(url, cached)
  }
  return cached
}
function withAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(new Error('Archive request cancelled.'))
  return new Promise((resolve, reject) => {
    const abort = () => reject(new Error('Archive request cancelled.'))
    signal.addEventListener('abort', abort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
  })
}
export async function readArchive(base: string, request: string, signal?: AbortSignal): Promise<unknown> {
  const root = base.replace(/\/$/, '')
  const manifest = await withAbort(loadFile(`${root}/manifest.json`), signal) as Manifest
  const url = new URL(request.replace(/^\/public/, ''), 'https://archive.invalid')
  const path = decodeURIComponent(url.pathname)
  const name = path.slice(1)
  const listFile = manifest.lists[name]
  if (listFile) {
    const list = await withAbort(loadFile(`${root}/data/${listFile}`), signal) as Record<string, unknown>[]
    return archiveLookup({ capturedAt: manifest.capturedAt, lists: { [name]: list }, resources: {} }, request)
  }
  const key = path + (url.searchParams.has('season_id') ? '?season_id=' + url.searchParams.get('season_id') : '')
  const file = manifest.resources[key]
  if (!file) throw new Error('This content was not captured in the archive.')
  return withAbort(loadFile(`${root}/data/${file}`), signal)
}
