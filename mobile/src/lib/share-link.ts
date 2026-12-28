const origin = 'https://npl.co.zw'

export type ShareTarget =
  | { kind: 'story' | 'club'; slug: string }
  | { kind: 'image' | 'video'; file: string }

export function youtubeVideoId(value: string) {
  try {
    const url = new URL(value)
    const host = url.hostname.replace(/^www\./, '')
    const id = host === 'youtu.be' ? url.pathname.slice(1)
      : ['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)
        ? url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]
        : null
    return id && /^[\w-]{11}$/.test(id) ? id : undefined
  } catch { return undefined }
}

// Share only known public pages and media, never the current route or an API URL.
export function publicShareLink(target: ShareTarget) {
  if ('slug' in target) {
    if (typeof target.slug !== 'string' || !/^[\w-]+$/.test(target.slug)) return
    return target.kind === 'story'
      ? { label: 'Share story', url: origin + '/news/' + target.slug }
      : { label: 'Share club profile', url: origin + '/teams/' + target.slug }
  }
  // The web gallery has no individual item pages. Use its public file or a
  // canonical video URL, without sharing a signed URL or tracking parameters.
  if (typeof target.file !== 'string') return
  const path = target.file.startsWith(origin + '/') ? target.file.slice(origin.length) : target.file
  if (/^\/archive\/media\/[a-f0-9]{64}\.[a-z0-9]+$/.test(path)) {
    if (target.kind === 'image' && /\.(jpe?g|png|webp|gif|avif)$/.test(path)) {
      return { label: 'Share photo link', url: origin + path }
    }
    if (target.kind === 'video' && /\.(mp4|m4v|mov|webm)$/.test(path)) {
      return { label: 'Share video link', url: origin + path }
    }
  }
  if (target.kind === 'video' && /^https:\/\/[\w.-]+\//i.test(target.file)) {
    const id = youtubeVideoId(target.file)
    if (id) return { label: 'Share YouTube link', url: 'https://www.youtube.com/watch?v=' + id }
  }
}
