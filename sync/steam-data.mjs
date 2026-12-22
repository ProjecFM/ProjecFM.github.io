// Restrict both the account and the network destinations. A key is never sent to Community or the image CDN.
export const alias='ProjecFM';
export const community='https://steamcommunity.com/id/'+alias+'/';
export const steamID=value=>typeof value==='string'&&/^7656119\d{10}$/.test(value);
const number=n=>Number.isFinite(+n)&&+n>=0?Math.floor(+n):0;
const app=n=>number(n)>0&&+n<4294967296?number(n):0;
export const imageURL=value=>{
 try{
  const u=new URL(value);
  if(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&/(^|\.)(steamstatic\.com|steamusercontent\.com|steamcommunity\.com|akamaihd\.net)$/i.test(u.hostname))return u.href;
 }catch{}
 return '';
};
function plain(value,max=800){
 const entities={quot:'"',amp:'&',apos:"'",lt:'<',gt:'>',nbsp:' '};
 return String(value||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,' ')
  .replace(/&(quot|amp|apos|lt|gt|nbsp|#\d+|#x[a-f\d]+);/gi,(_,key)=>{
   if(key[0]!=='#')return entities[key.toLowerCase()];
   const n=key[1]==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
   return n>=32&&n<=0x10ffff?String.fromCodePoint(n):' ';
  }).replace(/[ \t\r]+/g,' ').replace(/ *\n */g,'\n').trim().slice(0,max);
}
function tag(xml,name){
 return plain(xml.match(new RegExp('<'+name+'>([\\s\\S]*?)</'+name+'>','i'))?.[1]);
}
export function profileXML(xml){
 const id=tag(xml,'steamID64');
 if(!steamID(id))return null;
 const state=tag(xml,'onlineState');
 const recent=[];
 for(const match of xml.matchAll(/<mostPlayedGame>([\s\S]*?)<\/mostPlayedGame>/gi)){
   const v=match[1],appid=app(tag(v,'gameLink').match(/app\/(\d+)/)?.[1]);
   const mins=field=>Math.round(parseFloat(tag(v,field).replaceAll(',',''))*60)||0;
   if(appid)recent.push({appid,name:tag(v,'gameName'),minutes:mins('hoursOnRecord'),recent:mins('hoursPlayed'),last:0});
 }
 return {id,visible:tag(xml,'privacyState').toLowerCase()==='public',name:tag(xml,'steamID'),
    avatar:imageURL(tag(xml,'avatarFull')),bio:tag(xml,'summary'),state:state==='offline'?0:['online','ingame'].includes(state)?1:null,
    game:state==='ingame'?tag(xml,'gameName'):'',recent};
}
export function showcase(html){
 if(!html.includes('profile_page')&&!html.includes('profile_header'))return null;
 const level=html.match(/class="[^"]*friendPlayerLevelNum[^"]*"[^>]*>\s*(\d+)/)?.[1];
 const favourite=html.match(/class="[^"]*(?:favoritegame_showcase|favorite_game_showcase|showcase_favoritegame|showcase_content_favoritegame)[^"]*"[\s\S]{0,3500}?(?:store\.steampowered\.com\/app\/|data-appid=")(\d+)/i)?.[1];
 const bio=html.match(/class="profile_summary"[^>]*>([\s\S]*?)<\/div>/)?.[1];
 return {level:level===undefined?null:Number(level),favorite:app(favourite),bio:plain(bio)};
}
export function favoriteGame(customizations){
 if(!Array.isArray(customizations))return null;
 const favorite=customizations.find(c=>Number(c.customization_type)===6&&c.active!==false);
 return app(favorite?.slots?.[0]?.appid);
}
export function reviewList(html){
 const result=[];
 for(const part of html.split(/<div\s+class="review_box(?:\s[^"]*)?"/i).slice(1,21)){
   const appid=app(part.match(/\/recommended\/(\d+)/)?.[1]||part.match(/\/app\/(\d+)/)?.[1]);
   const content=plain(part.match(/class="(?:content|reviewText)"[^>]*>([\s\S]*?)<\/div>/i)?.[1],1200);
   const label=plain(part.match(/class="title"[^>]*>([\s\S]*?)<\/div>/i)?.[1]);
   const positive=/icon_thumbsDown|Not Recommended/i.test(part.slice(0,2200))?false:
     /icon_thumbsUp|^Recommended/i.test(label+' '+part.slice(0,2200))?true:null;
   if(appid&&content)result.push({appid,text:content,positive});
 }
 return result;
}
export function communityShots(html){
 const output=new Map();
 for(const part of html.split(/<a\s/gi)){
   const id=part.match(/sharedfiles\/filedetails\/\?id=(\d+)/i)?.[1];
   if(!id||!part.includes('<img'))continue;
   const img=imageURL(part.match(/<img[^>]+(?:data-src|src)="([^"]+)"/i)?.[1]?.replaceAll('&amp;','&'));
   if(img&&img.includes('/ugc/'))output.set(id,{id,appid:0,label:'',url:img});
   if(output.size>=48)break;
 }
 return [...output.values()];
}
export function screenshots(details,owner){
 if(!Array.isArray(details))return [];
 return details.filter(f=>String(f.creator)===owner&&Number(f.file_type)===5&&Number(f.visibility)===0&&!f.banned&&
   /^\d+$/.test(f.publishedfileid)).map(f=>({id:String(f.publishedfileid),appid:app(f.consumer_appid),label:plain(f.title,140),
   url:imageURL(f.preview_url)||imageURL(f.file_url)})).filter(f=>f.url).slice(0,48);
}
export function games(list){
 const unique=new Map();
 for(const v of list||[]){
  const appid=app(v.appid);
  if(appid)unique.set(appid,{appid,name:String(v.name||'App '+appid).slice(0,180),minutes:number(v.playtime_forever),
    recent:number(v.playtime_2weeks),last:number(v.rtime_last_played),stats:v.has_community_visible_stats!==false});
 }
 return [...unique.values()].sort((a,b)=>b.minutes-a.minutes);
}
export function trophies(raw){
 if(!raw?.success||!Array.isArray(raw.achievements))return null;
 const all=raw.achievements;
 const unlocked=all.filter(a=>a.achieved===1);
 return {total:all.length,done:unlocked.length,
   latest:unlocked.sort((a,b)=>b.unlocktime-a.unlocktime).slice(0,6).map(a=>({title:plain(a.name||a.apiname,140),time:number(a.unlocktime)}))};
}
export function steamClient(secret){
 const request=async(url,options)=>{
   let response;
   try{response=await fetch(url,{signal:AbortSignal.timeout(11000),...options})}
   catch{throw Error('连接超时或网络不可用')}
   if(!response.ok){
     await response.body?.cancel();
     throw Error('HTTP '+response.status);
   }
   return response;
 };
 return {
   async api(path,params){
     const url=new URL('https://api.steampowered.com/'+path+'/');
     url.search=new URLSearchParams(params);
     const res=await request(url,{redirect:'error',headers:{'x-webapi-key':secret,Accept:'application/json'}});
     try{return await res.json()}catch{throw Error('API 响应格式异常')}
   },
   async publicPage(path){
     const res=await request(community+path,{headers:{'Accept-Language':'en-US,en;q=0.8'}});
     if(new URL(res.url).hostname!=='steamcommunity.com')throw Error('社区资料不可用');
     return res.text();
   }
 };
}
