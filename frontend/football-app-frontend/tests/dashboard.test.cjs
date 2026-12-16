const test = require('node:test')
const assert = require('node:assert/strict')
const origin = process.env.FOOTBUZZ_URL || 'http://127.0.0.1:3271'
async function get(path) {
  const response = await fetch(origin+path,{signal:AbortSignal.timeout(18000)})
  assert.equal(response.status,200,path)
  return response.json()
}

test('historical calendar and match centre',async()=>{
  const groups = await get('/api/calendar/20261212')
  const match = groups['Premier League'].find(m=>m.id==='PL-401879206')
  assert.equal(match.status,'FINISHED')
  const details = await get('/api/scores/'+match.id)
  assert.equal(details.homeTeam.id,match.homeTeam.id)
  assert.deepEqual(details.score,match.score)
  assert.ok(details.events.length)
  assert.equal(details.lineups.home.players.filter(p=>p.starter).length,11)
  assert.ok(details.stats.home.totalShots)
  assert.equal((await fetch(origin+'/api/calendar/20260231')).status,404)
})

test('team search and schedule',async()=>{
  const teams = await get('/api/teams?q=Arsenal')
  const club = teams.find(t=>t.name==='Arsenal')
  assert.equal(club.id,'359')
  const games = await get('/api/teams/'+club.id)
  assert.equal(games.team.name,'Arsenal')
  assert.ok(games.recent.length)
  for(const m of games.recent.concat(games.upcoming)) assert.ok([m.homeTeam.id,m.awayTeam.id].includes(club.id))
})

test('two comparable player profiles',async()=>{
  const players = await Promise.all(['Messi','Haaland'].map(async name=>{
    const search = await get('/api/players/searchPlayers?q='+name)
    const {response} = await get('/api/players/playerDetails/'+search.players[0].player_id)
    return response
  }))
  for(const p of players) assert.ok(p.stats.some(s=>s.key==='totalGoals' && s.value))
})

test('stories and video links',async()=>{
  const news = await get('/api/news/players/news')
  assert.ok(news.some(a=>!a.video && a.headingImage))
  assert.ok(news.every(a=>a.url.startsWith('https://www.espn.com/')))
  console.log('Stories',news.length,'Transfers',news.filter(a=>a.transfer).length,'Videos',news.filter(a=>a.video).length)
})

test('install assets and offline document',async()=>{
  const manifest = await get('/manifest.webmanifest')
  assert.equal(manifest.display,'standalone')
  for(const asset of ['/sw.js','/offline.html',...manifest.icons.map(i=>i.src)]) {
    const response = await fetch(origin+asset)
    assert.ok(response.ok)
    if(asset.endsWith('.png')) assert.equal(response.headers.get('content-type'),'image/png')
  }
})
