import {$,node,icon,api,notice} from './common.js';

const base='https://steamcommunity.com/id/ProjecFM/';
const symbols={
 pad:'<path d="M8 5h8q4 0 5 6l1 5c.5 3-2 4-4 2l-3-3H9l-3 3c-2 2-4.5 1-4-2l1-5q1-6 5-6Z"/><path d="M6 10h4M8 8v4m7-1h.2M18 9h.2"/>',
 cup:'<path d="M7 3h10v6a5 5 0 0 1-10 0Zm5 11v6m-4 1h8M7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5"/>',
 photo:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.6"/><path d="m4 18 5-5 3 3 4-5 5 5"/>',
 pen:'<path d="M5 4h8M4 5v15h15v-9M9 15l1-4L19 2l3 3-9 9Z"/>',
 heart:'<path d="M12 21 3 12C-2 5 7-1 12 6c5-7 14-1 9 6Z"/>',
 chart:'<path d="M3 20h18M6 16v-5m6 5V4m6 12V7"/>'
};
const glyph=key=>{
 const span=node('span','s-symbol');
 span.innerHTML=symbols[key]?'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+symbols[key]+'</svg>':icon(key);
 return span;
};
const link=(label,url,cls='')=>{
 const el=node('a',cls,label);el.href=url;el.target='_blank';el.rel='noopener noreferrer';return el;
};
const button=(label,fn,cls='')=>{const el=node('button',cls,label);el.onclick=fn;return el};
const hours=min=>Number((min/60).toFixed(1)).toLocaleString('zh-CN');
const playTime=min=>min>0&&min<60?min+' 分钟':hours(min)+' 小时';
const sum=(games,key)=>games.reduce((n,v)=>n+v[key],0);
const date=seconds=>new Date(seconds*1000).toLocaleDateString('zh-CN');
const store=id=>'https://store.steampowered.com/app/'+id+'/';
function artwork(id,kind='header'){
 const img=node('img');img.alt='';img.loading=kind==='header'?'lazy':'eager';img.referrerPolicy='no-referrer';
 const sources=['https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+id+'/'+kind+'.jpg',
   'https://cdn.akamai.steamstatic.com/steam/apps/'+id+'/'+kind+'.jpg','./assets/steamHero.webp'];
 img.onerror=()=>{if(sources.length)img.src=sources.shift();else img.remove()};
 img.src=sources.shift();return img;
}
function heading(text,meta=''){
 const header=node('div','s-heading');header.append(node('h3','',text),node('span','',meta));return header;
}
const empty=(text,label,path)=>{
 const box=node('div','glass s-empty');box.append(node('p','',text),link(label+' ↗',base+path));return box;
};
function destinations(){
 const container=node('div','s-gates');
 for(const [label,caption,path,type] of [['游戏库','查看所有游戏与游玩时长','games/?tab=all','pad'],['个人评测','阅读在 Steam 发布的评测','recommended/','pen'],['截图墙','浏览游戏中的精彩瞬间','screenshots/','photo']]){
   const entry=link('',base+path,'s-gate glass');
   const copy=node('div');copy.append(node('h3','',label),node('p','',caption));
   entry.append(glyph(type),copy,node('span','s-out','↗'));container.append(entry);
 }
 return container;
}
export function steamPage(){
 const content=$('#s-content'),dialog=$('#steam-dialog'),detail=$('#s-detail'),carousel=$('#s-carousel'),art=$('#steam-art');
 const tabs=['概览','游戏库','成就','评测','截图'];
 let active=false,requestID=0,artRequest=0,timer,rotation,tab=0,query='',sort='minutes',limit=12,onlyPerfect=false,slide=0;
 let info,games=[],recent=[],awards={},all=new Map(),fingerprint='';
 const close=()=>dialog.close();
 $('#steam-dialog button.close').onclick=close;
 dialog.addEventListener('click',e=>{if(e.target===dialog)close()});
 dialog.onclose=()=>{detail.replaceChildren();document.body.classList.remove('steam-zoom')};
 function enlarge(...nodes){
   detail.replaceChildren(...nodes);dialog.showModal();document.body.classList.add('steam-zoom');
 }
 function gameDetail(game){
   const id=game.appid,stats=awards[id];
   const wrap=node('div','s-modal-text');wrap.append(node('h2','',game.name));wrap.firstChild.id='s-d-title';
   wrap.append(node('p','',playTime(game.minutes)+' 总时长 · 近两周 '+playTime(game.recent)));
   if(game.last)wrap.append(node('p','','上次游玩于 '+date(game.last)));
   if(stats){
     wrap.append(heading('成就进度',stats.done+' / '+stats.total));
     for(const item of stats.latest){
       const earned=node('div','s-earned');
       earned.append(glyph('cup'),node('span','',item.title),node('time','',item.time?date(item.time):''));wrap.append(earned);
     }
     wrap.append(link('全部成就 ↗',base+'stats/'+id+'/?tab=achievements','s-ext'));
   }
   wrap.append(link('Steam 商店 ↗',store(id),'s-ext'));
   enlarge(artwork(id),wrap);
 }
 function renderHero(){
   $('#s-name').textContent=info.name;
   const avatar=$('#s-avatar');
   if(!info.avatar){avatar.hidden=true;avatar.removeAttribute('src')}
   else if(avatar.src!==info.avatar){
     avatar.hidden=true;avatar.onerror=()=>avatar.hidden=true;
     avatar.onload=()=>avatar.hidden=false;avatar.src=info.avatar;
   }
   const status=$('#s-status');status.replaceChildren();
   if(info.state!==null){
     const state=['离线','在线','忙碌','离开','暂离','想交易','想玩游戏'][info.state]||'在线';
     status.append(node('span',info.game?'in-game':info.state?'online':'offline',info.game?'同步时正在玩 '+info.game:'同步时'+state));
   }
   if(info.level!==null)status.append(node('span','s-level','Lv. '+info.level));
   if(!status.childElementCount)status.append(node('span','','steamcommunity.com/id/ProjecFM'));
   const bio=$('#s-bio');bio.hidden=!info.bio;bio.textContent=info.bio;bio.title=info.bio;
   artRequest++;clearInterval(rotation);art.replaceChildren();carousel.replaceChildren();
   const pool=[...new Set([info.favorite,...recent.map(g=>g.appid),...games.filter(g=>g.minutes).map(g=>g.appid)])].filter(id=>all.has(id)).slice(0,6);
   carousel.hidden=!pool.length;
   if(!pool.length)return;
   const go=()=>{
     const game=all.get(pool[slide%pool.length]),img=artwork(game.appid,'library_hero');
     const token=++artRequest;
     art.replaceChildren();
     img.onload=()=>{
       if(active&&token===artRequest&&!img.src.endsWith('steamHero.webp'))art.replaceChildren(img);
     };
     const pick=button(game.name,()=>gameDetail(game),'s-feature-name');
     carousel.replaceChildren(pick);
     if(pool.length>1){
       const advance=button('',()=>{slide=(slide+1)%pool.length;go()},'s-skip');advance.innerHTML=icon('next');
       advance.title='切换背景';advance.setAttribute('aria-label','切换背景');carousel.append(advance);
     }
   };
   go();
   if(pool.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     rotation=setInterval(()=>{if(!document.hidden&&!dialog.open&&window.scrollY<440){slide=(slide+1)%pool.length;go()}},11000);
   }
 }
 function metrics(){
   const box=node('div','s-figures glass');
   const trophies=Object.values(awards),finished=trophies.filter(v=>v.total===v.done).length;
   const chunk=(type,label,value,unit,idx)=>{
     const b=button('',()=>select(idx));
     const copy=node('span','s-value'),num=node('strong','',value??'—');
     copy.append(node('span','',label),num);if(value!==null)num.append(node('em','',unit));b.append(glyph(type),copy);box.append(b);
   };
   chunk('pad','游戏库',info.owned?games.length.toLocaleString():null,'款',1);
   chunk('clock','累计游玩',info.owned?hours(sum(games,'minutes')):null,'小时',1);
   chunk('chart','近两周',info.recent||info.owned?hours(sum(recent,'recent')):null,'小时',0);
   chunk('cup',info.progress.checked<info.progress.eligible?'已解锁成就 · 同步中':'已解锁成就',trophies.length?sum(trophies,'done').toLocaleString():null,'个',2);
   chunk('heart','全成就游戏',trophies.length?finished:null,'款',2);
   return box;
 }
 function trophyLine(v){
   const progress=node('div','s-progress'),bar=node('div');
   bar.style.width=v.done/v.total*100+'%';progress.append(bar);
   return progress;
 }
 function gameCard(game,isAward=false){
   const btn=button('',()=>gameDetail(game),'s-game glass'),caption=node('div','s-copy');
   const poster=node('div','s-poster');poster.append(artwork(game.appid));
   const name=node('strong','',game.name);name.title=game.name;
   const v=awards[game.appid];
   caption.append(name,node('p','',isAward&&v?'成就 '+v.done+' / '+v.total:playTime(game.minutes)));
   if(v){
     if(v.total===v.done)poster.append(node('span','s-perfect','全成就'));
     if(isAward)caption.append(trophyLine(v));
   }
   btn.append(poster,caption);return btn;
 }
 function rank(){
   const items=games.filter(v=>v.minutes).slice(0,6);
   if(!items.length)return empty('还没有可显示的累计时长','前往游戏库','games/?tab=all');
   const box=node('div','glass s-rank');
   box.append(heading('时长排行','TOP '+items.length));
   items.forEach((g,i)=>{
     const entry=button('',()=>gameDetail(g),'s-rank-row');
     const part=node('span','s-rank-info'),line=node('span','s-rank-label');
     line.append(node('span','',g.name),node('b','',playTime(g.minutes)));
     const bar=node('span','s-bar');bar.style.width=Math.max(.6,g.minutes/items[0].minutes*100)+'%';
     part.append(line,bar);entry.append(node('em','',String(i+1).padStart(2,'0')),part);box.append(entry);
   });
   return box;
 }
 function overview(root){
   const top=node('div','s-grid-dashboard');
   const last=node('div','s-most glass');
   last.append(heading('最近游玩','近 14 天'));
   if(!recent.length)last.append(node('p','s-notice',info.recent?'近两周没有游玩记录。':'暂未获得近期记录。'));
   for(const game of recent.slice(0,4)){
     const row=button('',()=>gameDetail(game),'s-recent');
     const copy=node('span');copy.append(node('strong','',game.name),node('span','',playTime(game.recent)));
     row.append(artwork(game.appid),copy);last.append(row);
   }
   top.append(last,rank());root.append(top);
   if(games.length){
     const dist=node('div','s-distribution glass');dist.append(heading('游玩时长分布','按游戏数量'));
     const stops=[0,1,600,6000,Infinity],captions=['未游玩','不足 10 小时','10 至不足 100 小时','100 小时及以上'];
     const bar=node('div','s-stacked'),legend=node('div','s-legend');
     captions.forEach((name,i)=>{
       const count=games.filter(g=>g.minutes>=stops[i]&&g.minutes<stops[i+1]).length;
       const span=node('span');span.style.width=count/games.length*100+'%';span.title=name+' · '+count+' 款';
       const note=node('span','',name+' · '+count);legend.append(note);bar.append(span);
     });
     dist.append(bar,legend);root.append(dist);
   }
   if(info.favorite){
     const favorite=all.get(info.favorite);
     root.append(heading('最喜爱的游戏','Steam 展柜'));
     if(favorite)root.append(gameCard(favorite));
     else{const a=link('',store(info.favorite),'s-favorite');a.append(artwork(info.favorite));root.append(a)}
   }
 }
 function collection(root,achievements){
   const head=node('div','s-filter'),search=node('input');
   search.type='search';search.value=query;search.placeholder='搜索游戏名称';search.setAttribute('aria-label',search.placeholder);
   head.append(search);
   const toggle=button('仅全成就',()=>{onlyPerfect=!onlyPerfect;limit=12;paint()});
   if(achievements)head.append(toggle);
   const order=node('select');order.setAttribute('aria-label','排列游戏');
   for(const [id,name] of [['minutes','累计时长'],['recent','近两周时长'],['last','最近启动'],['name','游戏名称']])order.add(new Option(name,id));
   order.value=sort;head.append(order);
   const grid=node('div','s-game-grid'),summary=node('p','s-notice');
   const more=button('显示更多',()=>{limit+=12;paint()},'s-more');
   function paint(){
     toggle.setAttribute('aria-pressed',String(onlyPerfect));
     const list=games.filter(g=>{
       const v=awards[g.appid];
       if(achievements&&(!v||onlyPerfect&&v.done!==v.total))return false;
       return g.name.toLowerCase().includes(query.toLowerCase().trim());
     });
     list.sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,'zh-CN'):b[sort]-a[sort]);
     summary.textContent='共 '+list.length+' 款'+(achievements?' · 已检查 '+info.progress.checked+' / '+info.progress.eligible+' 款有游玩记录的游戏':'');
     if(!list.length)summary.textContent+=query?' · 未找到匹配结果':achievements?' · 暂无符合条件的成就记录':' · 暂无可用游戏';
     more.hidden=list.length<=limit;
     grid.replaceChildren(...list.slice(0,limit).map(g=>gameCard(g,achievements)));
   }
   search.oninput=()=>{query=search.value;limit=12;paint()};
   order.onchange=()=>{sort=order.value;limit=12;paint()};
   root.append(head,summary,grid,more);paint();
 }
 function reviews(root){
   if(!info.reviews.length){root.append(empty('暂时没有同步到公开评测。','在 Steam 查看评测','recommended/'));return}
   for(const review of info.reviews){
     const box=node('article','s-review glass'),copy=node('div');
     const stance=review.positive===true?'推荐':review.positive===false?'不推荐':'评测';
     copy.append(heading(all.get(review.appid)?.name||'Steam 评测',stance),node('p','',review.text),link('在 Steam 阅读 ↗',base+'recommended/'+review.appid+'/'));
     box.append(artwork(review.appid),copy);root.append(box);
   }
 }
 function shots(root){
   if(!info.shots.length){root.append(empty('暂时没有同步到公开截图。','在 Steam 查看截图','screenshots/'));return}
   const wall=node('div','s-wall');
   info.shots.forEach((shot,i)=>{
     const title=shot.label||all.get(shot.appid)?.name||'截图 '+(i+1);
     const img=node('img');img.alt=title;img.loading='lazy';img.src=shot.url;
     img.onerror=()=>{img.alt=title+' · 图片加载失败，可点击查看原帖'};
     const btn=button('',()=>{
       const wrap=node('div','s-modal-text'),label=node('h2','',title);label.id='s-d-title';
       wrap.append(label,link('在 Steam 查看 ↗','https://steamcommunity.com/sharedfiles/filedetails/?id='+shot.id,'s-ext'));
       enlarge(img.cloneNode(),wrap);
     });
     btn.append(img);wall.append(btn);
   });root.append(wall);
 }
 function select(idx,keep=false){
   tab=idx;
   if(!keep){query='';limit=12;onlyPerfect=false}
   document.querySelectorAll('.steam-tabs button').forEach((el,n)=>el.setAttribute('aria-pressed',String(idx===n)));
   const area=$('#s-tabpanel');area.replaceChildren();
   if(tab===0)overview(area);
   else if(tab===1||tab===2)collection(area,tab===2);
   else if(tab===3)reviews(area);
   else shots(area);
 }
 function render(){
   renderHero();content.replaceChildren();
   if(!info.owned&&!info.recent&&!info.reviews.length&&!info.shots.length&&!info.favorite){
     content.append(heading('Steam 社区',''),destinations());
   }else{
     const bar=node('div','steam-tabs');
     tabs.forEach((label,i)=>bar.append(button(label,()=>select(i))));
     const area=node('div');area.id='s-tabpanel';
     content.append(metrics(),bar,area);select(tab,true);
   }
   $('#s-updated').textContent=info.visible===false?'个人资料未公开':info.updated?
     `资料更新于 ${new Date(info.updated).toLocaleString('zh-CN',{dateStyle:'medium',timeStyle:'short'})}`+(info.libraryTime?' · 游戏库 '+new Date(info.libraryTime).toLocaleString('zh-CN',{dateStyle:'medium',timeStyle:'short'}):''):'尚未同步个人数据，可通过上方入口前往 Steam。';
 }
 async function refresh(){
   const id=++requestID;
   try{
     const result=await api('steam');
     if(id!==requestID||!active)return;
     if(!result.data.presence||Date.now()-result.data.presence>45*60000){
       result.data.state=null;result.data.game='';
     }
     const signature=JSON.stringify([result.data,result.progress]);
     const interacting=content.contains(document.activeElement)&&document.activeElement.matches('input,select,button:focus-visible');
     if(fingerprint!==signature&&!dialog.open&&!interacting){
       fingerprint=signature;info={...result.data,progress:result.progress};
       games=info.owned||[];recent=info.recent??games.filter(g=>g.recent).sort((a,b)=>b.recent-a.recent);
       awards=info.awards;
       all=new Map([...recent,...games].map(g=>[g.appid,g]));
       render();
     }
     timer=setTimeout(refresh,5*60000);
   }catch(e){if(active&&id===requestID){notice(e.message);timer=setTimeout(refresh,30000)}}
 }
 return show=>{
   active=show;requestID++;artRequest++;clearTimeout(timer);clearInterval(rotation);
   document.body.classList.toggle('steam-open',active);
   if(active){fingerprint='';refresh()}else if(dialog.open)close();
 };
}
