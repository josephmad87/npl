export const feedbackAddress = 'info@npl.co.zw'
export const feedbackTopics = ['General', 'Suggestion', 'Problem'] as const
export type FeedbackTopic = typeof feedbackTopics[number]

// The only information added to the fan’s message is the public app version and platform.
// Keep the recipient and subject separate from editable text, including pasted links.
export function feedbackDraft(topic: FeedbackTopic, message: string, appDetails: string) {
  const subject = 'NPL Zimbabwe – ' + topic
  // A native text field may cut a pasted emoji in half at the character limit.
  const text = message.trim().replace(/[\uD800-\uDFFF]/gu, '\uFFFD').replace(/\r\n?|\n/g, '\r\n')
  const body = text + '\r\n\r\n' + appDetails
  return 'mailto:' + feedbackAddress + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body)
}
