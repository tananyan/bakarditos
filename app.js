const $ = s => document.querySelector(s);
const api = 'https://api.opendota.com/api';
const cdn = 'https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react';
const words = {
  ru:{overview:'Обзор',matches:'Матчи',heroes:'Герои',title:'Панель игрока',subtitle:'Статистика и история ваших игр в Dota 2',input:'Профиль Steam',load:'Загрузить',live:'Профиль',rank:'Ранг',unknown:'Неизвестен',winrate:'Винрейт',wins:'Победы',losses:'Поражения',games:'Матчи',kda:'Средний КДА',sample:'По загруженным матчам',recent:'Последние матчи',recentSub:'Недавние игры игрока',all:'Все матчи',hero:'Герой',result:'Результат',score:'У / С / П',items:'Предметы',date:'Дата',win:'Победа',loss:'Поражение',detail:'Детали',history:'История матчей',filter:'Фильтры по загруженной истории',period:'Период',any:'Все',days:'дн.',role:'Линия',safe:'Лёгкая',mid:'Центр',off:'Сложная',jungle:'Лес',mode:'Режим',patch:'Патч',resultFilter:'Исход',loadMore:'Загрузить ещё',heroStats:'Статистика героев',heroSub:'Результаты по каждому герою',played:'Игр',loading:'Загружаем данные…',badId:'Введите числовой Steam ID или ссылку вида steamcommunity.com/profiles/ID. Для ссылки /id/ нужен числовой ID из профиля.',failed:'Не удалось загрузить данные. Проверьте соединение и попробуйте снова.',private:'История недоступна или профиль закрыт. Проверьте настройки публичной истории матчей Dota 2.',empty:'Нет матчей по выбранным фильтрам.',close:'Закрыть',radiant:'Radiant',dire:'Dire',detailError:'Данные матча недоступны.',source:'Статистика Dota 2',unknownHero:'Неизвестный герой',loaded:'Загружено матчей',allTime:'По доступной истории',reset:'Сбросить',noItems:'Нет данных',allModes:'Все режимы',allRoles:'Все линии',allPatches:'Все патчи'},
  en:{overview:'Overview',matches:'Matches',heroes:'Heroes',title:'Player dashboard',subtitle:'Your Dota 2 statistics and match history',input:'Steam profile',load:'Load',live:'Profile',rank:'Rank',unknown:'Unknown',winrate:'Win rate',wins:'Wins',losses:'Losses',games:'Matches',kda:'Average KDA',sample:'Loaded matches',recent:'Recent matches',recentSub:'Latest player games',all:'All matches',hero:'Hero',result:'Result',score:'K / D / A',items:'Items',date:'Date',win:'Win',loss:'Loss',detail:'Details',history:'Match history',filter:'Filters on loaded history',period:'Period',any:'All',days:'days',role:'Lane',safe:'Safe lane',mid:'Mid lane',off:'Off lane',jungle:'Jungle',mode:'Mode',patch:'Patch',resultFilter:'Outcome',loadMore:'Load more',heroStats:'Hero statistics',heroSub:'Results by hero',played:'Games',loading:'Loading data…',badId:'Enter a numeric Steam ID or a steamcommunity.com/profiles/ID URL. Vanity URLs require a numeric ID from the profile.',failed:'Could not load data. Check your connection and try again.',private:'History is unavailable or the profile is private. Check public Dota match history settings.',empty:'No matches match these filters.',close:'Close',radiant:'Radiant',dire:'Dire',detailError:'Match data is unavailable.',source:'Dota 2 statistics',unknownHero:'Unknown hero',loaded:'Matches loaded',allTime:'Available history',reset:'Reset',noItems:'No data',allModes:'All modes',allRoles:'All lanes',allPatches:'All patches'}
};
const seedHeroes = [
  [10,'Morphling','morphling'],[11,'Shadow Fiend','nevermore'],[14,'Pudge','pudge'],
  [74,'Invoker','invoker'],[44,'Phantom Assassin','phantom_assassin'],[8,'Juggernaut','juggernaut'],
  [1,'Anti-Mage','antimage'],[54,'Ursa','ursa'],[20,'Vengeful Spirit','vengefulspirit'],[5,'Crystal Maiden','crystal_maiden']
];
let heroMap = Object.fromEntries(seedHeroes.map(([id,name,icon])=>[id,{id,name,icon}]));
let itemMap = Object.fromEntries([[36,'Magic Wand','magic_wand'],[48,'Power Treads','power_treads'],[63,'Black King Bar','black_king_bar'],[138,'Satanic','satanic'],[116,'Desolator','desolator'],[135,'Blink Dagger','blink']].map(([id,name,icon])=>[id,{name,icon}]));
let patchList = [];
const state = {lang:localStorage.getItem('bakarditos-lang')==='en'?'en':'ru',tab:'overview',loaded:false,profile:null,wl:null,matches:[],heroStats:[],offset:0,more:false,filters:{},busy:false,modes:{turbo:false,other:false}};
let heroSort={key:'games',direction:'desc'};
let appliedModes={...state.modes};
let filterController;
function hasMatchFilters(){return Object.values(state.filters).some(Boolean);}
function clearFilterData(){
 filterController?.abort();filterController=null;
 state.filterMatches=[];state.filterWl=null;state.filterOffset=0;state.filterMore=false;state.filterBusy=false;
}
Object.assign(words.ru,{filter:'Фильтры по истории матчей',filteredScope:'По выбранным фильтрам',allPeriod:'За всё время'});
Object.assign(words.en,{filter:'Match history filters',filteredScope:'Selected filters',allPeriod:'All time'});
Object.assign(words.ru,{searchTitle:'Найденные профили',searchHint:'Выберите свой профиль. Имя ссылки может отличаться от имени игрока.',noSearch:'Профили не найдены. Попробуйте имя игрока или числовой Steam ID.',duration:'Длительность',player:'Игрок'});
Object.assign(words.en,{searchTitle:'Matching profiles',searchHint:'Select your profile. A vanity URL may differ from the player name.',noSearch:'No profiles found. Try a player name or numeric Steam ID.',duration:'Duration',player:'Player'});
Object.assign(words.ru,{badId:'Введите Steam ID или ссылку на профиль Steam.',resolverMissing:'Для обработки ссылки запустите сайт через сервер командой node server.mjs.',resolverFailed:'Не удалось получить Steam ID по ссылке. Попробуйте позже или введите числовой ID.',vanityMissing:'Профиль Steam по этой ссылке не найден.'});
Object.assign(words.en,{badId:'Enter a Steam ID or Steam profile URL.',resolverMissing:'To resolve vanity URLs, start the site with node server.mjs.',resolverFailed:'Could not resolve the Steam URL. Try again later or enter a numeric ID.',vanityMissing:'No Steam profile was found at this URL.'});
Object.assign(words.ru,{staticResolverMissing:'На GitHub Pages эта ссылка пока не поддерживается. Введите числовой Steam ID.'});
Object.assign(words.en,{staticResolverMissing:'This profile URL is not supported on GitHub Pages yet. Enter the numeric Steam ID.'});
Object.assign(words.ru,{modeLabel:'Учитываемые матчи',ranked:'Рейтинговые',other:'Остальные'});
Object.assign(words.en,{modeLabel:'Included matches',ranked:'Ranked',other:'Other modes'});
Object.assign(words.ru,{damage:'Урон героям',avgDamage:'Средний урон героям',damageSample:'Урон по загруженным матчам',totalMatches:'Всего матчей'});
Object.assign(words.en,{damage:'Hero damage',avgDamage:'Average hero damage',damageSample:'Damage from loaded matches',totalMatches:'Total matches'});
Object.assign(words.ru,{avgGpm:'Среднее золото в минуту',avgXpm:'Средний опыт в минуту',avgKills:'Среднее число убийств',avgDeaths:'Среднее число смертей',avgAssists:'Среднее число помощей',avgKda:'Средний KDA',rateHelp:'Процент побед',gamesHelp:'Количество матчей',winsHelp:'Количество побед',heroHelp:'Имя героя',averageScope:'Средние показатели по загруженным матчам'});
Object.assign(words.en,{avgGpm:'Average gold per minute',avgXpm:'Average experience per minute',avgKills:'Average kills',avgDeaths:'Average deaths',avgAssists:'Average assists',avgKda:'Average KDA',rateHelp:'Win rate',gamesHelp:'Matches played',winsHelp:'Wins',heroHelp:'Hero name',averageScope:'Averages from loaded matches'});
const t = k => words[state.lang][k] || k;
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hero = id => heroMap[id] || {name:t('unknownHero'),icon:''};
const heroUrl = id => hero(id).icon ? cdn+'/heroes/'+hero(id).icon+'.png' : '';
const isWin = m => (m.player_slot < 128) === Boolean(m.radiant_win);
const fmt = n => Number(n||0).toLocaleString(state.lang==='ru'?'ru-RU':'en-US');
const avg = (arr,fn) => arr.length ? arr.reduce((s,x)=>s+Number(fn(x)||0),0)/arr.length : 0;
const kda = m => (Number(m.kills||0)+Number(m.assists||0))/Math.max(1,Number(m.deaths||0));
function dateText(value){ if(!value)return '—';const date=new Date(typeof value==='number'||/^\d+$/.test(String(value))?Number(value)*1000:value);return Number.isNaN(date.getTime())?'—':date.toLocaleDateString(state.lang==='ru'?'ru-RU':'en-US',{day:'numeric',month:'short',year:'numeric'}); }
Object.assign(words.ru,{eyebrow:'DOTA 2 / Профиль игрока',placeholder:'Ник, Steam ID или ссылка на профиль',language:'Язык',sections:'Разделы',modesLabel:'Режимы статистики',lastMatch:'Последний матч',loadedOf:'Загружено',of:'из',matchesWord:'матчей',scopeHelp:'Игры, победы и винрейт — по доступной истории. Средние показатели — по загруженным матчам.',net:'Ценность',lh:'Добивания / Денаи',neutral:'Нейтральный предмет',tower:'Урон постройкам',teamScore:'Счёт команд',viewed:'Просматриваемый игрок',rankedType:'Рейтинговый',turboType:'Turbo',otherType:'Остальной'});
Object.assign(words.en,{eyebrow:'DOTA 2 / Player profile',placeholder:'Name, Steam ID or profile URL',language:'Language',sections:'Sections',modesLabel:'Statistics modes',lastMatch:'Last match',loadedOf:'Loaded',of:'of',matchesWord:'matches',scopeHelp:'Games, wins and win rate use available history. Averages use loaded matches.',net:'Net worth',lh:'Last hits / Denies',neutral:'Neutral item',tower:'Building damage',teamScore:'Team score',viewed:'Viewed player',rankedType:'Ranked',turboType:'Turbo',otherType:'Other'});
const medalNames = ['','Herald','Guardian','Crusader','Archon','Legend','Ancient','Divine','Immortal'];
function rankText(tier){
  if(!tier) return t('unknown');
  const major=Math.floor(tier/10), star=tier%10;
  return ((state.lang==='ru'?['','Рекрут','Страж','Рыцарь','Архонт','Легенда','Древний','Божество','Титан'][major]:medalNames[major])||t('unknown'))+(major>0&&major<8&&star?' '+star:'');
}
function rankIcon(tier){
 const major=Math.floor(Number(tier)/10),star=Number(tier)%10;
 if(major<1||major>8||!Number.isFinite(major))return '';
 return '<span class="rank-medal"><img src="assets/ranks/rank_icon_'+major+'.png" alt="">'+
 (major<8&&star>0?'<span class="rank-star" aria-hidden="true">★ '+star+'</span>':'')+'</span>';
}
function setNotice(text='',error=false){
 $('#notice').textContent=text;
 $('#notice').className=error?'error':text===t('loading')?'loading':'';
}
function requestSignal(signal,timeoutMs=20000){
 const timeout=AbortSignal.timeout(timeoutMs);
 return signal?AbortSignal.any([signal,timeout]):timeout;
}
async function get(path,signal,timeoutMs=20000){
 const res=await fetch(api+path,{signal:requestSignal(signal,timeoutMs)});
 if(!res.ok) throw new Error('HTTP '+res.status);
 return res.json();
}
const matchCache=new Map();
function getMatch(id){
 const key=String(id);
 if(!matchCache.has(key)){
   const promise=get('/matches/'+encodeURIComponent(key),undefined,45000).catch(error=>{matchCache.delete(key);throw error;});
   matchCache.set(key,promise);
   if(matchCache.size>200)matchCache.delete(matchCache.keys().next().value);
 }
 return matchCache.get(key);
}
let metricObserver, metricActive=0;
const metricQueue=[], metricPending=new Set();
const metricAttempted=new Set();
let metricTimer=null,lastMetricStart=0;
function metricText(m){return (m.gold_per_min??'—')+' / '+(m.xp_per_min??'—');}
function queueMetric(m,heroOnly=false){
 const key=String(m.match_id);
 if(metricPending.has(key)){
   if(!heroOnly){const queued=metricQueue.find(entry=>String(entry.m.match_id)===key);if(queued)queued.heroOnly=false;}
   return;
 }
 if(metricAttempted.has(key))return;
 metricPending.add(key);metricQueue.push({m,heroOnly});drainMetrics();
}
function drainMetrics(){
 if(metricTimer||metricActive>=3||!metricQueue.length)return;
 const delay=Math.max(0,1200-(Date.now()-lastMetricStart));
 if(delay){metricTimer=setTimeout(()=>{metricTimer=null;drainMetrics();},delay);return;}
 while(metricQueue.length){
   const {m,heroOnly}=metricQueue.shift(), key=String(m.match_id);
   if(heroOnly&&state.tab!=='heroes'){metricPending.delete(key);continue;}
   metricAttempted.add(key);metricActive++;lastMetricStart=Date.now();
   getMatch(key).then(data=>{
     const current=[...state.matches,...(state.filterMatches||[])].filter(match=>String(match.match_id)===key);
     if(!current.length)return;
     const player=data.players?.find(p=>p.player_slot===current[0].player_slot);
     if(!player)return;
     for(const match of current){
     if(player.gold_per_min!=null)match.gold_per_min=player.gold_per_min;
     if(player.xp_per_min!=null)match.xp_per_min=player.xp_per_min;
     if(player.hero_damage!=null)match.hero_damage=player.hero_damage;
     for(const field of ['kills','deaths','assists'])if(match[field]==null&&player[field]!=null)match[field]=player[field];
     for(let i=0;i<6;i++)if(match['item_'+i]==null)match['item_'+i]=player['item_'+i];
     }
     const updated=current[0];
     document.querySelectorAll('[data-metric-match="'+key+'"]').forEach(el=>{el.textContent=metricText(updated);});
     document.querySelectorAll('[data-match-items="'+key+'"]').forEach(el=>{el.innerHTML=itemsHtml(updated);});
     document.querySelectorAll('[data-damage-match="'+key+'"]').forEach(el=>{el.textContent=damageText(updated.hero_damage);});
     if(state.tab==='heroes')updateHeroDamage(updated.hero_id);
   }).catch(()=>{}).finally(()=>{metricActive--;metricPending.delete(key);drainMetrics();});
   break;
 }
 if(metricQueue.length&&!metricTimer){metricTimer=setTimeout(()=>{metricTimer=null;drainMetrics();},1200);}
}
function observeMetrics(){
 metricObserver?.disconnect();
 if(!state.loaded)return;
 if(state.tab==='heroes'){
   for(const m of state.matches)if(m.hero_damage==null||m.gold_per_min==null||m.xp_per_min==null)queueMetric(m,true);
   return;
 }
 const matches=new Map([...state.matches,...(state.filterMatches||[])].map(m=>[String(m.match_id),m]));
 const cells=document.querySelectorAll('[data-metric-match]');
 if(!('IntersectionObserver' in window)){
   cells.forEach(el=>{const m=matches.get(el.dataset.metricMatch);if(m)queueMetric(m);});
   return;
 }
 metricObserver=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
     metricObserver.unobserve(entry.target);
     const m=matches.get(entry.target.dataset.metricMatch);if(m)queueMetric(m);
   }
 },{rootMargin:'150px'});
 cells.forEach(el=>metricObserver.observe(el));
}
let constantsStarted=false;
async function loadConstants(){
 if(constantsStarted)return;
 constantsStarted=true;
 const jobs=[
  get('/constants/heroes').then(data=>{for(const h of Object.values(data)) if(h.id&&h.name) heroMap[h.id]={id:h.id,name:h.localized_name||h.name,icon:h.name.replace('npc_dota_hero_','')};}),
  get('/constants/items').then(data=>{for(const [key,v] of Object.entries(data)) if(v.id) itemMap[v.id]={name:v.dname||key,icon:key};}),
  get('/constants/patch').then(data=>{patchList=Array.isArray(data)?data:[];})
 ];
 await Promise.allSettled(jobs);render();
}
function accountId(raw){
 let s=raw.trim();
 if(/^https?:\/\//i.test(s)){
   let u;try{u=new URL(s);}catch{return null;}
   if(!['steamcommunity.com','www.steamcommunity.com'].includes(u.hostname.toLowerCase()))return null;
   const parts=u.pathname.split('/').filter(Boolean);
   if(parts[0]?.toLowerCase()!=='profiles')return null;
   s=parts[1]||'';
 }
 if(!/^\d+$/.test(s))return null;
 try{
   let n=BigInt(s);const base=76561197960265728n;
   if(n>=base)n-=base;
   return n>0n&&n<=4294967295n?n.toString():null;
 }catch{return null;}
}
let controller, searchController;
let routing=false;
function syncUrl(push=false,home=false){
 if(typeof location.href!=='string'||typeof history==='undefined')return;
 const url=new URL(location.href);
 if(home){for(const k of ['id','tab','turbo','other','period','hero','outcome','role','mode','patch'])url.searchParams.delete(k);url.hash='';}
 else if(state.loaded&&state.profile){url.searchParams.set('id',state.profile.account_id);url.searchParams.set('tab',state.tab);
  for(const k of ['turbo','other']){if(state.modes[k])url.searchParams.set(k,'1');else url.searchParams.delete(k);}
  for(const k of ['period','hero','outcome','role','mode','patch']){if(state.filters[k])url.searchParams.set(k,state.filters[k]);else url.searchParams.delete(k);}
  url.hash='';}
 else return;
 if(url.href!==location.href)history[push?'pushState':'replaceState']({},'',url.href);
}
function vanityFromUrl(raw){
 try{
   const url=new URL(raw.trim()), parts=url.pathname.split('/').filter(Boolean);
   if(!['http:','https:'].includes(url.protocol)||!['steamcommunity.com','www.steamcommunity.com'].includes(url.hostname.toLowerCase())||parts[0]?.toLowerCase()!=='id'||parts.length!==2)return null;
   const vanity=decodeURIComponent(parts[1]);
   return /^[a-zA-Z0-9_-]{2,64}$/.test(vanity)?vanity:null;
 }catch{return null;}
}
// Public profile aliases available on static hosting without a server.
const knownSteamProfiles=new Map([['boriska24','188496558']]);
async function resolveVanity(vanity,signal){
 const known=knownSteamProfiles.get(vanity.toLowerCase());
 if(known)return known;
 if(location.hostname.endsWith('.github.io')){
   throw new Error('staticResolverMissing');
 }
 if(location.protocol==='file:')throw new Error('resolverMissing');
 let response;
 try{response=await fetch('/api/resolve-steam?vanity='+encodeURIComponent(vanity),{signal:requestSignal(signal)});}
 catch(e){if(e.name==='AbortError')throw e;throw new Error('resolverFailed');}
 if(response.status===404){
   let data;try{data=await response.json();}catch{throw new Error('resolverMissing');}
   throw new Error(data.error==='profile_not_found'?'vanityMissing':'resolverFailed');
 }
 if(!response.ok)throw new Error('resolverFailed');
 let data;try{data=await response.json();}catch{throw new Error('resolverMissing');}
 const id=accountId(data.steamId||'');
 if(!id)throw new Error('resolverFailed');
 return id;
}
function clearSearch(){
 if(searchController)searchController.abort();
 const box=$('#search-results');box.hidden=true;box.innerHTML='';
}

