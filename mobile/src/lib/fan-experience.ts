import type { Article, Fixture } from './feed'

export const tourKey = 'npl.fan.tour.v1'
export const confirmKey = 'npl.fan.confirmExit'
export type TourStep = 'welcome' | 'innings' | 'fixtures' | 'clubs'
export type Tour = { step: TourStep; matchId?: number } | null

// Existing 1.0.x users have cached public resources. Never inspect account data.
export function initialTour(keys: readonly string[]): Tour {
  return keys.some(key => key === tourKey || key.startsWith('npl-resource-')) ? null : { step: 'welcome' }
}

export function nextTourOnNavigation(tour: Tour, path: string): Tour {
  if (!tour || path === '/') return tour
  const targets = { welcome: '/home', innings: '/home/page', fixtures: '/results', clubs: '/account' }
  return path === targets[tour.step] ? tour : null
}

export function backAction(args: { keyboard: boolean; tour: boolean; canGoBack: boolean; confirm: boolean }) {
  if (args.keyboard) return 'keyboard'
  if (args.tour) return 'dismissTour'
  if (args.canGoBack || !args.confirm) return 'system'
  return 'confirm'
}

export function isBlastFinal(match: Fixture) {
  return match.id === 364 && match.match_date === '2026-10-17' && match.season?.slug === 'mens-t20-blast-2026'
}

export function tourMatch(matches: Fixture[]) {
  // The archive returns newest results first. Never take a fan to an unscored match.
  const scored = matches.filter(item => item.status === 'completed' && !!item.result?.score_summary?.trim())
  return scored.find(isBlastFinal) || scored[0]
}

// Cycle through already published features. Keep publication dates and the archive label intact.
const features = [256, 200, 201, 243, 251, 234, 249, 238, 255, 240, 233, 248, 245, 244, 242, 237, 232, 236]
const fortnight = 14 * 24 * 60 * 60 * 1000
export function archiveStories(stories: Article[], now: number) {
  const available = features.map(id => stories.find(article => article.id === id))
    .filter((story): story is Article => Boolean(story?.slug && story.published_at))
  if (!available.length) return stories.slice(0, 3)
  const period = Math.max(0, Math.floor((now - Date.UTC(2027, 0, 1)) / fortnight))
  const first = available[period % available.length]
  return [first, ...stories.filter(story => story.id !== first.id).slice(0, 2)]
}
