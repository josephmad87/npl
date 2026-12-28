import assert from 'node:assert/strict'
import test from 'node:test'
import { feedbackAddress, feedbackDraft, feedbackTopics } from './feedback.ts'

test('all topics prepare email for NPL with just the selected feedback and public app details', () => {
  for (const topic of feedbackTopics) {
    for (const platform of ['Android', 'iOS']) {
      const details = 'NPL Zimbabwe 1.1.0 · ' + platform
      const draft = new URL(feedbackDraft(topic, '  More player stats  ', details))
      assert.equal(draft.protocol, 'mailto:')
      assert.equal(draft.pathname, 'info@npl.co.zw')
      assert.equal(draft.pathname, feedbackAddress)
      assert.deepEqual([...draft.searchParams], [
        ['subject', 'NPL Zimbabwe – ' + topic],
        ['body', 'More player stats\r\n\r\n' + details],
      ])
    }
  }
})

test('links, newlines and special characters stay inside the email body', () => {
  const message = '🏏 #364?x=2&bcc=someone@example.com\nR&R + 100%\r\nBcc: abc'
  const draft = new URL(feedbackDraft('Problem', message, 'iOS'))
  assert.equal(draft.hash, '')
  assert.deepEqual([...draft.searchParams.keys()], ['subject', 'body'])
  assert.equal(draft.searchParams.get('body'), message.replace('com\n', 'com\r\n') + '\r\n\r\niOS')
})

test('a truncated emoji does not break email composition', () => {
  const draft = new URL(feedbackDraft('Suggestion', 'Please review \ud83c', 'Android'))
  assert.equal(draft.searchParams.get('body'), 'Please review �\r\n\r\nAndroid')
})