function hidePreviousProfile(){
 if(!state.loaded)return;
 syncUrl(true,true);
 controller?.abort();clearFilterData();
 state.loaded=false;state.profile=null;state.wl=null;state.matches=[];state.heroStats=[];
 state.tab='overview';state.filters={};state.modes={turbo:false,other:false};appliedModes={...state.modes};
 state.busy=false;state.more=false;state.offset=0;
 $('#load-button').disabled=false;render();
}
async function searchProfiles(raw){
 let q=raw.trim();
 if(/^https?:\/\//i.test(q)){
   try{const u=new URL(q),parts=u.pathname.split('/').filter(Boolean);
   if(!['steamcommunity.com','www.steamcommunity.com'].includes(u.hostname.toLowerCase())||parts[0]?.toLowerCase()!=='id'){setNotice(t('badId'),true);return;}
   q=decodeURIComponent(parts[1]||'');}catch{setNotice(t('badId'),true);return;}
 }
 if(q.length<3||q.length>80||/^\d+$/.test(q)){setNotice(t('badId'),true);return;}
 hidePreviousProfile();
 clearSearch();searchController=new AbortController();const signal=searchController.signal;
 setNotice(t('loading'));
 try{
   const results=await get('/search?q='+encodeURIComponent(q),signal);
   if(signal.aborted)return;
   const box=$('#search-results');box.hidden=false;
   const profiles=Array.isArray(results)?results.slice(0,12):[];
   box.innerHTML='<div class="panel"><div class="panel-head"><div><h2>'+t('searchTitle')+'</h2><p>'+t('searchHint')+'</p></div><button type="button" class="text-button" data-clear-search>'+t('close')+'</button></div>'+
   (profiles.length?'<div class="search-list">'+profiles.map(p=>searchCard(p)).join('')+'</div>':'<div class="empty">'+t('noSearch')+'</div>')+'</div>';
   setNotice();let index=0;
   async function enrich(){
     while(index<profiles.length&&!signal.aborted){
       const p=profiles[index++];try{
         const data=await get('/players/'+encodeURIComponent(p.account_id),signal);
         let last=data.profile?.last_match_time;
         if(!last){try{const recent=await get('/players/'+encodeURIComponent(p.account_id)+'/recentMatches',signal);last=recent?.[0]?.start_time;}catch{}}
         if(signal.aborted)return;
         const card=box.querySelector('[data-profile="'+CSS.escape(String(p.account_id))+'"]');
         if(card)card.outerHTML=searchCard({...p,...data.profile,account_id:p.account_id,rank_tier:data.rank_tier,last_match_time:last});
       }catch{}
     }
   }
   await Promise.all([enrich(),enrich(),enrich()]);
 }catch(e){if(e.name!=='AbortError')setNotice(t('failed'),true);}
}
function searchCard(p){
 const avatar=p.avatarfull||p.avatarmedium||p.avatar,name=p.personaname||p.persona_name||'Steam';
 return '<button type="button" class="search-result" data-profile="'+esc(p.account_id)+'">'+
 (avatar?'<img class="search-avatar" src="'+esc(avatar)+'" alt="">':'<span class="search-avatar search-initial">'+esc(name.slice(0,1).toUpperCase())+'</span>')+
 '<span class="search-info"><strong>'+esc(name)+'</strong><small>Steam ID '+esc(p.account_id)+'</small><small>'+esc(rankText(p.rank_tier))+' · '+esc(t('lastMatch'))+' '+dateText(p.last_match_time)+'</small></span></button>';
}
function includesMode(match,modes){
 if(Number(match.lobby_type)===7)return true;
 if(Number(match.game_mode)===23)return modes.turbo;
 return modes.other;
}
function matchType(match){
 if(Number(match.lobby_type)===7)return t('rankedType');
 if(Number(match.game_mode)===23)return t('turboType');
 return t('otherType');
}
async function modeStats(id,modes,signal){
 const read=async params=>{
   const base='/players/'+id, query='?significant=0'+params;
   const [wl,heroes]=await Promise.all([get(base+'/wl'+query,signal),get(base+'/heroes'+query,signal)]);
   return {wl,heroes:Array.isArray(heroes)?heroes:[]};
 };
 const ranked=await read('&lobby_type=7');
 if(!modes.turbo&&!modes.other)return ranked;
 const [turbo,overlap,all]=await Promise.all([
   read('&game_mode=23'),read('&lobby_type=7&game_mode=23'),modes.other?read(''):Promise.resolve(null)
 ]);
 const parts=[[ranked,1]];
 if(modes.turbo)parts.push([turbo,1],[overlap,-1]);
 if(modes.other)parts.push([all,1],[ranked,-1],[turbo,-1],[overlap,1]);
 const wl={win:0,lose:0}, heroes=new Map();
 for(const [part,sign] of parts){
   wl.win+=sign*Number(part.wl?.win||0);wl.lose+=sign*Number(part.wl?.lose||0);
   for(const h of part.heroes){
     const entry=heroes.get(h.hero_id)||{hero_id:h.hero_id,games:0,win:0};
     entry.games+=sign*Number(h.games||0);entry.win+=sign*Number(h.win||0);heroes.set(h.hero_id,entry);
   }
 }
 return {wl,heroes:[...heroes.values()].filter(h=>h.games>0)};
}
function matchFilterQuery(f={},includeMode=true){
 const params=new URLSearchParams();
 if(f.period)params.set('date',f.period);
 if(f.hero)params.set('hero_id',f.hero);
 if(f.outcome)params.set('win',f.outcome==='win'?'1':'0');
 if(f.role)params.set('lane_role',f.role);
 if(includeMode&&f.mode)params.set('game_mode',f.mode);
 if(f.patch){
   const patch=patchList.find(p=>p.name===f.patch);
   if(patch)params.set('patch',String(patch.id));
   else if(/^\d+$/.test(f.patch))params.set('patch',f.patch);
 }
 return params.toString();
}
async function filteredWinLoss(id,modes,filters,signal){
 const base=matchFilterQuery(filters,false);
 const read=extra=>get('/players/'+id+'/wl?significant=0'+extra+(base?'&'+base:''),signal);
 if(filters.mode){
   const mode=Number(filters.mode), allowed=mode===23?modes.turbo:modes.other;
   return read((allowed?'':'&lobby_type=7')+'&game_mode='+encodeURIComponent(filters.mode));
 }
 const ranked=await read('&lobby_type=7');
 if(!modes.turbo&&!modes.other)return ranked;
 const [turbo,overlap,all]=await Promise.all([
   read('&game_mode=23'),read('&lobby_type=7&game_mode=23'),modes.other?read(''):Promise.resolve(null)
 ]);
 const parts=[[ranked,1]];
 if(modes.turbo)parts.push([turbo,1],[overlap,-1]);
 if(modes.other)parts.push([all,1],[ranked,-1],[turbo,-1],[overlap,1]);
 return parts.reduce((sum,[part,sign])=>({
   win:sum.win+sign*Number(part?.win||0),lose:sum.lose+sign*Number(part?.lose||0)
 }),{win:0,lose:0});
}
async function historyPage(id,modes,offset=0,signal,filters={}){
 const rankedOnly=!modes.turbo&&!modes.other;
 const filterQuery=matchFilterQuery(filters);
 const matches=[];let more=true;
 // Scan the full history when optional modes are enabled, keeping the raw cursor.
 for(let page=0;page<10&&more&&matches.length<100;page++){
   const fields='match_id,player_slot,radiant_win,hero_id,kills,deaths,assists,start_time,duration,game_mode,lobby_type,lane_role,patch,gold_per_min,xp_per_min,hero_damage,item_0,item_1,item_2,item_3,item_4,item_5';
   const projection=fields.split(',').map(field=>'&project='+encodeURIComponent(field)).join('');
   const query='?significant=0&limit=100&offset='+offset+projection+(rankedOnly?'&lobby_type=7':'')+(filterQuery?'&'+filterQuery:'');
   const rows=await get('/players/'+id+'/matches'+query,signal);
   if(!Array.isArray(rows))throw new Error('Invalid match history');
   let consumed=0;
   for(const m of rows){
     consumed++;
     if(rankedOnly||includesMode(m,modes))matches.push(m);
     if(matches.length===100)break;
   }
   offset+=consumed;
   more=consumed<rows.length||rows.length===100;
 }
 return {matches,offset,more};
}

