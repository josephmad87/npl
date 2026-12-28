import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native'
import { SiteLink } from './app-link'
import { TeamEmblem } from './team-ui'
import { chaseEquation, teamScore } from '../lib/match-score'
import { teamScoreLabel } from '../lib/cricket-accessibility'
import { colors } from '../theme'
import type { Fixture, Team } from '../lib/feed'
import type { LiveMatch } from '../lib/match-data'

export function matchName(match: Fixture, teams: Team[], id: number) {
  return (id === match.home_team_id ? match.home_team_placeholder : id === match.away_team_id ? match.away_team_placeholder : null)
    || teams.find(team => team.id === id)?.name
    || 'Team ' + id
}

export function shortTeamName(name: string) {
  return name.replace(/\s+Cricket Club$/i, '')
}

export function formatDate(value?: string | null, year = false) {
  if (!value) return ''
  const date = new Date(value.length === 10 ? value + 'T12:00:00Z' : value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) })
}

const statusLabels: Record<string, string> = { live: 'Live', scheduled: 'Upcoming', completed: 'Final', postponed: 'Postponed', cancelled: 'Cancelled', abandoned: 'Abandoned' }

export function MatchCard({ match, teams, featured = false, compact = false, detail = false, live, updatedAt, delayed }: {
  match: Fixture; teams: Team[]; featured?: boolean; compact?: boolean; detail?: boolean
  live?: LiveMatch; updatedAt?: number; delayed?: boolean
}) {
  const { width, fontScale } = useWindowDimensions()
  const stacked = fontScale > 1.35 || width < 350
  const teamsForMatch = [match.home_team_id, match.away_team_id]
  const league = match.season?.league?.name
  const title = match.title && league && !match.title.includes(league) ? league + ' · ' + match.title : league || match.title || 'NPL Cricket'
  const winner = match.result?.winning_team_id
  const matchStatus = live?.status || match.status
  const finished = matchStatus === 'completed'
  const playing = matchStatus === 'live'
  const statusLabel = statusLabels[matchStatus || '']
  const date = formatDate(match.match_date, detail)
  const time = matchStatus === 'scheduled' && match.start_time ? new Date(match.start_time) : null
  const start = time && Number.isFinite(time.getTime())
    ? time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Harare' }) + ' CAT'
    : undefined
  const innings = playing ? live?.summaries ?? [] : []
  const current = innings.find(value => value.innings === live?.current_innings) ?? innings.at(-1)
  const first = innings.find(value => value.innings === 1)
  const chase = current?.innings === 2 && current.wickets < 10 && current.legal_balls !== undefined && (first || live?.revised_target_runs != null)
    ? chaseEquation(live?.revised_target_runs ?? ((first?.runs ?? 0) + 1), current.runs, current.legal_balls, live?.match_overs ?? match.match_overs)
    : undefined
  const outcome = winner && finished
    ? shortTeamName(matchName(match, teams, winner)) + ' ' + (match.result?.margin_text?.replace(/^Won\b/, 'won') || 'won')
    : finished ? match.result?.margin_text || 'Match completed'
      : playing ? chase || (current ? 'Innings ' + current.innings : 'Waiting for the first ball')
        : [start, match.venue].filter(Boolean).join(' · ') || 'Venue to be confirmed'

  const rows = teamsForMatch.map(id => {
    const name = matchName(match, teams, id)
    const club = teams.find(team => team.id === id)
    const scored = innings.find(value => value.batting_team_id === id)
    const score = scored ? { runs: scored.runs + '/' + scored.wickets, overs: scored.overs_label } : teamScore(match.result?.score_summary, name)
    const label = teamScoreLabel(name, finished || playing ? score : undefined)
    return { name, club, score, label }
  })
  const content = <View style={[s.card, compact && s.compact, featured && s.featured]}>
    <View style={[s.context, stacked && s.vertical]}>
      <View style={[s.stageGroup, !stacked && s.fill]}>
        <Text style={[s.stage, featured && s.featuredAccent]}>{title}</Text>
        {date ? <Text style={[s.date, featured && s.featuredAccent]}>{date}</Text> : null}
      </View>
      {statusLabel ? <View style={[s.status, !stacked && s.narrow]}>
        {playing ? <View style={[s.liveDot, featured && s.featuredDot]} /> : null}
        <Text style={[s.statusLabel, playing && s.liveLabel, featured && s.featuredLabel]}>{statusLabel}</Text>
      </View> : null}
    </View>
    {rows.map(({ name, club, score, label }, side) =>
      <View key={side} accessible={detail} accessibilityLabel={detail ? label : undefined} style={[s.teamRow, stacked && s.vertical]}>
        <View style={[s.teamRow, !stacked && s.fill]}>
          {!stacked ? <TeamEmblem name={name} uri={club?.logo_url} size={compact ? 30 : 36} /> : null}
          <Text style={[s.team, featured && s.featuredText]}>{shortTeamName(name)}</Text>
        </View>
        {finished || playing ? <View style={stacked ? s.stackedScore : [s.figures, s.narrow]}>
          <Text style={[s.score, compact && s.compactScore, featured && s.featuredText]}>{score.runs}</Text>
          {score.overs ? <Text style={[s.overs, featured && s.featuredAccent]}>{score.overs.replace(/\s+overs?$/i, '')} overs</Text> : null}
        </View> : null}
      </View>
    )}
    <View style={[s.footer, featured && s.featuredFooter]}><Text style={[s.outcome, featured && s.featuredText]}>{outcome}</Text>
      {compact && !detail ? <Text style={s.arrow} accessible={false}>›</Text> : null}</View>
    {playing && !detail ? <>
      {current?.last_six?.length ? <View style={s.balls}>
        <Text style={[s.date, featured && s.featuredAccent]}>Last {current.last_six.length}</Text>
        {current.last_six.map((ball, index) => <Text key={index}
          style={[s.ball, ball === 'W' && s.wicket]}>{ball}</Text>)}
      </View> : null}
      {delayed || updatedAt ? <Text style={[s.date, featured && s.featuredAccent]}>
        {delayed ? 'Updates delayed' : 'Updated ' + new Date(updatedAt!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </Text> : null}
    </> : null}
    {!detail && !compact ? <Text style={[s.action, featured && s.featuredAction]}>{finished ? 'Open scorecard' : 'Open match centre'} →</Text> : null}
  </View>
  if (detail) return content
  return <SiteLink path={'/matches/' + match.id} section={finished ? 'scorecard' : undefined} asChild push>
    <TouchableOpacity accessibilityRole="link" accessibilityLabel={[
      title, statusLabel, date, ...rows.map(row => row.label), outcome, playing && delayed && 'Updates delayed',
      finished ? 'Open scorecard' : 'Open match centre',
    ].filter(Boolean).join('. ')}>
      {content}
    </TouchableOpacity>
  </SiteLink>
}

const s = StyleSheet.create({
  card: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, gap: 9 },
  compact: { paddingTop: 0, gap: 7 },
  featured: { backgroundColor: colors.maroon, borderBottomWidth: 0, padding: 16, gap: 10 },
  featuredText: { color: colors.surface },
  featuredAccent: { color: '#f7d9c4' },
  featuredAction: { color: colors.goldLight },
  context: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  stageGroup: { gap: 2 },
  fill: { flex: 1 },
  vertical: { flexDirection: 'column', alignItems: 'stretch', gap: 4 },
  narrow: { maxWidth: '45%' },
  stackedScore: { flexDirection: 'row', alignItems: 'baseline', gap: 9, flexWrap: 'wrap' },
  stage: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  date: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  status: { flexDirection: 'row', flexShrink: 1, alignItems: 'center', gap: 5 },
  statusLabel: { fontSize: 13, fontWeight: '800', color: colors.maroon, flexShrink: 1 },
  liveLabel: { color: colors.danger },
  featuredLabel: { color: colors.goldLight },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.danger },
  featuredDot: { backgroundColor: colors.goldLight },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  team: { flex: 1, fontSize: 15, color: colors.ink, fontWeight: '700' },
  figures: { alignItems: 'flex-end', flexShrink: 1 },
  overs: { fontSize: 11, color: colors.muted, fontVariant: ['tabular-nums'] },
  score: { fontSize: 23, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  compactScore: { fontSize: 19 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 9 },
  featuredFooter: { borderTopColor: '#a07078' },
  outcome: { flex: 1, fontSize: 14, color: colors.maroon, fontWeight: '700' },
  arrow: { color: colors.accent, fontSize: 19 },
  action: { color: colors.accent, fontWeight: '800', fontSize: 15, paddingTop: 6 },
  balls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
  ball: { minWidth: 25, textAlign: 'center', paddingVertical: 4, paddingHorizontal: 4, backgroundColor: colors.brandTint, color: colors.ink, borderRadius: 6, overflow: 'hidden', fontWeight: '700', fontSize: 11 },
  wicket: { backgroundColor: '#fce5e1', color: colors.danger },
})
