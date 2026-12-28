import { useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native'
import { Link, router, useLocalSearchParams } from 'expo-router'
import { colors } from '../theme'
import { ui } from '../components/native-ui'
import { divisionLabel, filterClubs, loadClubs, type Division } from '../lib/team-data'
import { useTeamResource } from '../lib/use-team-resource'
import { BackLink, ResourceState, TeamEmblem } from '../components/team-ui'
const divisions: Division[] = ['mens', 'women', 'youth']
export default function TeamsScreen() {
  const params = useLocalSearchParams<{ division?: string; from?: string }>()
  const division = divisions.includes(params.division as Division) ? params.division as Division : 'mens'
  const [query, setQuery] = useState('')
  const { data, loading, error, refresh } = useTeamResource('clubs-v1', loadClubs)
  const clubs = useMemo(() => filterClubs(data || [], division, query), [data, division, query])
  return <FlatList style={s.page} contentContainerStyle={s.content} data={clubs} keyExtractor={club => String(club.id)} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void refresh()} />}
    ListHeaderComponent={<View style={s.head}>
      <BackLink label={params.from === 'Home' ? 'Home' : 'My NPL'} />
      <Text accessibilityRole="header" style={s.title}>Teams</Text>
      <View style={s.segments}>{divisions.map(value => <Pressable key={value} accessibilityRole="button" accessibilityLabel={`${divisionLabel(value)} teams`} accessibilityState={{ selected: division === value }} onPress={() => router.setParams({ division: value })} style={[ui.filter, division === value && ui.currentFilter]}><Text style={[ui.rowTitle, division === value && ui.currentLabel]}>{divisionLabel(value)}</Text></Pressable>)}</View>
      <View style={s.search}><TextInput value={query} onChangeText={setQuery} placeholder="Search teams or home grounds" placeholderTextColor={colors.muted} accessibilityLabel="Search teams or home grounds" autoCorrect={false} returnKeyType="search" style={s.input} />{query ? <Pressable accessibilityRole="button" accessibilityLabel="Clear team search" onPress={() => setQuery('')} style={s.clear}><Text style={s.clearText}>×</Text></Pressable> : null}</View>
      {error ? <ResourceState error={data ? 'Could not refresh. Showing saved teams. Pull down to retry.' : error} retry={() => void refresh()} /> : null}
    </View>}
    renderItem={({ item }) => {
      const ground = item.home_ground_name || item.home_ground || item.home_ground_location
      return <Link href={{ pathname: '/account/team/[slug]', params: { slug: item.slug } }} asChild>
        <Pressable accessibilityRole="link" accessibilityLabel={[item.name, ground, 'Club profile'].filter(Boolean).join(', ')} style={s.team}>
          <TeamEmblem name={item.name} uri={item.logo_url} size={40} />
          <View style={s.details}>
            <Text style={s.name}>{item.name.replace(/ Cricket Club$/i, '')}</Text>
            {ground ? <Text style={ui.muted}>{ground}</Text> : null}
          </View>
          <Text accessible={false} style={s.arrow}>›</Text>
        </Pressable>
      </Link>
    }}
    ListEmptyComponent={<ResourceState loading={loading && !data} empty={!error ? query ? 'No teams match your search. Try another name or clear the search.' : `No ${divisionLabel(division).toLowerCase()} teams are published yet.` : undefined} retry={() => void refresh()} />}
/>
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 18, paddingBottom: 86 },
  head: { gap: 10, paddingBottom: 14 },
  title: { fontSize: 27, fontWeight: '800', color: colors.ink },
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  search: { flexDirection: 'row', borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.surface },
  input: { flex: 1, padding: 12, minHeight: 44, color: colors.ink, fontSize: 14 },
  clear: { width: 44, justifyContent: 'center', alignItems: 'center' },
  clearText: { color: colors.muted, fontSize: 24 },
  team: { flexDirection: 'row', alignItems: 'center', minHeight: 68, gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  details: { flex: 1, gap: 3 },
  name: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  arrow: { color: colors.accent, fontSize: 22 },
})
