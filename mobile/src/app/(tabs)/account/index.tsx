import { useEffect, useRef, type ComponentRef } from 'react'
import { useArchiveMode } from '../../../lib/archive-mode'
import { useFanPreferences } from '../../../lib/fan-preferences'
import { ClubTourTip } from '../../../components/fan-tour'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { AppLink as Link } from '../../../components/app-link'
import { CompetitionLinks } from '../../../components/competition-links'
import { ScreenHeading } from '../../../components/screen-heading'
import { FollowedMatches } from '../../../components/followed-matches'
import { useSupporterAccount } from '../../../lib/supporter-account'
import { colors } from '../../../theme'
export default function Account() {
  const session = useSupporterAccount()
  const archive = useArchiveMode().mode === 'archive'
  const { ready, replayTour, tourStep } = useFanPreferences()
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  useEffect(() => {
    if (tourStep) scroll.current?.scrollTo({ y: 0, animated: false })
  }, [tourStep])

  return <ScrollView ref={scroll} style={s.page} contentContainerStyle={s.content}>
    <ScreenHeading label="YOUR LEAGUE" title="My NPL" subtitle={archive ? 'Explore clubs and players from past seasons.' : 'Closer to the game. Closer to your club.'} />
    <ClubTourTip />
    <View style={s.shortcuts}>
      <Link href="/account/settings" asChild>
        <Pressable accessibilityRole="link" style={s.shortcut}>
          <Text style={s.settings}>Settings &amp; feedback</Text>
        </Pressable>
      </Link>
      {ready && !tourStep ? <Pressable accessibilityRole="button" style={s.shortcut} onPress={replayTour}>
        <Text style={s.tour}>Take the tour</Text>
      </Pressable> : null}
    </View>
    {!archive && session ? <FollowedMatches /> : null}
    {archive ? <Text style={s.subtitle}>Account updates, follows and match alerts are paused for the off-season.</Text> : <View style={s.menu}>
      <Link href='/account/supporter' asChild>
        <Pressable accessibilityRole="link" style={s.row}>
          <View style={s.rowText}>
            <Text style={s.name}>{session ? 'Manage supporter account' : 'Open supporter account'}</Text>
            <Text style={s.subtitle}>Follows, preferences and orders</Text>
          </View>
          <Text style={s.arrow} accessible={false}>›</Text>
        </Pressable>
      </Link>
      {session ? <Link href={{ pathname: '/account/supporter', params: { preferences: '1' } }} asChild>
        <Pressable accessibilityRole="link" style={s.row}>
          <View style={s.rowText}><Text style={s.name}>Match alerts</Text><Text style={s.subtitle}>Reminders and scores for clubs you follow</Text></View>
          <Text style={s.arrow} accessible={false}>›</Text>
        </Pressable>
      </Link> : null}
    </View>}
    <View style={s.section}><Text accessibilityRole="header" style={s.heading}>Explore NPL</Text><View style={s.menu}>
      <Link href="/account/teams" asChild><Pressable accessibilityRole="link" style={s.row}><View style={s.rowText}><Text style={s.name}>Teams</Text><Text style={s.subtitle}>Discover clubs and squads</Text></View><Text style={s.arrow} accessible={false}>›</Text></Pressable></Link>
      {[['Competitions', archive ? 'Past seasons and standings' : 'Seasons, fixtures and standings', '/competition'], ['Find players and matches', 'Search players, teams and scorecards', '/search'], ['Compare teams', 'Head-to-head records', '/compare-teams'], ['Photos & videos', 'Inside the league', '/gallery']].map(([title, description, path]) => <Link key={path} href={{ pathname: '/page', params: { path, title } }} asChild><Pressable accessibilityRole="link" style={s.row}><View style={s.rowText}><Text style={s.name}>{title}</Text><Text style={s.subtitle}>{description}</Text></View><Text style={s.arrow} accessible={false}>›</Text></Pressable></Link>)}
    </View></View>
    <CompetitionLinks />
    <View style={s.section}><Text accessibilityRole="header" style={s.heading}>Help & information</Text>{[['Contact NPL', '/contact-us'], ['About the league', '/about-us'], ['Privacy policy', '/privacy']].map(([title, path]) => <Link key={path} href={{ pathname: '/page', params: { path, title } }} style={s.help}>{title}  ›</Link>)}<Link href={archive ? { pathname: '/page', params: { path: '/account-deletion' } } : { pathname: '/account/supporter', params: { deletion: '1' } }} style={s.help}>Delete account  ›</Link></View>
  </ScrollView>
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 40, gap: 18, width: '100%', maxWidth: 760, alignSelf: 'center' },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shortcut: {
    justifyContent: 'center', minHeight: 48, maxWidth: '100%', paddingVertical: 10,
    paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.line,
  },
  settings: { color: colors.maroon, fontWeight: '700', fontSize: 15 },
  tour: { color: colors.accent, fontWeight: '700', fontSize: 15 },
  section: { gap: 14 },
  heading: { fontSize: 20, fontWeight: '700', color: colors.ink },
  menu: { borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 18, paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, minHeight: 72,
  },
  rowText: { flex: 1, gap: 5 },
  name: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  arrow: { color: colors.muted, fontSize: 24 },
  help: { color: colors.ink, fontSize: 15, paddingVertical: 14, minHeight: 48 },
})