async function loadProfile(raw,{preserveTab=false}={}){
 let id=accountId(raw);
 const vanity=vanityFromUrl(raw);
 if(!id&&!vanity){await searchProfiles(raw);return;}
 clearSearch();
 clearFilterData();
 if(controller)controller.abort();
 controller=new AbortController();const signal=controller.signal;
 const modes={...state.modes};
 state.busy=true;$('#load-button').disabled=true;setNotice(t('loading'));
 try{
   if(!id)id=await resolveVanity(vanity,signal);
   if(signal.aborted)return;
   const [p,stats,page]=await Promise.all([get('/players/'+id,signal),modeStats(id,modes,signal),historyPage(id,modes,0,signal)]);
   if(signal.aborted)return;
   $('#steam-input').value=id;
   state.profile={name:p.profile?.personaname||'Steam '+id,avatar:p.profile?.avatarfull||p.profile?.avatarmedium,rank_tier:p.rank_tier,account_id:id};
   state.wl=stats.wl;state.matches=page.matches;state.heroStats=stats.heroes;
   state.loaded=true;state.offset=page.offset;state.more=page.more;appliedModes={...modes};
   state.filters={};if(!preserveTab)state.tab='overview';
   if(!preserveTab&&!routing)syncUrl(true);
   setNotice(state.matches.length?'':t('private'));render();loadConstants();
 }catch(e){
   if(e.name!=='AbortError'){
     if(preserveTab){state.modes={...appliedModes};render();}
     setNotice(t(['resolverMissing','resolverFailed','vanityMissing','staticResolverMissing'].includes(e.message)?e.message:'failed'),true);
   }
 }
 finally{if(!signal.aborted){state.busy=false;$('#load-button').disabled=false;}}
}
function patchFor(m){
 if(m.patch!==undefined&&m.patch!==null) return patchList.find(p=>String(p.id)===String(m.patch))?.name || String(m.patch);
 const timestamp=p=>typeof p.date==='number'?p.date*1000:Date.parse(p.date);
 const p=patchList.filter(p=>timestamp(p)<=Number(m.start_time)*1000).sort((a,b)=>timestamp(b)-timestamp(a))[0];
 return p?.name||'';
}
const modes={1:'All Pick',2:'Captain’s Mode',3:'Random Draft',4:'Single Draft',5:'All Random',12:'Least Played',16:'Captain’s Draft',22:'All Pick',23:'Turbo'};
function modeName(n){return modes[n]||String(n??'—');}
function imgHero(id){
 const u=heroUrl(id);return u?'<img class="hero-img" loading="lazy" src="'+esc(u)+'" alt="">':'<span class="hero-img"></span>';
}
function itemsHtml(m){
 const ids=Array.from({length:6},(_,i)=>m['item_'+i]);
 if(ids.every(x=>x==null))return '<span class="muted">—</span>';
 return '<div class="items">'+ids.map(id=>{
   const item=itemMap[id];return id&&item?'<img class="item" loading="lazy" title="'+esc(item.name)+'" alt="'+esc(item.name)+'" src="'+cdn+'/items/'+esc(item.icon)+'.png">':'<span class="empty-item"></span>';
 }).join('')+'</div>';
}
function stat(label,value,detail,icon,cls=''){
 return '<div class="stat"><div class="stat-label">'+esc(label)+'<span class="stat-icon">'+icon+'</span></div><div class="stat-value '+cls+'">'+esc(value)+'</div><div class="stat-detail">'+esc(detail)+'</div></div>';
}
function profileBanner(){
 const p=state.profile||{};
 const art=state.matches[0]?.hero_id||44;
 return '<div class="profile-banner"><img class="banner-art" src="'+esc(heroUrl(art))+'" alt="">'+
  '<div class="profile-main">'+(p.avatar?'<img class="avatar" src="'+esc(p.avatar)+'" alt="">':'<div class="avatar" style="display:grid;place-items:center;font-size:26px;font-weight:800;color:#e5a08c">'+esc((p.name||'S').slice(0,2).toUpperCase())+'</div>')+
  '<div><div class="profile-name">'+esc(p.name)+'</div><div class="profile-meta"><span class="tag">'+esc(t('live'))+'</span><span>Steam ID '+esc(p.account_id)+'</span></div></div></div>'+
  '<div class="rank">'+rankIcon(p.rank_tier)+'<div><small>'+t('rank')+'</small><strong>'+esc(rankText(p.rank_tier))+'</strong></div></div></div>';
}
function overview(){
 const w=Number(state.wl?.win||0), l=Number(state.wl?.lose||0), total=w+l;
 const rate=total?(100*w/total).toFixed(1)+'%':'—';
 return '<div class="stats">'+stat(t('winrate'),rate,t('allTime'),'◉','positive')+
  stat(t('wins'),fmt(w),t('allTime'),'↗','positive')+stat(t('losses'),fmt(l),t('allTime'),'↘','negative')+
  stat(t('kda'),state.matches.length?avg(state.matches,kda).toFixed(2):'—',t('sample'),'✦')+'</div>'+
  '<div class="panel"><div class="panel-head"><div><h2>'+t('recent')+'</h2><p>'+t('recentSub')+'</p></div><button class="text-button" data-tab="matches">'+t('all')+' →</button></div>'+
  matchTable(state.matches.slice(0,8),false)+'</div>';
}
function matchTable(ms,full){
 if(!ms.length)return '<div class="empty">'+t('empty')+'</div>';
 const showType=state.modes.turbo||state.modes.other;
 return '<div class="table-wrap"><table><thead><tr><th>'+t('hero')+'</th><th>'+t('result')+'</th><th>'+t('score')+'</th><th>'+ (state.lang==='ru'?'З/м / О/м':'GPM / XPM') +'</th>'+(full?'<th>'+t('damage')+'</th><th>'+t('items')+'</th>':'')+'<th>'+t('date')+'</th><th></th></tr></thead><tbody>'+
 ms.map(m=>'<tr data-match-row="'+esc(m.match_id)+'" tabindex="0" aria-label="'+esc(t('detail')+' #'+m.match_id)+'"><td><div class="hero-cell">'+imgHero(m.hero_id)+esc(hero(m.hero_id).name)+'</div></td><td><div class="match-result"><span class="result '+(isWin(m)?'positive':'negative')+'">'+t(isWin(m)?'win':'loss')+'</span>'+(showType?'<span class="match-type-tag">'+esc(matchType(m))+'</span>':'')+'</div></td>'+ 
 '<td>'+[m.kills,m.deaths,m.assists].map(v=>v??'—').join(' / ')+'</td><td data-metric-match="'+esc(m.match_id)+'">'+metricText(m)+'</td>'+
 (full?'<td data-damage-match="'+esc(m.match_id)+'">'+damageText(m.hero_damage)+'</td><td data-match-items="'+esc(m.match_id)+'">'+itemsHtml(m)+'</td>':'')+'<td class="muted">'+dateText(m.start_time)+'</td><td><button class="row-action" data-match="'+esc(m.match_id)+'" aria-label="'+t('detail')+'">›</button></td></tr>').join('')+'</tbody></table></div>';
}
function option(value,label,current){
 return '<option value="'+esc(value)+'" '+(String(current??'')===String(value)?'selected':'')+'>'+esc(label)+'</option>';
}
function selectFilter(key,first,entries){
 return '<select aria-label="'+esc(t(key==='outcome'?'resultFilter':key))+ '" data-filter="'+key+'">'+
 option('',first,state.filters[key])+entries.map(([v,n])=>option(v,n,state.filters[key])).join('')+'</select>';
}
function filtered(){
 return hasMatchFilters()?(state.filterMatches||[]):state.matches;
}
async function applyMatchFilters(){
 clearFilterData();
 if(!hasMatchFilters()){render();return;}
 filterController=new AbortController();
 const signal=filterController.signal, id=state.profile.account_id, filters={...state.filters}, modes={...appliedModes};
 state.filterBusy=true;render();
 try{
   const [page,wl]=await Promise.all([historyPage(id,modes,0,signal,filters),filteredWinLoss(id,modes,filters,signal)]);
   if(signal.aborted)return;
   state.filterMatches=page.matches;state.filterOffset=page.offset;state.filterMore=page.more;state.filterWl=wl;
   setNotice();
 }catch(e){if(!signal.aborted)setNotice(t('failed'),true);}
 finally{if(!signal.aborted){state.filterBusy=false;render();}}
}
function matchesView(){
 const heroIds=[...new Set([...state.heroStats.map(h=>h.hero_id),...state.matches.map(m=>m.hero_id)])].sort((a,b)=>hero(a).name.localeCompare(hero(b).name));
 const modeIds=[...new Set([...state.matches.map(m=>m.game_mode),...Object.keys(modes).map(Number)])].filter(x=>x!=null);
 const patches=patchList.length?patchList.map(p=>p.name):[...new Set(state.matches.map(patchFor))].filter(Boolean);
 const visible=filtered(), hasFilters=hasMatchFilters(), wl=hasFilters?state.filterWl:state.wl;
 const wins=Number(wl?.win||0), losses=Number(wl?.lose||0), pending=hasFilters&&state.filterBusy;
 const scope=t(hasFilters?'filteredScope':'allTime'), count=n=>pending?'—':fmt(n);
 const more=hasFilters?state.filterMore:state.more;
 return '<div class="stats summary-stats">'+stat(t('totalMatches'),count(wins+losses),scope,'◉')+
 stat(t('wins'),count(wins),scope,'↗','positive')+stat(t('losses'),count(losses),scope,'↘','negative')+'</div>'+
 '<div class="panel"><div class="panel-head"><div><h2>'+t('history')+'</h2><p>'+t('loadedOf')+' '+fmt(state.matches.length)+' '+t('of')+' '+fmt(Number(state.wl?.win||0)+Number(state.wl?.lose||0))+' '+t('matchesWord')+'</p></div>'+
 '<button class="text-button" data-reset>'+t('reset')+'</button></div><div class="filters">'+
 selectFilter('period',t('allPeriod'),[7,30,90,365].map(n=>[n,n+' '+t('days')]))+
 selectFilter('hero',t('hero'),heroIds.map(id=>[id,hero(id).name]))+
 selectFilter('outcome',t('resultFilter'),[['win',t('win')],['loss',t('loss')]])+
 selectFilter('role',t('allRoles'),[[1,t('safe')],[2,t('mid')],[3,t('off')],[4,t('jungle')]])+
 selectFilter('mode',t('allModes'),modeIds.map(n=>[n,modeName(n)]))+
 selectFilter('patch',t('allPatches'),patches.map(p=>[p,p]))+'</div>'+
 (pending?'<div class="empty">'+t('loading')+'</div>':matchTable(visible,true))+(more?'<div class="pagination"><button class="text-button" data-more '+(state.busy||state.filterBusy?'disabled':'')+'>'+t('loadMore')+'</button></div>':'')+'</div>';
}
function heroDamageSample(id){
 const samples=state.matches.filter(m=>String(m.hero_id)===String(id)&&typeof m.hero_damage==='number'&&Number.isFinite(m.hero_damage));
 return {count:samples.length,average:samples.length?Math.round(avg(samples,m=>m.hero_damage)):null};
}
function damageProgress(){
 const count=state.matches.filter(m=>typeof m.hero_damage==='number'&&Number.isFinite(m.hero_damage)).length;
 return t('damageSample')+' · '+fmt(count)+' / '+fmt(state.matches.length);
}
const heroAverageFields={gpm:'gold_per_min',xpm:'xp_per_min',kills:'kills',deaths:'deaths',assists:'assists'};
function heroAverages(id){
 const sample=heroSample(id), values={};
 for(const [key,field] of Object.entries(heroAverageFields)){
   const available=sample.filter(m=>m[field]!=null&&Number.isFinite(Number(m[field])));
   values[key]=available.length?avg(available,m=>m[field]):null;
 }
 const complete=sample.filter(m=>['kills','deaths','assists'].every(key=>m[key]!=null));
 values.kda=complete.length?avg(complete,kda):null;
 values.damage=heroDamageSample(id).average;
 return values;
}
function heroAverageText(key,value){
 if(value==null)return '—';
 if(key==='damage')return damageText(value);
 return Number(value).toLocaleString(state.lang==='ru'?'ru-RU':'en-US',{minimumFractionDigits:key==='kda'?2:1,maximumFractionDigits:key==='kda'?2:1});
}
function updateHeroDamage(id){
 if(id!=null){
   const values=heroAverages(id);
   document.querySelectorAll('[data-hero-average][data-hero-id="'+id+'"]').forEach(el=>{
     el.textContent=heroAverageText(el.dataset.heroAverage,values[el.dataset.heroAverage]);
   });
 }
 document.querySelectorAll('[data-hero-damage]').forEach(el=>{
   const sample=heroDamageSample(el.dataset.heroDamage);
   el.textContent=damageText(sample.average);el.title=t('sample')+' · '+fmt(sample.count);
 });
 document.querySelectorAll('[data-damage-progress]').forEach(el=>{el.textContent=damageProgress();});
 if(state.tab==='heroes'&&(heroSort.key==='damage'||heroSort.key==='kda'||Object.hasOwn(heroAverageFields,heroSort.key))){
   const body=document.querySelector('#hero-table tbody');
   if(body){
     const rows=new Map([...body.querySelectorAll('[data-hero-row]')].map(row=>[row.dataset.heroRow,row]));
     for(const h of sortedHeroes()){const row=rows.get(String(h.hero_id));if(row)body.appendChild(row);}
   }
 }
}
function heroSample(id){return state.matches.filter(m=>String(m.hero_id)===String(id));}
function heroSortValue(h,key){
 if(key==='hero')return hero(h.hero_id).name;
 if(key==='games')return Number(h.games||0);
 if(key==='wins')return Number(h.win||0);
 if(key==='rate')return h.games?100*Number(h.win||0)/h.games:null;
 if(key==='kda'||key==='damage'||Object.hasOwn(heroAverageFields,key))return heroAverages(h.hero_id)[key];
 return null;
}
function sortedHeroes(){
 const {key,direction}=heroSort, sign=direction==='asc'?1:-1;
 const values=new Map(state.heroStats.map(h=>[h,heroSortValue(h,key)]));
 return [...state.heroStats].sort((a,b)=>{
   const x=values.get(a),y=values.get(b);
   if(x==null&&y!=null)return 1;
   if(y==null&&x!=null)return -1;
   const comparison=x==null?0:typeof x==='string'?x.localeCompare(y,state.lang):x-y;
   return comparison*sign||hero(a.hero_id).name.localeCompare(hero(b.hero_id).name,state.lang);
 });
}
function heroSortHeader(key,label,help){
 const active=heroSort.key===key, direction=active?heroSort.direction:'none';
 return '<th aria-sort="'+(direction==='asc'?'ascending':direction==='desc'?'descending':'none')+'"><button class="sort-button" data-sort="'+key+'" data-tooltip="'+esc(help)+'" aria-label="'+esc(help)+'">'+esc(label)+
 '<span aria-hidden="true" class="sort-indicator">'+(direction==='asc'?'↑':direction==='desc'?'↓':'↕')+'</span></button></th>';
}
function heroesView(){
 const hs=sortedHeroes();
 const columns=[['hero',t('hero'),t('heroHelp')],['games',t('played'),t('gamesHelp')],['wins',t('wins'),t('winsHelp')],['rate',state.lang==='ru'?'ВР':'WR',t('rateHelp')],
   ['gpm',state.lang==='ru'?'З/м':'GPM',t('avgGpm')],['xpm',state.lang==='ru'?'О/м':'XPM',t('avgXpm')],['kills',state.lang==='ru'?'У':'K',t('avgKills')],['deaths',state.lang==='ru'?'С':'D',t('avgDeaths')],['assists',state.lang==='ru'?'П':'A',t('avgAssists')],
   ['kda',state.lang==='ru'?'КДА':'KDA',t('avgKda')],['damage',state.lang==='ru'?'Урон':'DMG',t('avgDamage')]];
 return '<div class="panel"><div class="panel-head"><div><h2>'+t('heroStats')+'</h2><p>'+t('heroSub')+' · '+t('scopeHelp')+'</p></div></div>'+
 (hs.length?'<div class="table-wrap"><table id="hero-table"><thead><tr>'+columns.map(([key,label,help])=>heroSortHeader(key,label,help)).join('')+'</tr></thead><tbody>'+
 hs.map(h=>{const rate=h.games?100*h.win/h.games:0,values=heroAverages(h.hero_id);
   const averages=['gpm','xpm','kills','deaths','assists','kda','damage'].map(key=>'<td data-hero-average="'+key+'" data-hero-id="'+esc(h.hero_id)+'">'+heroAverageText(key,values[key])+'</td>').join('');
   return '<tr data-hero-row="'+esc(h.hero_id)+'"><td><div class="hero-cell">'+imgHero(h.hero_id)+esc(hero(h.hero_id).name)+'</div></td><td>'+fmt(h.games)+'</td><td>'+fmt(h.win)+'</td><td class="'+(rate>=50?'positive':'negative')+'">'+rate.toFixed(1)+'%</td>'+averages+'</tr>';
 }).join('')+'</tbody></table></div><div class="empty">'+t('averageScope')+' · <span data-damage-progress>'+damageProgress()+'</span></div>':'<div class="empty">'+t('empty')+'</div>')+'</div>';
}
function render(){
 if(!routing)syncUrl();
 $('#eyebrow-label').textContent=t('eyebrow');$('#steam-input').placeholder=t('placeholder');
 $('.language').setAttribute('aria-label',t('language'));$('#nav').setAttribute('aria-label',t('sections'));$('.mode-options').setAttribute('aria-label',t('modesLabel'));
 if(state.loaded)try{localStorage.setItem("bakarditos-session",JSON.stringify({id:state.profile.account_id,tab:state.tab,filters:state.filters,modes:state.modes}));}catch{}
 document.documentElement.lang=state.lang;
 document.body?.classList.toggle('home-view',!state.loaded);
 $('#page-title').textContent=t('title');$('#subtitle').textContent=t('subtitle');
 $('#input-label').textContent=t('input')+' / Steam ID';$('#load-button').textContent=t('load');
 $('#footer-note').textContent=t('source');
 $('#mode-label').textContent=t('modeLabel');$('#ranked-label').textContent=t('ranked');$('#other-label').textContent=t('other');
 $('#include-turbo').checked=state.modes.turbo;$('#include-other').checked=state.modes.other;
 $('#nav').innerHTML=['overview','matches','heroes'].map(k=>'<button data-tab="'+k+'" class="'+(state.tab===k?'active':'')+'" '+(state.tab===k?'aria-current="page"':'')+'>'+t(k)+'</button>').join('');
 document.querySelectorAll('[data-lang]').forEach(b=>{b.classList.toggle('active',b.dataset.lang===state.lang);b.setAttribute('aria-pressed',String(b.dataset.lang===state.lang));});
 $('#nav').hidden=!state.loaded;$('#player-profile').hidden=!state.loaded;$('.mode-options').hidden=!state.loaded;$('#content').hidden=!state.loaded;
 if(!state.loaded){$('#nav').innerHTML='';$('#player-profile').innerHTML='';$('#content').innerHTML='';return;}
 $('#player-profile').innerHTML=profileBanner();
 $('#content').innerHTML=state.tab==='overview'?overview():state.tab==='matches'?matchesView():heroesView();
 observeMetrics();
}
async function loadMore(){
 if(hasMatchFilters()){
   if(state.filterBusy||!state.filterMore)return;
   const signal=filterController?.signal, id=state.profile.account_id, filters={...state.filters};
   state.filterBusy=true;render();
   try{
     const page=await historyPage(id,{...appliedModes},state.filterOffset,signal,filters);
     if(signal?.aborted)return;
     const seen=new Set(state.filterMatches.map(m=>m.match_id));
     state.filterMatches.push(...page.matches.filter(m=>!seen.has(m.match_id)));
     state.filterOffset=page.offset;state.filterMore=page.more;setNotice();
   }catch(e){if(!signal?.aborted)setNotice(t('failed'),true);}
   finally{if(!signal?.aborted){state.filterBusy=false;render();}}
   return;
 }
 if(state.busy||!state.more||!state.loaded)return;
 state.busy=true;render();
 const id=state.profile.account_id, offset=state.offset, signal=controller?.signal;
 try{
   const page=await historyPage(id,{...state.modes},offset,signal), ms=page.matches;
   if(signal?.aborted||state.profile.account_id!==id)return;
   const seen=new Set(state.matches.map(m=>m.match_id));
   state.matches.push(...ms.filter(m=>!seen.has(m.match_id)));state.offset=page.offset;state.more=page.more;
   setNotice();
 }catch(e){if(e.name!=='AbortError')setNotice(t('failed'),true);}
 finally{if(!signal?.aborted){state.busy=false;render();}}
}
function damageText(value){
 return value==null||!Number.isFinite(Number(value))?'—':fmt(value);
}

