// In cricket, 18.2 means eighteen completed overs and two legal balls.
function quantity(count: string, unit: string) {
  return count + ' ' + unit + (count === '1' ? '' : 's')
}

function oversLabel(raw: string) {
  const value = raw.trim().replace(/\s+overs?$/i, '')
  const match = /^(\d+)(?:\.([0-5]))?$/.exec(value)
  if (!match) return raw
  const [, overs, balls] = match
  if (!balls || balls === '0') return quantity(overs, 'over')
  return overs === '0' ? quantity(balls, 'ball') : quantity(overs, 'over') + ' and ' + quantity(balls, 'ball')
}

export function teamScoreLabel(team: string, score?: { runs: string; overs: string }) {
  if (!score) return team
  const match = /^(\d+)(?:\/(\d+))?$/.exec(score.runs)
  if (!match) return team + ', score unavailable'
  const [, runs, wickets] = match
  return [
    team, quantity(runs, 'run'), wickets && quantity(wickets, 'wicket'),
    score.overs && 'in ' + oversLabel(score.overs),
  ].filter(Boolean).join(', ')
}

// The same heading can represent different stats depending on the table.
const batting: Record<string, string> = {
  R: 'Runs', B: 'Balls faced', '4s': 'Fours', '6s': 'Sixes', SR: 'Strike rate', M: 'Matches',
  I: 'Innings', HS: 'High score', Avg: 'Average', '50s': 'Fifties', '100s': 'Centuries',
}
const bowling: Record<string, string> = {
  W: 'Wickets', R: 'Runs conceded', O: 'Overs', M: 'Maidens', Econ: 'Economy rate',
  SR: 'Strike rate', Mdns: 'Maidens', Ct: 'Catches', St: 'Stumpings',
}
const standings: Record<string, string> = {
  P: 'Played', W: 'Won', L: 'Lost', T: 'Tied', NR: 'No result', BP: 'Bonus points',
  Pts: 'Points', NRR: 'Net run rate',
}

export function statHeadings(columns: string[]) {
  const [title] = columns
  const dictionary = title === 'Batter' ? batting : title === 'Bowler' ? bowling
    : title === 'Team' || title === 'Season' ? standings : undefined
  return columns.slice(1).map(key => {
    if (key === 'M' && title === 'Bowler' && columns.includes('Mdns')) return 'Matches'
    return dictionary && Object.prototype.hasOwnProperty.call(dictionary, key) ? dictionary[key] : key
  })
}

export function statsLabel(headings: string[], cells: string[], detail?: string) {
  const description = headings.includes('Balls faced')
    ? detail?.replace(/^c & b /, 'caught and bowled by ').replace(/^c /, 'caught by ')
      .replace(/^st /, 'stumped by ').replace(/^lbw\b/i, 'leg before wicket').replace(/(^| )b /, '$1bowled by ')
    : detail
  return [cells[0], description, ...headings.map((heading, i) => {
    const value = cells[i + 1]
    if (!value || value === '—') return heading + ' unavailable'
    if (heading === 'Overs') return oversLabel(value)
    return heading + ' ' + value
  })].filter(Boolean).join(', ')
}
