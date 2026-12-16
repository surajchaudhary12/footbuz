// Run against a running production build with node --test tests/player-search.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const origin = process.env.FOOTBUZZ_URL || 'http://127.0.0.1:3271'
async function get(path) {
  const res = await fetch(origin + '/api/players/' + path, {signal: AbortSignal.timeout(15000)})
  assert.equal(res.status, 200, path)
  return res.json()
}

for (const [query, expected] of [
  ['Messi', 'Lionel Messi'], ['Cristiano Ronaldo', 'Cristiano Ronaldo'],
  [' Mbappe ', 'Kylian Mbappé'], ['Haaland', 'Erling Haaland']
]) {
  test('search ' + query, async () => {
    const {players} = await get('searchPlayers?q=' + encodeURIComponent(query))
    const player = players.find(p => p.name === expected)
    assert.ok(player?.player_id, expected)
    if (query === 'Messi') {
      const {response} = await get('playerDetails/' + player.player_id)
      assert.equal(response.name, expected)
      assert.ok(response.photo_url)
      assert.ok(response.league)
      const {matches} = await get('playerMatches/' + player.player_id + '?limit=5')
      assert.ok(Array.isArray(matches) && matches.length <= 5)
      for (const match of matches) assert.ok(match.homeTeam && match.awayTeam)
    }
  })
}

test('unknown player returns an empty list', async () => {
  assert.deepEqual((await get('searchPlayers?q=zzzznotaplayer')).players, [])
})