function detailBody(m,id){
 if(!m.players?.length)return '<div class="empty">'+t('detailError')+'</div>';
 const source=[...state.matches,...(state.filterMatches||[])].find(x=>String(x.match_id)===String(id));
 const viewed=p=>p.account_id!=null&&String(p.account_id)===String(state.profile?.account_id)||source&&p.player_slot===source.player_slot;
 const value=v=>v==null?'—':fmt(v);
 const neutral=p=>{const item=itemMap[p.item_neutral];return item?'<img class="item" title="'+esc(item.name)+'" alt="'+esc(item.name)+'" src="'+cdn+'/items/'+esc(item.icon)+'.png">':p.item_neutral?'#'+esc(p.item_neutral):'—';};
 const team=radiant=>{
  const ps=m.players.filter(p=>(p.player_slot<128)===radiant);
  return '<div class="team-title '+(radiant?'radiant':'dire')+'">'+t(radiant?'radiant':'dire')+
   (Boolean(m.radiant_win)===radiant?' · '+t('win'):'')+'</div><div class="table-wrap"><table><thead><tr><th>'+t('hero')+'</th><th>'+t('score')+'</th><th>'+(state.lang==='ru'?'З/м / О/м':'GPM / XPM')+'</th><th>'+t('damage')+'</th><th>'+t('net')+'</th><th>'+t('lh')+'</th><th>'+t('tower')+'</th><th>'+t('items')+'</th><th>'+t('neutral')+'</th></tr></thead><tbody>'+
   ps.map(p=>'<tr class="'+(viewed(p)?'viewed-player':'')+'"><td><div class="hero-cell">'+imgHero(p.hero_id)+esc(hero(p.hero_id).name)+'<small class="player-name">'+esc(p.personaname||p.name||'')+(viewed(p)?' · '+t('viewed'):'')+'</small></div></td><td>'+
   [p.kills,p.deaths,p.assists].map(v=>v??'—').join(' / ')+'</td><td>'+(p.gold_per_min??'—')+' / '+(p.xp_per_min??'—')+'</td><td>'+damageText(p.hero_damage)+'</td><td>'+value(p.net_worth)+'</td><td>'+value(p.last_hits)+' / '+value(p.denies)+'</td><td>'+value(p.tower_damage)+'</td><td>'+itemsHtml(p)+'</td><td>'+neutral(p)+'</td></tr>').join('')+'</tbody></table></div>';
 };
 return '<div class="match-meta">'+t('teamScore')+' · '+(m.radiant_score??'—')+' : '+(m.dire_score??'—')+' · '+t('duration')+' · '+Math.floor((m.duration||0)/60)+':'+String((m.duration||0)%60).padStart(2,'0')+'</div>'+team(true)+team(false);
}
async function openMatch(id){
 const dialog=$('#match-dialog'), box=$('#dialog-content');
 box.innerHTML='<div class="dialog-head"><h2>'+t('detail')+' · #'+esc(id)+'</h2><button class="close" data-close aria-label="'+t('close')+'">×</button></div><div id="detail-body" class="empty">'+t('loading')+'</div>';
 dialog.showModal();
 try{
   const m=await getMatch(id);
   if(dialog.open&&box.querySelector('#detail-body'))box.querySelector('#detail-body').outerHTML='<div id="detail-body">'+detailBody(m,id)+'</div>';
 }catch{if(dialog.open&&box.querySelector('#detail-body'))box.querySelector('#detail-body').textContent=t('detailError');}
}
document.addEventListener('click',e=>{
 const row=e.target.closest('tr[data-match-row]');
 if(row&&!e.target.closest('button,a,input,select')){openMatch(row.dataset.matchRow);return;}
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.sort){
   const key=b.dataset.sort;
   heroSort={key,direction:heroSort.key===key?(heroSort.direction==='asc'?'desc':'asc'):(key==='hero'?'asc':'desc')};
   render();document.querySelector('[data-sort="'+key+'"]')?.focus();return;
 }
 if(b.dataset.tab){state.tab=b.dataset.tab;syncUrl(true);render();}
 if(b.dataset.lang){state.lang=b.dataset.lang;localStorage.setItem('bakarditos-lang',state.lang);render();}
 if(b.dataset.match)openMatch(b.dataset.match);
 if(b.dataset.profile){$('#steam-input').value=b.dataset.profile;loadProfile(b.dataset.profile);}
 if(b.hasAttribute('data-clear-search')){clearSearch();setNotice();}
 if(b.hasAttribute('data-close'))$('#match-dialog').close();
 if(b.hasAttribute('data-reset')){state.filters={};applyMatchFilters();}
 if(b.hasAttribute('data-more'))loadMore();
});
document.addEventListener('keydown',e=>{
 const row=e.target.closest('tr[data-match-row]');
 if(row&&e.target===row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openMatch(row.dataset.matchRow);}
});
document.addEventListener('change',e=>{
 if(e.target.dataset.filter){state.filters[e.target.dataset.filter]=e.target.value;applyMatchFilters();}
 if(e.target.id==='include-turbo'||e.target.id==='include-other'){
   if(!state.loaded)return;
   state.modes={turbo:$('#include-turbo').checked,other:$('#include-other').checked};
   loadProfile(state.profile.account_id,{preserveTab:true});
 }
});
$('#profile-form').addEventListener('submit',e=>{e.preventDefault();loadProfile($('#steam-input').value);});
$('#match-dialog').addEventListener('click',e=>{if(e.target===$('#match-dialog'))$('#match-dialog').close();});
$('.brand').addEventListener('click',e=>{
 e.preventDefault();syncUrl(true,true);try{localStorage.removeItem('bakarditos-session');}catch{}controller?.abort();clearFilterData();clearSearch();
 state.loaded=false;state.profile=null;state.wl=null;state.matches=[];state.heroStats=[];
 state.tab='overview';state.filters={};state.modes={turbo:false,other:false};appliedModes={...state.modes};
 state.busy=false;state.more=false;state.offset=0;
 $('#steam-input').value='';$('#load-button').disabled=false;setNotice();render();
});
render();
async function restoreSession(){
 if(typeof location.href!=='string')return;
 const url=new URL(location.href),id=accountId(url.searchParams.get('id')||'');
 if(!id)return;
 const tab=url.searchParams.get('tab');routing=true;
 state.modes={turbo:url.searchParams.get('turbo')==='1',other:url.searchParams.get('other')==='1'};
 try{
 $('#steam-input').value=id;await loadProfile(id,{preserveTab:true});
 if(state.loaded&&String(state.profile?.account_id)===id){state.tab=['overview','matches','heroes'].includes(tab)?tab:'overview';
 state.filters=Object.fromEntries(['period','hero','outcome','role','mode','patch'].filter(k=>url.searchParams.get(k)).map(k=>[k,url.searchParams.get(k)]));
 render();if(hasMatchFilters())await applyMatchFilters();}
 }finally{routing=false;}
}
window.addEventListener?.('popstate',()=>{
 const url=new URL(location.href);
 if(url.searchParams.has('id')){restoreSession();return;}
 controller?.abort();clearFilterData();clearSearch();state.loaded=false;state.profile=null;state.matches=[];state.heroStats=[];state.wl=null;state.tab='overview';state.filters={};state.modes={turbo:false,other:false};$('#steam-input').value='';setNotice();render();
});
restoreSession();
