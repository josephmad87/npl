import test from 'node:test'
import assert from 'node:assert/strict'
import { archiveStories, backAction, initialTour, nextTourOnNavigation, tourKey, tourMatch } from './fan-experience.ts'

test('new installs see the welcome, existing fans keep access to replay without a forced tour', () => {
  assert.deepEqual(initialTour([]), { step: 'welcome' })
  assert.equal(initialTour([tourKey]), null)
  assert.equal(initialTour(['npl-resource-archive:clubs-v1']), null)
  assert.equal(initialTour(['npl-resource-live:public:/homepage-news']), null)
  assert.ok(initialTour(['com.example.unrelated']))
})
test('match links and manual navigation take priority, each step is limited to its own screen', () => {
  const welcome = initialTour([])
  assert.equal(nextTourOnNavigation(welcome, '/matches/364'), null)
  assert.equal(nextTourOnNavigation(welcome, '/home/page'), null)
  assert.equal(nextTourOnNavigation(welcome, '/home'), welcome)
  const innings = { step: 'innings', matchId: 364 }
  assert.equal(nextTourOnNavigation(innings, '/home/page'), innings)
  assert.equal(nextTourOnNavigation(innings, '/home'), null)
  assert.equal(nextTourOnNavigation({ step: 'clubs' }, '/account').step, 'clubs')
  assert.equal(nextTourOnNavigation({ step: 'clubs' }, '/account/settings'), null)
  assert.equal(nextTourOnNavigation({ step: 'fixtures' }, '/results').step, 'fixtures')
})
test('Home Back handles keyboard and tour before history, preference and confirmation', () => {
  const root = { keyboard: false, tour: false, canGoBack: false, confirm: true }
  assert.equal(backAction(root), 'confirm')
  assert.equal(backAction({ ...root, keyboard: true, tour: true }), 'keyboard')
  assert.equal(backAction({ ...root, tour: true }), 'dismissTour')
  assert.equal(backAction({ ...root, canGoBack: true }), 'system')
  assert.equal(backAction({ ...root, confirm: false }), 'system')
})
test('the final is preferred, with a fallback for missing or unscored matches', () => {
  const recent = { id: 375, status: 'completed', result: { score_summary: 'Team 122/6' } }
  const final = { ...recent, id: 364, match_date: '2026-10-17', season: { slug: 'mens-t20-blast-2026' } }
  assert.equal(tourMatch([recent, final]), final)
  assert.equal(tourMatch([{ ...final, result: undefined }, recent]), recent)
  assert.equal(tourMatch([{ ...recent, status: 'live' }]), undefined)
  assert.equal(tourMatch([]), undefined)
})
test('the archive rotates the lead every 14 days without duplicates or changing dates', () => {
  const articles = [256, 255, 200, 201].map(id => ({ id, slug: String(id), published_at: '2026-10-17' }))
  const picked = day => archiveStories(articles, Date.UTC(2027, 0, day))
  assert.equal(picked(1)[0].id, 256)
  assert.equal(picked(14)[0].id, 256)
  assert.equal(picked(15)[0].id, 200)
  assert.equal(picked(29)[0].id, 201)
  assert.equal(picked(29)[0].published_at, '2026-10-17')
  assert.equal(new Set(picked(1).map(a => a.id)).size, 3)
  assert.deepEqual(archiveStories([], 0), [])
  assert.deepEqual(archiveStories([{ id: 27 }], 0), [{ id: 27 }])
})
