import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
const rows=Array.from({length:260},(_,i)=>({
  match_id:1000-i,hero_id:1+i%4,player_slot:0,radiant_win:i%2===0,
  lobby_type:i%4===0?7:0,game_mode:i%3===0?23:22,
  start_time:Math.floor(Date.now()/1000)-i*86400,lane_role:1+i%4,patch:1+i%2
}));
function makeContext(){
  const elements=new Map();
  const element=s=>{
    if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',dataset:{},classList:{toggle(){}},setAttribute(){},addEventListener(){}});
    return elements.get(s);
  };
  const context=vm.createContext({
    document:{querySelector:element,querySelectorAll:()=>[],addEventListener(){},documentElement:{}},
    localStorage:{getItem:()=>null,setItem(){}},window:{},location:{protocol:'http:'},
    URL,URLSearchParams,AbortController,AbortSignal,
    fetch:async input=>{
      const url=new URL(input), path=url.pathname;
      let data={};
      if(path.includes('/players/')){
        const selected=rows.filter(m=>
          (!url.searchParams.has('lobby_type')||m.lobby_type===Number(url.searchParams.get('lobby_type')))&&
          (!url.searchParams.has('game_mode')||m.game_mode===Number(url.searchParams.get('game_mode')))&&
          (!url.searchParams.has('hero_id')||m.hero_id===Number(url.searchParams.get('hero_id')))&&
          (!url.searchParams.has('lane_role')||m.lane_role===Number(url.searchParams.get('lane_role')))&&
          (!url.searchParams.has('patch')||m.patch===Number(url.searchParams.get('patch')))&&
          (!url.searchParams.has('win')||m.radiant_win===(url.searchParams.get('win')==='1'))&&
          (!url.searchParams.has('date')||m.start_time>=Date.now()/1000-Number(url.searchParams.get('date'))*86400));
        if(path.endsWith('/wl'))data={win:selected.filter(m=>m.radiant_win).length,lose:selected.filter(m=>!m.radiant_win).length};
        if(path.endsWith('/heroes'))data=[1,2,3,4].map(id=>({
          hero_id:id,games:selected.filter(m=>m.hero_id===id).length,
          win:selected.filter(m=>m.hero_id===id&&m.radiant_win).length
        })).filter(h=>h.games);
        if(path.endsWith('/matches')){
          assert.ok(url.searchParams.getAll('project').includes('hero_damage'));
          assert.ok(url.searchParams.getAll('project').includes('hero_id'));
          const offset=Number(url.searchParams.get('offset')||0);data=selected.slice(offset,offset+100);
        }
      }
      return {ok:true,json:async()=>data};
    }
  });
  vm.runInContext(source,context);
  return expression=>vm.runInContext(expression,context);
}
test('mode totals and paginated history agree for every combination',async()=>{
  const run=makeContext();
  for(const modes of [{turbo:false,other:false},{turbo:true,other:false},{turbo:false,other:true},{turbo:true,other:true}]){
    const expected=rows.filter(m=>m.lobby_type===7||(m.game_mode===23?modes.turbo:modes.other));
    const stats=await run('modeStats("123",'+JSON.stringify(modes)+')');
    assert.equal(stats.wl.win,expected.filter(m=>m.radiant_win).length);
    assert.equal(stats.wl.lose,expected.filter(m=>!m.radiant_win).length);
    assert.equal(stats.heroes.reduce((n,h)=>n+h.games,0),expected.length);
    let offset=0,more=true,ids=[];
    while(more){
      const page=await run('historyPage("123",'+JSON.stringify(modes)+','+offset+')');
      ids.push(...page.matches.map(m=>m.match_id));offset=page.offset;more=page.more;
    }
    assert.deepEqual(ids,expected.map(m=>m.match_id));
  }
});
test('filtered totals and pages cover the same history for each mode combination',async()=>{
  const run=makeContext();
  for(const modes of [{turbo:false,other:false},{turbo:true,other:false},{turbo:false,other:true},{turbo:true,other:true}]){
    for(const filters of [{period:'7'},{period:'365',hero:'1'},{period:'90',outcome:'loss',role:'2'},{mode:'23'},{mode:'22',outcome:'win'}]){
      const expected=rows.filter(m=>(m.lobby_type===7||(m.game_mode===23?modes.turbo:modes.other))&&
        (!filters.period||m.start_time>=Date.now()/1000-Number(filters.period)*86400)&&
        (!filters.hero||m.hero_id===Number(filters.hero))&&(!filters.role||m.lane_role===Number(filters.role))&&
        (!filters.mode||m.game_mode===Number(filters.mode))&&(!filters.outcome||m.radiant_win===(filters.outcome==='win')));
      const args='"123",'+JSON.stringify(modes)+',';
      const wl=await run('filteredWinLoss('+args+JSON.stringify(filters)+')');
      assert.equal(wl.win,expected.filter(m=>m.radiant_win).length);
      assert.equal(wl.lose,expected.filter(m=>!m.radiant_win).length);
      let offset=0,more=true,ids=[];
      while(more){
        const page=await run('historyPage('+args+offset+',undefined,'+JSON.stringify(filters)+')');
        ids.push(...page.matches.map(m=>m.match_id));offset=page.offset;more=page.more;
      }
      assert.deepEqual(ids,expected.map(m=>m.match_id));
    }
  }
});
test('match rows and hero damage handle missing data',()=>{
  const run=makeContext();
  assert.equal(run("damageText(null)"),'—');
  run("state.matches=[{hero_id:1,hero_damage:100},{hero_id:1,hero_damage:300},{hero_id:1},{hero_id:2,hero_damage:0}]");
  assert.equal(run("heroDamageSample(1).average"),200);
  assert.equal(run("heroDamageSample(1).count"),2);
  assert.equal(run("heroDamageSample(2).average"),0);
  assert.equal(run("heroDamageSample(3).average"),null);
  assert.match(run("matchTable([{match_id:123,hero_id:1,player_slot:0,radiant_win:true}],false)"),/data-match-row="123" tabindex="0"/);
  assert.match(run("detailBody({duration:600,players:[{hero_id:1,player_slot:0,hero_damage:1234}]})"),/Урон героям/);
  assert.doesNotMatch(run("detailBody({duration:600,players:[{hero_id:1,player_slot:0}]})"),/Получено урона/);
});
test('hero sorting supports each column and keeps missing samples last',()=>{
  const run=makeContext();
  run("state.heroStats=[{hero_id:1,games:4,win:1},{hero_id:2,games:2,win:2},{hero_id:3,games:1,win:0}];state.matches=[{hero_id:1,kills:2,deaths:1,assists:0,hero_damage:100},{hero_id:2,kills:4,deaths:1,assists:0,hero_damage:300}]");
  for(const [key,direction,expected] of [
    ['games','desc','1,2,3'],['wins','desc','2,1,3'],['rate','asc','3,1,2'],
    ['kda','desc','2,1,3'],['damage','desc','2,1,3'],['damage','asc','1,2,3']
  ]){
    run('heroSort='+JSON.stringify({key,direction}));
    assert.equal(run("sortedHeroes().map(h=>h.hero_id).join(',')"),expected);
  }
  run("heroSort={key:'hero',direction:'asc'};state.heroStats=[{hero_id:8},{hero_id:1},{hero_id:5}]");
  assert.equal(run("sortedHeroes().map(h=>hero(h.hero_id).name).join(',')"),'Anti-Mage,Crystal Maiden,Juggernaut');
  assert.match(run("heroesView()"),/aria-sort="ascending"/);
  assert.match(run("matchesView()"),/За всё время/);
});
test('rank medals match the tier and handle unknown ranks',()=>{
  const run=makeContext();
  assert.match(run('rankIcon(53)'),/rank_icon_5\.png/);
  assert.match(run('rankIcon(53)'),/★ 3/);
  assert.match(run('rankIcon(80)'),/rank_icon_8\.png/);
  assert.equal(run('rankIcon(null)'),'');
});
test('hero averages and sorting handle zero and missing statistics',()=>{
  const run=makeContext();
  run("state.heroStats=[{hero_id:1,games:2,win:1},{hero_id:5,games:1,win:1},{hero_id:8,games:1,win:0}];state.matches=[{hero_id:1,gold_per_min:400,xp_per_min:600,kills:2,deaths:0,assists:4},{hero_id:1,gold_per_min:600,xp_per_min:800,kills:4,deaths:2,assists:6},{hero_id:5,gold_per_min:0,kills:0,deaths:1,assists:0}]");
  assert.equal(run("heroAverages(1).gpm"),500);
  assert.equal(run("heroAverages(1).xpm"),700);
  assert.equal(run("heroAverages(1).kills"),3);
  assert.equal(run("heroAverages(1).deaths"),1);
  assert.equal(run("heroAverages(1).assists"),5);
  assert.equal(run("heroAverages(5).gpm"),0);
  assert.equal(run("heroAverages(5).xpm"),null);
  run("heroSort={key:'gpm',direction:'desc'}");
  assert.equal(run("sortedHeroes().map(h=>h.hero_id).join(',')"),'1,5,8');
  assert.match(run("heroesView()"),/data-tooltip="Среднее золото в минуту"/);
  assert.match(run("heroesView()"),/data-sort="assists"/);
});
test('known Steam profile links work on static hosting',async()=>{
  const run=makeContext();
  run("location.hostname='tananyan.github.io'");
  const vanity=run("vanityFromUrl('https://steamcommunity.com/id/boriska24/')");
  assert.equal(vanity,'boriska24');
  assert.equal(await run('resolveVanity('+JSON.stringify(vanity)+')'),'188496558');
  assert.equal(await run("resolveVanity('BORISKA24')"),'188496558');
  await assert.rejects(run("resolveVanity('another-profile')"),/staticResolverMissing/);
});

test('starting a new search clears the previous profile',()=>{
  const run=makeContext();
  run("state.loaded=true;state.profile={account_id:'123'};state.matches=[{match_id:1}];state.heroStats=[{}];state.wl={win:3};state.filters={period:'30'};hidePreviousProfile()");
  assert.equal(run('state.loaded'),false);
  assert.equal(run('state.profile'),null);
  assert.equal(run('state.matches.length+state.heroStats.length'),0);
  assert.equal(run('Object.keys(state.filters).length'),0);
});
