import Constants from 'expo-constants'
import { openURL } from 'expo-linking'
import { useState } from 'react'
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { Action, Field, Notice, ui } from '../../../components/native-ui'
import { BackLink } from '../../../components/team-ui'
import { useFanPreferences } from '../../../lib/fan-preferences'
import { feedbackAddress, feedbackDraft, feedbackTopics, type FeedbackTopic } from '../../../lib/feedback'
import { colors } from '../../../theme'

const platform = Platform.select({ android: 'Android', ios: 'iOS', default: 'Web' })
const appDetails = ['NPL Zimbabwe', Constants.expoConfig?.version].filter(Boolean).join(' ') + ' · ' + platform

export default function Settings() {
  const { ready, confirmExit, setConfirmExit, replayTour } = useFanPreferences()
  return <ScrollView style={ui.page} contentContainerStyle={ui.content}
    keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentInsetAdjustmentBehavior="automatic">
    <BackLink label="My NPL" />
    <Text accessibilityRole="header" style={ui.title}>Settings</Text>
    <View style={ui.panel}>
      {Platform.OS === 'android' ? <>
        <View style={ui.row}>
          <View style={styles.option}>
            <Text style={ui.rowTitle}>Confirm before exiting</Text>
            <Text style={ui.muted}>Ask before leaving NPL when you press Back on Home.</Text>
          </View>
          <Switch accessibilityLabel="Confirm before exiting" disabled={!ready} value={confirmExit}
            onValueChange={setConfirmExit} trackColor={{ true: colors.maroon }} style={styles.switch} />
        </View>
        <View style={ui.divider} />
      </> : null}
      <Text accessibilityRole="header" style={ui.heading}>App tour</Text>
      <Text style={ui.muted}>Learn how to explore matches, read a scorecard and find your club.</Text>
      <Action label="Replay tutorial" tone="secondary" disabled={!ready} onPress={replayTour} />
    </View>
    <Feedback />
  </ScrollView>
}

function Feedback() {
  const [topic, setTopic] = useState<FeedbackTopic>('General')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function review() {
    if (busy || !message.trim()) return
    Keyboard.dismiss()
    setBusy(true)
    setFailed(false)
    try {
      await openURL(feedbackDraft(topic, message, appDetails))
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return <View style={ui.panel}>
    <Text accessibilityRole="header" style={ui.heading}>Send feedback</Text>
    <Text style={ui.muted}>Suggest an improvement or report a problem. Leave out passwords and personal details.</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel="Feedback topic" style={styles.topics}>
      {feedbackTopics.map(item => {
        const selected = item === topic
        return <Pressable key={item} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          onPress={() => setTopic(item)} style={[styles.topic, selected && styles.selected]}>
          <Text style={[ui.rowTitle, selected && styles.selectedText]}>{item}</Text>
        </Pressable>
      })}
    </View>
    <Field label="Your feedback" value={message} onChangeText={setMessage} multiline maxLength={500}
      placeholder="What would you like us to know?" style={styles.message} />
    <Text style={styles.count}>{message.length} / 500</Text>
    <Text style={ui.muted}>Review and send the draft in your email app. It includes your feedback and these app details.</Text>
    <Text style={ui.rowTitle}>{appDetails}</Text>
    <Action label="Review in email" busy={busy} disabled={!message.trim()} onPress={review} />
    {failed ? <Notice error>Email didn’t open. Your message is still here. Press and hold the address below to copy it into your email app.</Notice> : null}
    <Text selectable style={styles.address}>{feedbackAddress}</Text>
  </View>
}

const styles = StyleSheet.create({
  option: { flex: 1, gap: 5 },
  switch: { minHeight: 48, minWidth: 48 },
  topics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  topic: {
    minHeight: 48, maxWidth: '100%', paddingVertical: 10, paddingHorizontal: 12, justifyContent: 'center',
    borderRadius: 12, borderColor: colors.muted, borderWidth: 1,
  },
  selected: { backgroundColor: colors.maroon, borderColor: colors.maroon },
  selectedText: { color: colors.surface },
  message: { borderColor: colors.muted },
  count: { color: colors.muted, textAlign: 'right', fontVariant: ['tabular-nums'] },
  address: { color: colors.maroon, fontSize: 16, fontWeight: '600', textAlign: 'center', paddingVertical: 12 },
})
