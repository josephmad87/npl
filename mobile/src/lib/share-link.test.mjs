import assert from 'node:assert/strict'
import test from 'node:test'
import { publicShareLink } from './share-link.ts'
import { resolveNativePath } from './native-path.ts'

test('story and team links resolve to the public website routes and matching native screens', () => {
  const slug = 'gladiators-save-their-best-for-last-to-sink-rangers-in-final'
  const story = publicShareLink({ kind: 'story', slug })
  assert.equal(story.url, 'https://npl.co.zw/news/' + slug)
  assert.deepEqual(resolveNativePath(story.url), { page: 'story', slug })
  const club = publicShareLink({ kind: 'club', slug: 'amakhosi-1' })
  assert.equal(club.url, 'https://npl.co.zw/teams/amakhosi-1')
  assert.deepEqual(resolveNativePath(club.url), { page: 'team', slug: 'amakhosi-1' })
})

test('invalid slugs cannot change the destination or share private request parameters', () => {
  for (const slug of [null, undefined, '', '../my-npl', 'abc?token=1', 'https://site.example', 'news%2Fx', '#x', 'a/b']) {
    for (const kind of ['story', 'club']) assert.equal(publicShareLink({ kind, slug }), undefined)
  }
})

test('links to archived photos and clips use their original public files', () => {
  const path = '/archive/media/' + 'a'.repeat(64)
  for (const file of [path + '.jpg', 'https://npl.co.zw' + path + '.jpg']) {
    assert.deepEqual(publicShareLink({ kind: 'image', file }), { label: 'Share photo link', url: 'https://npl.co.zw' + path + '.jpg' })
  }
  assert.equal(publicShareLink({ kind: 'video', file: path + '.mp4' }).url, 'https://npl.co.zw' + path + '.mp4')
  for (const file of [null, path + '.html', path + '.jpg?token=abc', 'https://admin.npl.co.zw' + path + '.jpg', path + '.mp4', '/archive/media/../auth.jpg']) {
    assert.equal(publicShareLink({ kind: 'image', file }), undefined)
  }
})

test('video shares strip YouTube tracking and ignore nonpublic hosts and invalid IDs', () => {
  for (const file of ['https://www.youtube.com/live/vMkDuqqcMy0?si=tracking', 'https://youtu.be/vMkDuqqcMy0', 'https://www.youtube.com/watch?v=vMkDuqqcMy0&pp=extra']) {
    assert.deepEqual(publicShareLink({ kind: 'video', file }), { label: 'Share YouTube link', url: 'https://www.youtube.com/watch?v=vMkDuqqcMy0' })
  }
  for (const file of ['https://www.youtube.com/watch?v=short', 'https://user:pw@youtu.be/vMkDuqqcMy0', 'http://youtu.be/vMkDuqqcMy0', 'https://youtube.com.invalid/watch?v=vMkDuqqcMy0', 'https://example.herokuapp.com/movie.mp4']) {
    assert.equal(publicShareLink({ kind: 'video', file }), undefined)
  }
})
