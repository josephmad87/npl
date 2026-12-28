// Only permit deliberate HTTPS handoffs. Keep private API and administration
// endpoints out of archive navigation, including when the API is paused.
export function browserLink(raw: string): string | undefined {
  if (!/^https:\/\/[^/?#\s]/i.test(raw) || /[\\\u0000-\u001f\u007f]/.test(raw)) return
  try {
    const u = new URL(raw)
    const host = u.hostname.replace(/\.$/, '')
    if (u.username || u.password || u.port || u.protocol !== 'https:' ||
        host === 'localhost' || host === 'admin.npl.co.zw' || host.endsWith('.herokuapp.com') ||
        !host.includes('.') || /^[\d.]+$/.test(host)) return
    return u.href
  } catch { return }
}
export async function openYouTube(id: string, open: (url: string) => Promise<unknown>, android: boolean) {
  if (!/^[\w-]{11}$/.test(id)) throw new Error('Invalid video')
  try {
    await open((android ? 'vnd.youtube:' : 'youtube://watch?v=') + id)
  } catch {
    await open('https://www.youtube.com/watch?v=' + id)
  }
}
