import {setTimeout as pause} from 'node:timers/promises';
import {alias,steamID,steamClient,profileXML,showcase,favoriteGame,reviewList,communityShots,screenshots,games,trophies,imageURL} from './steam-data.mjs';

const minute=60000,hour=60*minute;
const blank=()=>({id:'',name:alias,bio:'',avatar:'',state:null,level:null,game:'',favorite:0,
 visible:null,owned:null,recent:null,awards:{},reviews:[],shots:[],updated:0,presence:0,libraryTime:0});
const errorName=err=>({
 'HTTP 401':'Steam 拒绝了密钥，请检查配置','HTTP 403':'Steam 拒绝请求，请检查密钥与资料权限',
 'HTTP 429':'Steam 暂时限流，稍后自动重试','Steam 账号不匹配':'Steam 账号不匹配',
 '无法解析个人链接':'无法解析个人链接','密钥无效':'密钥格式无效，请在本机重新配置',
 '无法解密':'请用保存密钥时的 Windows 用户启动网站'
})[err.message]||'未能连接 Steam，稍后自动重试';
export function steamSpace(db,dir,{automatic=true,keys={version:()=>"none",read:async()=>""},resume=false,client=steamClient,delay=900,now=Date.now}={}){
 db.exec('CREATE TABLE IF NOT EXISTS steam_space(id INTEGER PRIMARY KEY, snapshot TEXT NOT NULL)');
 const saved=db.prepare('SELECT snapshot FROM steam_space WHERE id=1').get();
 let data=saved?JSON.parse(saved.snapshot):blank();
 let running=false,lastCheck=0,warning='',configured=false,version='',secret='',due=0,fullDue=0,awardDue=0,issues=[],disabled=false;
 const persist=()=>db.prepare('INSERT OR REPLACE INTO steam_space(id,snapshot) VALUES(1,?)').run(JSON.stringify(data));
 const update=(obj)=>{data={...data,...obj};persist()};
 const connect=async stamp=>{
   secret='';configured=false;
   const next=await keys.read();
   disabled=next===null;
   if(next===null){
     data=blank();persist();version=stamp;warning='';issues=[];lastCheck=0;return;
   }
   if(next&&!/^[a-f0-9]{32}$/i.test(next))throw Error('密钥无效');
   if(!next&&(data.libraryTime||data.owned)){data=blank();persist()}
   secret=next;configured=!!secret;version=stamp;
   fullDue=resume&&data.visible&&data.id&&data.libraryTime?data.libraryTime+55*minute:0;
   awardDue=0;due=0;warning='';
 };
 function keepID(id){
   if(!steamID(id))throw Error('无法解析个人链接');
   if(data.id&&data.id!==id)throw Error('Steam 账号不匹配');
 }
 function hide(id,name){
   data={...blank(),id,name:name||alias,updated:now(),visible:false};persist();
 }
 async function communityData(web,profile){
   const tasks=[
     web.publicPage('?l=english').then(html=>{
       const block=showcase(html);
       if(!block)throw Error();
       return block;
     }),
     web.publicPage('recommended/?l=english').then(html=>{
       if(!/review_box|profile_.*review|no reviews|reviewed any/i.test(html))throw Error();
       return reviewList(html);
     }),
     web.publicPage('screenshots/?l=english').then(html=>{
       if(!/screenshot|sharedfiles/i.test(html))throw Error();
       return communityShots(html);
     })
   ];
   const [home,reviews,shots]=await Promise.allSettled(tasks);
   const extras={};
   if(home.value){
     extras.bio=home.value.bio||profile?.bio||'';
     if(home.value.level!==null)extras.level=home.value.level;
     extras.favorite=home.value.favorite;
   }else if(profile)extras.bio=profile.bio;
   if(reviews.status==='fulfilled')extras.reviews=reviews.value;else issues.push('社区评测');
   if(shots.status==='fulfilled')extras.shots=shots.value;
   if(!home.value)issues.push('社区展柜');
   if(!configured&&shots.status!=='fulfilled')issues.push('社区截图');
   return extras;
 }
 async function publicOnly(web){
   const p=profileXML(await web.publicPage('?xml=1'));
   if(version!==keys.version())return;
   if(!p)throw Error('无法解析个人链接');
   keepID(p.id);
   if(!p.visible){hide(p.id,p.name);return}
   update({...p,recent:p.recent.length?p.recent:null,updated:now(),presence:now()});
   const extras=await communityData(web,p);
   if(version===keys.version())update(extras);
 }
 async function identity(web){
   let id=data.id;
   if(!id||now()>=fullDue){
     const result=await web.api('ISteamUser/ResolveVanityURL/v1',{vanityurl:alias});
     id=result.response?.steamid;keepID(id);
   }
   const result=await web.api('ISteamUser/GetPlayerSummaries/v2',{steamids:id});
   const player=result.response?.players?.find(v=>v.steamid===id);
   if(version!==keys.version())return false;
   if(!player)throw Error('无法解析个人链接');
   if(player.communityvisibilitystate!==3){hide(id,player.personaname);fullDue=0;awardDue=0;return false}
   update({id,visible:true,name:String(player.personaname||alias).slice(0,120),avatar:imageURL(player.avatarfull),
      state:Number.isInteger(player.personastate)?player.personastate:null,game:String(player.gameextrainfo||'').slice(0,150),presence:now(),updated:now()});
   return true;
 }
 async function full(web){
   const steamid=data.id;
   const api=(name,extra={})=>web.api(name,{steamid,...extra}).then(v=>v.response);
   const [owned,recent,level,files,extra,custom]=await Promise.allSettled([
     api('IPlayerService/GetOwnedGames/v1',{include_appinfo:1,include_played_free_games:1,l:'schinese'}),
     api('IPlayerService/GetRecentlyPlayedGames/v1',{count:0}),
     api('IPlayerService/GetSteamLevel/v1'),
     api('IPublishedFileService/GetUserFiles/v1',{appid:0,filetype:4,page:1,numperpage:48,return_previews:1,return_details:1}),
     communityData(web),
     api('IPlayerService/GetProfileCustomization/v1',{include_inactive_customizations:0})
   ]);
   if(keys.version()!==version)return;
   const patch={...extra.value};
   const favorite=favoriteGame(custom.value?.customizations);
   if(favorite!==null)patch.favorite=favorite;
   if(owned.status==='fulfilled'){
     const list=owned.value;
     patch.owned=Array.isArray(list?.games)||list?.game_count===0?games(list.games):null;
     patch.libraryTime=now();
     const ids=new Set(patch.owned?.map(g=>String(g.appid)));
     patch.awards=Object.fromEntries(Object.entries(data.awards).filter(([id])=>ids.has(id)));
   }else issues.push('游戏库');
   if(recent.status==='fulfilled'){
     patch.recent=Array.isArray(recent.value?.games)||recent.value?.total_count===0?
       games(recent.value?.games).sort((a,b)=>b.recent-a.recent):null;
   }else issues.push('最近游玩');
   if(Number.isInteger(level.value?.player_level))patch.level=level.value.player_level;
   else if(!Number.isInteger(patch.level))issues.push('等级');
   const shots=screenshots(files.value?.publishedfiledetails,steamid);
   if(shots.length)patch.shots=shots;
   else if(files.value?.total===0&&!patch.shots)patch.shots=[];
   else if(!patch.shots)issues.push('截图');
   update(patch);
   fullDue=now()+(owned.status==='fulfilled'?hour:10*minute);
 }
 function eligible(){
   return (data.owned||[]).filter(g=>g.stats&&(g.minutes>0||g.last>0));
 }
 async function achievements(web){
   const outdated=eligible().filter(g=>{
     const cached=data.awards[g.appid];
     return !cached||now()-cached.checked>(g.recent?3:24)*hour;
   }).sort((a,b)=>(data.awards[a.appid]?.checked||0)-(data.awards[b.appid]?.checked||0)||b.recent-a.recent);
   awardDue=now()+(outdated.length>25?minute:10*minute);
   let consecutive=0;
   for(const g of outdated.slice(0,25)){
     if(version!==keys.version())return;
     try{
       const response=await web.api('ISteamUserStats/GetPlayerAchievements/v1',{steamid:data.id,appid:g.appid,l:'schinese'});
       if(version!==keys.version())return;
       const value=trophies(response.playerstats);
       data.awards[g.appid]={checked:now(),value};
       consecutive=0;
     }catch(e){
       if(e.message==='HTTP 400'||e.message==='HTTP 403'){
         data.awards[g.appid]={checked:now(),value:null};
       }else if(e.message==='HTTP 429'||++consecutive>=3){
         awardDue=now()+15*minute;
         if(!issues.includes('游戏成就'))issues.push('游戏成就');
         break;
       }
     }
     persist();
     if(delay)await pause(delay);
   }
 }
 async function tick(force=false){
   const stamp=keys.version(),changed=stamp!==version;
   if(running||(!changed&&!force&&now()<due&&(!configured||!data.visible||now()<awardDue)))return;
   running=true;
   try{
     if(changed||(!disabled&&!secret&&stamp!=='none'))await connect(stamp);
     if(disabled){due=Infinity;return}
     const web=client(secret);
     if(force||now()>=due){
       lastCheck=now();
       if(force)fullDue=0;
       if(now()>=fullDue)issues=[];
       if(!secret){
         await publicOnly(web);
         due=now()+30*minute;
       }else{
         const visible=await identity(web);
         due=now()+3*minute;
         if(visible&&now()>=fullDue)await full(web);
       }
       warning='';
     }
     if(configured&&data.visible&&now()>=awardDue)await achievements(web);
   }catch(e){
     warning=errorName(e);
     if(!version||stamp!==version)version=stamp;
     due=now()+10*minute;awardDue=due;
   }finally{
     running=false;
     if(automatic&&keys.version()!==version)queueMicrotask(run);
   }
 }
 function read(admin=false){
   const awards={};
   for(const [id,item] of Object.entries(data.awards))if(item.value?.total)awards[id]=item.value;
   const stale=!data.presence||now()-data.presence>(configured?8:40)*minute;
   const display={...data,awards,state:stale?null:data.state,game:stale?'':data.game};
   const progress={checked:Object.keys(data.awards).length,eligible:eligible().length};
   return {data:display,progress,running,...admin?{configured,disabled,warning,issues,lastCheck,due:Number.isFinite(due)?due:0}:{}};
 }
 const run=()=>tick().catch(()=>{warning='同步暂不可用'});
 if(automatic){run();setInterval(run,15000).unref()}
 return {tick,read,start(){if(!running)tick(true).catch(()=>{warning='同步暂不可用'})}};
}
