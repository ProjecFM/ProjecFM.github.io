import {node,icon} from './common.js';
export function category(v){
 if(v.category)return v.category;
 if(/切片|直播/.test(v.title))return '直播切片';
 if(/随机/.test(v.title))return '随机玩法';
 if(/击败|挑战|对战|斗蛐蛐|通关|pvp|大逃杀/i.test(v.title))return '挑战对战';
 if(/假如|天赋|技能|浮游单元|发射|叠加/.test(v.title))return '玩法改造';
 if(/最佳|the best/i.test(v.title))return '精彩时刻';
 return '其他';
}
export const videoUrl=v=>'https://www.bilibili.com/video/'+v.bvid+'/';
export const duration=seconds=>{
 const pad=n=>String(n).padStart(2,'0'),hours=Math.floor(seconds/3600);
 return (hours?hours+':':'')+pad(Math.floor(seconds/60)%60)+':'+pad(seconds%60);
};
export const dateLabel=v=>v.date?new Date(v.date*1000).toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}).replaceAll('-','.'):''; 
export function metadata(v,full=false){
 const meta=node('div','v-meta');
 if(v.views!==null){
   const count=v.views>=10000?Number((v.views/10000).toFixed(1))+'万':v.views.toLocaleString();
   const stat=node('span');stat.innerHTML=icon('video');
   stat.append(count+(full?' 次播放':''));stat.title=v.views.toLocaleString()+' 次播放';meta.append(stat);
 }
 if(full&&v.seconds){const clock=node('span');clock.innerHTML=icon('clock');clock.append(duration(v.seconds));meta.append(clock)}
 if(v.date)meta.append(node('time','',dateLabel(v)));
 return meta;
}
export function cover(v,large=false){
 const img=node('img','v-img');img.alt='';img.referrerPolicy='no-referrer';
 img.loading=large?'eager':'lazy';img.decoding='async';
 const fallback='./assets/cover.webp';
 const sources=[v.poster,v.cover,fallback].filter(Boolean);
 img.onerror=()=>{if(sources.length)img.src=sources.shift();else img.onerror=null};
 img.src=sources.shift();
 return img;
}
export function matches(v,term){
 return (v.title+' '+v.bvid+' '+category(v)).toLowerCase().includes(term.toLowerCase().trim());
}
