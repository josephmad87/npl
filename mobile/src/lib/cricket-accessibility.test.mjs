import assert from 'node:assert/strict'
import test from 'node:test'
import { teamScoreLabel, statHeadings, statsLabel } from './cricket-accessibility.ts'

test('team announcements read runs, wickets and the balls in an incomplete over together', () => {
  assert.equal(teamScoreLabel('Gladiators', { runs: '158/3', overs: '18.2' }),
    'Gladiators, 158 runs, 3 wickets, in 18 overs and 2 balls')
  assert.equal(teamScoreLabel('Club', { runs: '1/1', overs: '0.1' }), 'Club, 1 run, 1 wicket, in 1 ball')
  assert.equal(teamScoreLabel('Club', { runs: '0/0', overs: '0.0' }), 'Club, 0 runs, 0 wickets, in 0 overs')
  assert.equal(teamScoreLabel('Club', { runs: '125', overs: '20.0 overs' }), 'Club, 125 runs, in 20 overs')
})

test('no scores are invented for fixtures or missing results', () => {
  assert.equal(teamScoreLabel('Club'), 'Club')
  assert.equal(teamScoreLabel('Club', { runs: '—', overs: '' }), 'Club, score unavailable')
})

test('short headings represent different cricket statistics in each table', () => {
  assert.deepEqual(statHeadings(['Team', 'W', 'Pts', 'NRR']), ['Won', 'Points', 'Net run rate'])
  assert.deepEqual(statHeadings(['Bowler', 'W', 'O', 'M', 'Mdns']), ['Wickets', 'Overs', 'Matches', 'Maidens'])
  assert.deepEqual(statHeadings(['Other', 'W', 'M']), ['W', 'M'])
  const figures = statHeadings(['Bowler', 'O', 'M', 'R', 'W', 'Econ'])
  assert.equal(statsLabel(figures, ['Bowler name', '3.5', '0', '12', '2', '3.13']),
    'Bowler name, 3 overs and 5 balls, Maidens 0, Runs conceded 12, Wickets 2, Economy rate 3.13')
  const batting = statHeadings(['Batter', 'R', 'B', 'SR'])
  assert.equal(statsLabel(batting, ['A', '0', '0', '—'], 'Not out'),
    'A, Not out, Runs 0, Balls faced 0, Strike rate unavailable')
})

test('dismissal shorthand is read as cricket terminology only in batting rows', () => {
  const headings = statHeadings(['Batter', 'R', 'B'])
  assert.equal(statsLabel(headings, ['A', '2', '7'], 'c & b Bowler'),
    'A, caught and bowled by Bowler, Runs 2, Balls faced 7')
  assert.equal(statsLabel(headings, ['A', '2', '7'], 'c Fielder b Bowler'),
    'A, caught by Fielder bowled by Bowler, Runs 2, Balls faced 7')
  assert.equal(statsLabel(['Played'], ['Club', '1'], 'c Fielder'), 'Club, c Fielder, Played 1')
})
