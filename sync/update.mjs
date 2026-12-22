// Runs in the GitHub Pages build. Only site/ is served, .state/ is disposable.
import {readFileSync,writeFileSync,mkdirSync,existsSync,rmSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {DatabaseSync} from 'node:sqlite';
import {loadArchive,bv} from './archive.mjs';
import {steamSpace} from './steam.mjs';

export const digest=value=>createHash('sha256').update(value).digest('hex');
export const counts=(videos,steam)=>({videos:videos.items.length,games:steam.data.owned?.length??null});
const read=path=>JSON.parse(readFileSync(path,'utf8'));
function cached(path){try{return read(path)}catch{return null}}
function write(path,data){writeFileSync(path,JSON.stringify(data))}

export function mergeArchive(previous,fresh,selection){
 const hidden=new Set(selection.excluded);
 const keep=new Set(selection.manual);
 const map=new Map();
 const complete=fresh.items.length===fresh.total;
 for(const item of previous.items){
   if(!complete||keep.has(item.bvid))map.set(item.bvid,item);
 }
 const original=new Map(previous.items.map(v=>[v.bvid,v]));
 for(const item of fresh.items){
   if(!bv.test(item.bvid)||hidden.has(digest(item.bvid)))continue;
   const old=original.get(item.bvid);
   const cover=item.cover||old?.cover||'';
   map.set(item.bvid,{...item,cover,poster:cover===old?.cover?old?.poster:'',
     pinned:old?.pinned||false,category:old?.category||''});
 }
 const items=[...map.values()].filter(x=>!hidden.has(digest(x.bvid)));
 const weight=x=>selection.weights[x.bvid]||0;
 items.sort((a,b)=>Number(b.pinned)-Number(a.pinned)||weight(b)-weight(a)||b.date-a.date||(a.bvid<b.bvid?-1:1));
 return {info:{uid:previous.info.uid,completed:Date.now(),running:false},items};
}
async function steamUpdate(seed,cache,key,client,delay){
 const db=new DatabaseSync(':memory:');
 try{
   const data=cache||{...seed.data,awards:Object.fromEntries(Object.entries(seed.data.awards).map(([id,value])=>[id,{value,checked:seed.data.libraryTime||0}]))};
   db.exec('CREATE TABLE steam_space(id INTEGER PRIMARY KEY,snapshot TEXT NOT NULL)');
   db.prepare('INSERT INTO steam_space VALUES (1,?)').run(JSON.stringify(data));
   const service=steamSpace(db,'.',{automatic:false,keys:{version:()=>'actions',read:async()=>key},resume:true,client,delay});
   await service.tick();
   const status=service.read(true);
   if(status.warning)console.warn('::warning::Steam 暂未更新，保留可用快照');
   if(status.issues.length)console.warn('::warning::Steam 部分栏目暂不可用');
   return {display:service.read(),cache:JSON.parse(db.prepare('SELECT snapshot FROM steam_space').get().snapshot)};
 }finally{db.close()}
}
export async function refresh(root,{key=process.env.STEAM_WEB_API_KEY?.trim(),archive=loadArchive,client,delay=900,force=false,retryDelay=5000}={}){
 const state=join(root,'.state'),content=join(root,'site','content');
 mkdirSync(state,{recursive:true});
 const file=name=>join(content,name+'.json');
 const site=read(file('site'));
 const selection=read(join(root,'sync','selection.json'));
 const cache=name=>join(state,name+'.json');
 let videos=cached(cache('videos'))||read(file('videos'));
 if(force||!videos.info.completed||Date.now()-videos.info.completed>=55*60000){
   try{
     let fresh;
     try{fresh=await archive()}catch(e){
       if(!e?.retryable)throw e;
       await wait(retryDelay);
       fresh=await archive();
     }
     videos=mergeArchive(videos,fresh,selection);
     if(fresh.items.length<fresh.total)console.warn('::warning::B 站返回 '+fresh.items.length+' / '+fresh.total+' 条，已合并到上次的列表');
   }catch(e){
     // Only expose local labels and numeric status codes in public Actions logs.
     const reason=/^(?:HTTP \d{3}|API -?\d{1,16}|网络连接失败或超时|响应格式异常|无数据)$/.test(e?.archiveStatus)?e.archiveStatus:'列表不完整';
     console.warn('::warning::B 站暂不可用（'+reason+'），保留上次的列表');
   }
 }
 const used=new Set();
 for(const v of videos.items){
   if(!bv.test(v.bvid))throw Error('Invalid video identifier');
   const name='./covers/'+v.bvid+'.webp';
   if(v.poster!==name||!existsSync(join(root,'site',name))){
     v.poster='';
   }else used.add(v.bvid+'.webp');
 }
 const folder=join(root,'site','covers');
 if(existsSync(folder))for(const name of readdirSync(folder)){
   if(/^BV[0-9A-Za-z]{10}\.webp$/.test(name)&&!used.has(name))rmSync(join(folder,name));
 }
 write(cache('videos'),videos);
 let steam=read(file('steam'));
 if(key){
   const result=await steamUpdate(steam,cached(cache('steam')),key,client,delay);
   steam=result.display;
   write(cache('steam'),result.cache);
 }else{
   console.warn('::notice::未设置 STEAM_WEB_API_KEY，仅使用本地导出的 Steam 资料');
 }
 site.counts=counts(videos,steam);
 write(file('site'),site);write(file('videos'),videos);write(file('steam'),steam);
 console.log('Site snapshot:',site.counts.videos,'videos,',site.counts.games??'unknown','games');
 return {site,videos,steam};
}
if(import.meta.filename===resolve(process.argv[1]||''))await refresh(join(import.meta.dirname,'..'),{force:process.env.GITHUB_EVENT_NAME==='workflow_dispatch'});
