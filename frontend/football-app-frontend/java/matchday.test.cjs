const test = require('node:test')
const assert = require('node:assert/strict')
const {scores, standings} = require('../lib/matchday.js')

function schedule(state, name) {
  const competitions = [{
    date: '2026-12-18T10:00Z', status: {clock: 2720, type: {state, name}},
    competitors: ['away','home'].map((homeAway, i) => ({
      homeAway, score: String(i), team: {id: String(i), displayName: homeAway}
    }))
  }]
  const json = JSON.stringify({events: [{}, {id: '34', competitions}]})
  return JSON.parse(scores(json, 'Premier League', 'PL'))[0]
}

test('No invented goals before kickoff or after a postponement', () => {
  for (const m of [schedule('pre','STATUS_SCHEDULED'), schedule('post','STATUS_POSTPONED')])
    assert.deepEqual(m.score.fullTime, {home:null,away:null})
})
test('Side order, real zero, clock and status', () => {
  const m = schedule('in','STATUS_IN_PROGRESS')
  assert.equal(m.id,'PL-34')
  assert.equal(m.minute,45)
  assert.equal(m.homeTeam.name,'home')
  assert.deepEqual(m.score.fullTime, {home:1,away:0})
  assert.equal(schedule('in','STATUS_HALFTIME').status,'PAUSED')
  assert.equal(schedule('post','STATUS_FULL_TIME').status,'FINISHED')
})
test('Invalid schedules differ from empty schedules', () => {
  assert.throws(() => scores('{"events":[{}]}', 'League', 'L'))
  assert.equal(scores('{"events":[]}', 'League', 'L'), '[]')
})
test('Standings use stat names, not array position', () => {
  const entries = [{team:{displayName:'Example'},stats:[{name:'points',value:7},{name:'rank',value:3}]}]
  const [row] = JSON.parse(standings(JSON.stringify({children:[{standings:{entries}}]})))
  assert.equal(row.position,3)
  assert.equal(row.points,7)
})
