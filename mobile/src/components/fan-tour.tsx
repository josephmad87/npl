import { router, useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState, type ComponentRef } from 'react'
import { AccessibilityInfo, Animated, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useFanPreferences } from '../lib/fan-preferences'
import { useArchiveMode } from '../lib/archive-mode'
import { isBlastFinal, tourMatch } from '../lib/fan-experience'
import type { Fixture } from '../lib/feed'
import { colors } from '../theme'

type PanelProps = {
  step: number
  title: string
  message: string
  action: string
  onNext: () => void
  disabled?: boolean
}

// Each step lives beside the actual controls. Fans can use them, take another route or skip.
function TourPanel({ step, title, message, action, onNext, disabled }: PanelProps) {
  const { finishTour } = useFanPreferences()
  const heading = useRef<ComponentRef<typeof Text>>(null)
  const [fade] = useState(() => new Animated.Value(1))
  useFocusEffect(useCallback(() => {
    let active = true
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => {
      if (reduced) { fade.stopAnimation(); fade.setValue(1) }
    })
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!active || reduced) return
      fade.setValue(0.8)
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start()
    }).catch(() => undefined)
    if (Platform.OS !== 'web') {
      void AccessibilityInfo.isScreenReaderEnabled().then(enabled => {
        if (enabled && active && heading.current) AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus')
      }).catch(() => undefined)
    }
    return () => { active = false; motion.remove(); fade.stopAnimation(); fade.setValue(1) }
  }, [fade]))

  const first = step === 1
  return <Animated.View style={[s.panel, { opacity: fade }]}>
    {first ? <Image accessible={false} source={require('../../assets/matchday-batting.jpg')} style={s.photo} /> : null}
    <View style={s.body}>
      <View style={s.progress} accessible={false} importantForAccessibility="no-hide-descendants">
        {[1, 2, 3].map(n => <View key={n} style={[s.bar, n <= step && s.filled]} />)}
      </View>
      <Text style={s.counter} accessible={false}>NPL TOUR   {step} / 3</Text>
      <Text accessibilityRole="header" ref={heading} accessible accessibilityLabel={'Tour, step ' + step + ' of 3. ' + title} style={[s.title, first && s.hero]}>{title}</Text>
      <Text style={s.copy} accessibilityLiveRegion="polite">{message}</Text>
      <View style={s.actions}>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled}
          onPress={onNext} style={({ pressed }) => [s.cta, (disabled || pressed) && s.pressed]}>
          <Text style={s.buttonText}>{action}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={finishTour} style={({ pressed }) => [s.skip, pressed && s.pressed]}>
          <Text style={s.skipText}>{step === 3 ? 'Finish tour' : 'Skip tour'}</Text>
        </Pressable>
      </View>
    </View>
  </Animated.View>
}

export function WelcomeTour({ results, loading }: { results: Fixture[]; loading: boolean }) {
  const { tourStep, openScorecard, openFixtures, openClubs } = useFanPreferences()
  const archive = useArchiveMode().mode === 'archive'
  if (tourStep !== 'welcome') return null
  if (!archive) return <TourPanel step={1} title="Welcome to NPL Zimbabwe"
    message="Follow the score on the Live tab during play. Start with the fixtures to find your next match."
    action="Explore fixtures" onNext={openFixtures} />
  const match = tourMatch(results)
  const final = match && isBlastFinal(match)
  return <TourPanel step={1} title="Welcome to NPL Zimbabwe"
    message={final ? 'Relive the T20 Blast final. See how Gladiators chased down SOGO Rangers with seven wickets to spare.'
      : match ? 'Start with a recent result and explore the batting and bowling figures for both teams.'
      : loading ? 'Finding a scorecard in the season archive…' : 'The archive needs an internet connection. You can retry below or explore My NPL.'}
    action={match ? 'Open scorecard' : loading ? 'Loading scorecard…' : 'Explore My NPL'}
    disabled={!match && loading} onNext={() => match ? openScorecard(match.id) : openClubs()} />
}

export function InningsTourTip({ id, selected, unavailable = false }: { id: number; selected?: string; unavailable?: boolean }) {
  const { tourStep, tourMatchId, openClubs } = useFanPreferences()
  if (tourStep !== 'innings' || tourMatchId !== id) return null
  return <TourPanel step={2} title={unavailable ? 'Scorecard unavailable' : 'Read the scorecard'}
    message={unavailable ? 'Retry the scorecard below or continue to My NPL.' : selected
      ? 'You’re viewing ' + selected + '’s innings. Choose Bowling to see who took the wickets.'
      : 'Tap a team below to switch innings. Choose Batting or Bowling to see the individual figures.'}
    action="Next · My NPL" onNext={openClubs} />
}

export function FixturesTourTip() {
  const { tourStep, openClubs } = useFanPreferences()
  return tourStep === 'fixtures' ? <TourPanel step={2} title="Find a fixture"
    message="Choose a competition to check the dates and venues. Switch to Results for completed matches."
    action="Next · My NPL" onNext={openClubs} /> : null
}

export function ClubTourTip() {
  const { tourStep, finishTour } = useFanPreferences()
  return tourStep === 'clubs' ? <TourPanel step={3} title="Find your club"
    message="Explore teams and squads without signing in. Use Find players and matches to look up a player or scorecard."
    action="Browse teams" onNext={() => { finishTour(); router.navigate('/account/teams') }} /> : null
}

const s = StyleSheet.create({
  panel: { backgroundColor: colors.maroon, borderRadius: 18, overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 2.12, maxHeight: 238, resizeMode: 'cover' },
  body: { padding: 16, gap: 8 },
  progress: { flexDirection: 'row', gap: 5, marginBottom: 6 },
  bar: { height: 3, flex: 1, borderRadius: 2, backgroundColor: '#956572' },
  filled: { backgroundColor: colors.goldLight },
  counter: { color: colors.goldLight, fontSize: 12, letterSpacing: 1.6, fontWeight: '800' },
  title: { color: colors.surface, fontSize: 19, fontWeight: '800' },
  hero: { fontSize: 26, letterSpacing: -0.5 },
  copy: { fontSize: 15, lineHeight: 22, color: colors.background },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 6 },
  cta: { backgroundColor: colors.goldLight, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, minHeight: 48, maxWidth: '100%', justifyContent: 'center' },
  buttonText: { color: colors.maroon, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  skip: { justifyContent: 'center', paddingHorizontal: 10, minHeight: 48, maxWidth: '100%' },
  skipText: { color: colors.surface, fontWeight: '600', fontSize: 15 },
  pressed: { opacity: 0.72 },
})
