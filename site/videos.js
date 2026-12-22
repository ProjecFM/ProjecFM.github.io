import {$,node,icon,api,notice} from './common.js';
import {duration,category,metadata,cover,videoUrl,matches} from './video-ui.js';

function cinema(){
 const theater=$('#theater'),audio=$('audio'),frame=$('#frame');
 let resume=false,queue=[],index=0,timeout;
 function load(){
   const v=queue[index],iframe=node('iframe');
   iframe.title=v.title;
   iframe.src='https://player.bilibili.com/player.html?bvid='+v.bvid+'&autoplay=1&muted=0&danmaku=0&poster=1';
   iframe.allowFullscreen=true;
   iframe.allow='autoplay; fullscreen; picture-in-picture';
   iframe.referrerPolicy='strict-origin-when-cross-origin';
   clearTimeout(timeout);
   const loading=node('div','film-state');
   const hint=node('span','','正在连接 B 站…');
   loading.append(cover(v,true),hint);
   const unavailable=()=>{
     if(!frame.contains(iframe))return;
     clearTimeout(timeout);
     iframe.onload=null;iframe.remove();
     const retry=node('button','action','重新连接'),external=node('a','','前往 B 站观看 ↗');
     retry.onclick=load;
     external.href=videoUrl(v);external.target='_blank';external.rel='noopener noreferrer';
     const actions=node('div','v-actions');actions.append(retry,external);
     hint.textContent='暂时无法连接 B 站播放器';
     loading.append(actions);
   };
   iframe.onload=()=>{
     if(!frame.contains(iframe))return;
     clearTimeout(timeout);
     loading.remove();
   };
   iframe.onerror=unavailable;
   frame.replaceChildren(loading,iframe);
   timeout=setTimeout(unavailable,15000);
   $('#v-title').textContent=v.title;$('#cinema-meta').replaceChildren(metadata(v,true));
   $('#watch-bili').href=videoUrl(v);
   $('#film-prev').disabled=index===0;$('#film-next').disabled=index===queue.length-1;
 }
 const close=()=>{
   if(!theater.open)return;
   clearTimeout(timeout);
   frame.replaceChildren();theater.close();document.body.classList.remove('watching');
   if(resume)audio.play().catch(()=>notice('点击播放键即可继续听歌'));
   resume=false;
 };
 theater.oncancel=e=>{e.preventDefault();close()};
 $('#exit-film').onclick=close;
 $('#retry-film').onclick=load;
 theater.onclick=e=>{if(e.target===theater)close()};
 $('#film-prev').onclick=()=>{if(index>0){index--;load()}};
 $('#film-next').onclick=()=>{if(index<queue.length-1){index++;load()}};
 return {close,open(v,items){
   resume=!audio.paused&&!audio.ended;
   audio.pause();index=items.indexOf(v);queue=items;
   theater.showModal();document.body.classList.add('watching');load();
 }};
}
function feature(v,play){
 const hero=$('#feature'),thumb=node('button','v-art');
 thumb.setAttribute('aria-label','观看 '+v.title);thumb.append(cover(v,true));thumb.onclick=play;
 const info=node('div','v-intro'),mark=node('div','v-mark');
 mark.append(node('span','',v.pinned?'置顶精选':'本期精选'),node('span','',category(v)));
 const controls=node('div','v-actions'),watch=node('button','action');
 watch.innerHTML=icon('play');watch.append('影院播放');watch.onclick=play;
 const link=node('a','','B 站观看 ↗');link.href=videoUrl(v);link.target='_blank';link.rel='noopener noreferrer';
 controls.append(watch,link);
 info.append(mark,node('h3','',v.title),metadata(v,true),controls);
 hero.replaceChildren(info,thumb);
}
function tile(v,play){
 const card=node('button','video-card glass'),pic=node('div','v-thumb');
 pic.append(cover(v));
 const symbol=node('span','v-play');symbol.innerHTML=icon('play');pic.append(symbol);
 if(v.seconds)pic.append(node('span','v-time',duration(v.seconds)));
 const title=node('strong','',v.title);title.title=v.title;
 card.append(pic,title,metadata(v));
 card.onclick=play;
 return card;
}
export function videoPage(){
 const theater=cinema(),hero=$('#feature'),search=$('#v-query'),order=$('#v-order');
 const cats=$('#categories'),grid=$('#library'),empty=$('#v-empty'),pages=$('#pages');
 let items=[],filter='',page=1,fetchId=0,timer;
 const perPage=12;
 function filters(){
   const groups=[...new Set(items.map(category))].sort((a,b)=>Number(a==='其他')-Number(b==='其他'));
   if(!groups.includes(filter))filter='';
   cats.replaceChildren();
   for(const name of ['',...groups]){
     const button=node('button','',name||'全部');
     button.setAttribute('aria-pressed',String(filter===name));
     button.onclick=()=>{filter=name;page=1;filters();paint()};
     cats.append(button);
   }
 }
 function paint(){
   const all=items.filter(v=>(!filter||category(v)===filter)&&matches(v,search.value));
   if(order.value!=='default'){
     const prop={date:'date',old:'date',views:'views',long:'seconds'}[order.value];
     all.sort((a,b)=>order.value==='old'?a.date-b.date:b[prop]-a[prop]);
   }
   const show=all.length>0&&!search.value.trim()&&!filter&&order.value==='default';
   const rest=show?all.slice(1):all;
   const max=Math.max(1,Math.ceil(rest.length/perPage));
   page=Math.min(max,page);
   hero.hidden=!show||page!==1;
   if(!hero.hidden&&hero.dataset.active!==all[0].bvid){
     hero.dataset.active=all[0].bvid;
     feature(all[0],()=>theater.open(items[0],items));
   }
   $('#video-count').textContent=all.length+' 部';
   grid.replaceChildren();pages.replaceChildren();
   for(const item of rest.slice((page-1)*perPage,page*perPage))grid.append(tile(item,()=>theater.open(item,all)));
   empty.hidden=!!all.length;
   if(!all.length){
     empty.textContent=items.length?'没有匹配的视频。':'暂无可展示的投稿。';
     if(items.length){
       const reset=node('button','','清除筛选');
       reset.onclick=()=>{filter='';search.value='';order.value='default';filters();paint()};empty.append(reset);
     }
   }
   if(max<=1)return;
   function add(title,value){
     const btn=node('button','',title);
     if(value===page)btn.setAttribute('aria-current','page');
     btn.disabled=value<1||value>max;
     btn.onclick=()=>{
       page=value;paint();
       if(page===1)window.scrollTo(0,0);
       else $('.collection').scrollIntoView({block:'start'});
     };
     pages.append(btn);
   }
   add('‹',page-1);
   for(let n=1;n<=max;n++){
     if(max<=7||n===1||n===max||Math.abs(page-n)<=1)add(String(n),n);
     else if(n===page-2||n===page+2)pages.append(node('span','','…'));
   }
   add('›',page+1);
 }
 search.oninput=order.onchange=()=>{page=1;paint()};
 async function fetchVideos(){
   const id=++fetchId;
   try{
     const result=await api('videos');
     if(id!==fetchId)return;
     items=result.items;hero.dataset.active='';filters();paint();
     if(result.info.running){
       if(!items.length)empty.textContent='正在从 B 站同步投稿…';
       timer=setTimeout(fetchVideos,3500);
     }else if(!items.length)empty.textContent='暂时没有可展示的投稿，可前往 B 站个人空间查看。';
   }catch(e){if(id===fetchId){empty.textContent=e.message;empty.hidden=false}}
 }
 return visible=>{
   document.body.classList.toggle('gallery-open',visible);
   clearTimeout(timer);fetchId++;
   if(visible)fetchVideos();else theater.close();
 };
}
