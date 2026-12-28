import { AppLink as Link } from './app-link'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors } from '../theme'

const sections = [
  { label: 'Men', title: 'Men’s competitions', path: '/mens/seasons' },
  { label: 'Women', title: 'Women’s competitions', path: '/women/seasons' },
  { label: 'Youth', title: 'Youth competitions', path: '/youth/seasons' },
]

export function CompetitionLinks({ highlighted = false }: { highlighted?: boolean }) {
  return <View style={styles.section}>
    <Text accessibilityRole="header" style={styles.heading}>Standings & stats</Text>
    <Text style={styles.description}>{highlighted ? 'Full tables and player leaders' : 'Choose a competition and season to see the full points table, player stats, fixtures and results.'}</Text>
    {highlighted ? <View style={styles.links}>
      {sections.map(({ title, path, label }) => <Link key={path} href={{ pathname: '/page', params: { path, title } }} asChild>
        <Pressable accessibilityRole="link" accessibilityLabel={title} style={styles.shortLink}>
          <Text style={styles.linkText}>{label} ›</Text>
        </Pressable>
      </Link>)}
    </View> : <View>
      {sections.map(({ title, path }) => <Link
        key={path}
        href={{ pathname: '/page', params: { path, title } }}
        style={styles.link}
      >{title} ›</Link>)}
    </View>}
  </View>
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 },
  shortLink: { minHeight: 48, minWidth: 48, justifyContent: 'center' },
  linkText: { color: colors.accent, fontWeight: '700', fontSize: 16 },
  section: { gap: 4, paddingTop: 6, borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth },
  heading: { color: colors.ink, fontSize: 22, fontWeight: '700' },
  description: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  link: { color: colors.accent, fontSize: 16, fontWeight: '700', paddingVertical: 15, minHeight: 48 },
})
