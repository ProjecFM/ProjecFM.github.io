import {$,$$,node,icon,icons,api,notice} from './common.js';
import {sky} from './space.js';
import {videoPage} from './videos.js';
import {steamPage} from './steam.js';
icons();
const clock=()=>{
 const date=new Date();
 $('#date').textContent=date.toLocaleDateString('sv-SE').replaceAll('-','.');
 $('#time').textContent=date.toTimeString().slice(0,8);
};
clock();setInterval(clock,1000);
function label(button,title,symbol){
 button.title=title;button.setAttribute('aria-label',title);button.innerHTML=icon(symbol);
}
if(!document.fullscreenEnabled)$('#fullscreen').hidden=true;
$('#fullscreen').onclick=async()=>{
 try{await(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())}
 catch{notice('当前浏览器暂不支持全屏')}
};
document.onfullscreenchange=()=>document.fullscreenElement?label($('#fullscreen'),'退出全屏','shrink'):label($('#fullscreen'),'全屏','expand');

function playlist(tracks){
 const audio=$('audio'),list=$('#playlist'),progress=$('#progress'),volume=$('#volume');
 let index=0;
 function switchSong(i,play=true){
   index=(i+tracks.length)%tracks.length;
   const track=tracks[index];
   $('#song').textContent=track.title;$('#artist').textContent=track.artist;
   $('#cover').src=track.cover;audio.src=track.src;
   $$('.songs button').forEach((btn,j)=>{if(index===j)btn.setAttribute('aria-current','true');else btn.removeAttribute('aria-current')});
   progress.value=0;fill(progress);
   if(play)start();
 }
 function fill(el){el.style.setProperty('--fill',el.value/el.max*100+'%')}
 async function start(){
   try{await audio.play()}catch(e){if(e.name!=='AbortError')notice('无法播放这首歌，请尝试切换曲目')}
 }
 tracks.forEach((t,i)=>{
   const btn=node('button');btn.innerHTML=icon('music');
   btn.append(node('span','',t.title));
   btn.onclick=()=>switchSong(i);$('.songs').append(btn);
 });
 function open(show){
   list.hidden=!show;$('#track').setAttribute('aria-expanded',String(show));
 }
 $('#track').onclick=()=>open(list.hidden);
 $('#playlist .row button').onclick=()=>open(false);
 document.addEventListener('click',e=>{if(!e.composedPath().includes($('.dock')))open(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!list.hidden){open(false);$('#track').focus()}});
 $('#play').onclick=()=>audio.paused?start():audio.pause();
 audio.onplay=()=>label($('#play'),'暂停','pause');
 audio.onpause=()=>label($('#play'),'播放','play');
 audio.onended=$('#next').onclick=()=>switchSong(index+1);
 $('#prev').onclick=()=>switchSong(index-1);
 const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 audio.ontimeupdate=()=>{
   if(!Number.isFinite(audio.duration))return;
   progress.value=1000*audio.currentTime/audio.duration;
   progress.title=time(audio.currentTime)+' / '+time(audio.duration);fill(progress);
 };
 progress.oninput=()=>{
   if(Number.isFinite(audio.duration))audio.currentTime=progress.value/1000*audio.duration;fill(progress);
 };
 function sound(){
   audio.volume=volume.value/100;fill(volume);
   if(audio.muted||!audio.volume)label($('#mute'),'取消静音','mute');else label($('#mute'),'静音','volume');
 }
 volume.oninput=()=>{audio.muted=false;sound()};
 $('#mute').onclick=()=>{
   if(!Number(volume.value)){volume.value=32;audio.muted=false}
   else audio.muted=!audio.muted;
   sound();
 };
 sound();switchSong(0,false);
}
function profile(s){
 document.title=s.name+' · 个人主页';
 for(const el of $$('h1,.brand span,#about h2'))el.textContent=s.name;
 $('h1').classList.toggle('long',s.name.length>8);
 $$('.avatar').forEach(img=>img.src=s.avatar);
 $('#bio').textContent=s.bio;$('#signature').textContent=s.signature;
 s.interests.forEach(value=>$('#interests').append(node('span','',value)));
 for(const link of s.links){
   const local={bilibili:'#videos',steam:'#steam',message:'#contact'}[link.icon];
   if(!local&&!link.url)continue;
   const el=node('a');el.setAttribute('aria-label',link.label);el.innerHTML=icon(link.icon);
   el.href=link.url?(link.icon==='mail'?'mailto:'+link.url:link.url):local;
   if(link.url&&link.icon!=='mail'){el.target='_blank';el.rel='noopener noreferrer'}
   $('#links').append(el);
 }
 let quote=-1;
 $('#quote').onclick=()=>{
   const len=s.quotes.length;
   quote=(quote+1+Math.floor(Math.random()*(quote<0?len:len-1)))%len;
   $('#sentence').textContent=s.quotes[quote];
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('#sentence').animate([{opacity:0},{opacity:1}],{duration:430});
 };
 $('#quote').click();$('#quote span:last-child').hidden=s.quotes.length===1;
}
function navigation(){
 const gallery=videoPage();
 const steam=steamPage();
 function show(){
   const route=location.hash==='#guestbook'?'#contact':location.hash;
   const id=['#about','#videos','#steam','#contact'].includes(route)?route:'#home';
   $$('.view').forEach(el=>{el.hidden='#'+el.id!==id;if(!el.hidden)el.scrollTop=0});
   $$('nav a').forEach(a=>{if(a.hash===id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
   gallery(id==='#videos');
   steam(id==='#steam');
   window.scrollTo(0,0);
 }
 window.addEventListener('hashchange',show);
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&$('#playlist').hidden&&!$('dialog[open]')&&location.hash!=='#home')location.hash='home';
 },true);
 show();
}
async function init(){
 const {settings,created,counts}=await api('site');
 profile(settings);playlist(settings.tracks);navigation();
 const updateAge=()=>{
   const mins=Math.max(0,Math.floor((Date.now()-created)/60000)),hrs=Math.floor(mins/60);
   $('#age').textContent='已运行 '+(hrs>=24?Math.floor(hrs/24)+' 天':hrs?hrs+' 小时':mins+' 分钟');
   $('#age').title='已运行 '+Math.floor(hrs/24)+' 天 '+hrs%24+' 小时 '+mins%60+' 分钟';
 };
 updateAge();setInterval(updateAge,60000);
 $('#post-total').textContent=counts.videos+' 部投稿';
 $('#game-total').textContent=counts.games==null?'游戏库':counts.games+' 款游戏';
 sky(settings);
}
init().catch(e=>{notice(e.message);console.error(e)});
