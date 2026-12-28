import { useState } from 'react'
import { Share, Text } from 'react-native'
import { publicShareLink, type ShareTarget } from '../lib/share-link'
import { Action, Notice, ui } from './native-ui'

export function PublicShare({ title, target }: { title: string; target: ShareTarget }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string>()
  const link = publicShareLink(target)
  if (!link) return null
  const { label, url } = link

  async function share() {
    if (busy) return
    setBusy(true)
    setFailed(undefined)
    try {
      // Android only shares the message text. iOS and web accept a separate URL.
      const content = process.env.EXPO_OS === 'android' ? { title, message: title + '\n' + url } : { message: title, url }
      await Share.share(content, { dialogTitle: label, subject: title })
    } catch (error) {
      // iOS cancellation resolves normally. Web Share rejects with AbortError.
      if (!(error instanceof Error && error.name === 'AbortError')) setFailed(url)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <Action label={label} busy={busy} tone="secondary" onPress={() => void share()} />
    {failed === url ? <>
      <Notice error>Could not open sharing. Try again or copy the link below.</Notice>
      <Text selectable style={ui.text}>{url}</Text>
    </> : null}
  </>
}
