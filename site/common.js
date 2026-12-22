export const $=s=>document.querySelector(s);
export const $$=s=>[...document.querySelectorAll(s)];
export const node=(tag,cls,text)=>{
 const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;
};
const symbols={
  expand:'<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/>',
  shrink:'<path d="M8 4v5H3m13-5v5h5M8 20v-5H3m13 5v-5h5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  eye:'<path d="M1.8 12S5 4.9 12 4.9 22.2 12 22.2 12 19 19.1 12 19.1 1.8 12 1.8 12Z"/><circle cx="12" cy="12" r="3"/>',
  orbit:'<circle cx="12" cy="12" r="7.5"/><ellipse cx="12" cy="12" rx="11.5" ry="3.4" transform="rotate(-32 12 12)"/>',
  refresh:'<path d="M20 11a8 8 0 0 0-14-4L3 10m0-5v5h5M4 13a8 8 0 0 0 14 4l3-3m0 5v-5h-5"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M10 2h4l.7 2.4L17 5.6l2.3-.6 2 3.5-1.7 1.9v3.2l1.7 1.9-2 3.5-2.3-.6-2.3 1.2L14 22h-4l-.7-2.4L7 18.4l-2.3.6-2-3.5 1.7-1.9v-3.2L2.7 8.5l2-3.5 2.3.6 2.3-1.2Z"/>',
  github:'<path fill="currentColor" stroke="none" d="M12 .8a11.5 11.5 0 0 0-3.64 22.4c.58.1.8-.26.8-.57v-2.14c-3.24.7-3.92-1.37-3.92-1.37-.53-1.34-1.3-1.69-1.3-1.69-1.05-.72.09-.71.09-.71 1.17.08 1.79 1.2 1.79 1.2 1.03 1.78 2.71 1.27 3.38.97.11-.75.41-1.26.74-1.55-2.59-.29-5.32-1.3-5.32-5.74 0-1.28.46-2.31 1.2-3.13-.12-.3-.52-1.48.12-3.08 0 0 .98-.31 3.2 1.19a11 11 0 0 1 5.84 0c2.23-1.5 3.2-1.19 3.2-1.19.64 1.6.24 2.78.12 3.08.75.82 1.2 1.85 1.2 3.13 0 4.46-2.74 5.44-5.34 5.73.42.36.79 1.07.79 2.16v3.14c0 .31.21.68.81.57A11.5 11.5 0 0 0 12 .8Z"/>',
  bilibili:'<g stroke-width="2.4"><rect x="2.1" y="6.5" width="19.8" height="14.1" rx="4"/><path d="m7 2.6 3.6 3.7m6.4-3.7-3.6 3.7M8 12v3m8-3v3"/></g>',
  steam:'<g fill="currentColor" stroke="none" fill-rule="evenodd"><path d="M.55 10.4a11.5 11.5 0 1 1 .12 3.85l4.7 1.97a3.24 3.24 0 0 0 6.45.2l4.2-3.02a4.74 4.74 0 1 0-5.13-5.1l-2.86 4.24a3.42 3.42 0 0 0-1.6.61Z"/><path d="M15.6 5.06a3.66 3.66 0 1 0 0 7.32 3.66 3.66 0 1 0 0-7.32M15.6 6a2.72 2.72 0 1 0 .01 5.44A2.72 2.72 0 1 0 15.6 6"/><path d="M6.5 17.04a2.5 2.5 0 1 0 .98-3.5l1.8.77a1.7 1.7 0 0 1-1.34 3.13Z"/></g>',
  mail:'<rect x="2" y="4.4" width="20" height="15.2" rx="2.8"/><path d="m3 6.5 7.6 5.8q1.4 1 2.8 0L21 6.5"/>',
  message:'<path d="M21 12a9 9 0 0 1-12 8.5L3 22l1.3-5.6A9 9 0 1 1 21 12Z"/><path d="M8 12h.1m3.9 0h.1m3.9 0h.1"/>',
  link:'<path d="M10 13a5 5 0 0 0 7 .2l3.1-3.1a4.6 4.6 0 1 0-6.5-6.5L11 6m2 12-2.6 2.4a4.6 4.6 0 0 1-6.5-6.5L7 10.8a5 5 0 0 1 7 .2"/>',
  music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.6"/><ellipse cx="18" cy="16" rx="3" ry="2.6"/>',
  video:'<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3Z"/>',
  weibo:'<ellipse cx="10" cy="15" rx="8" ry="5.5"/><path d="M4 11Q10 1 11 9m5-3a3 3 0 0 1 3 3m-3-6a6 6 0 0 1 6 6"/><circle cx="9" cy="15" r="2"/>',
  play:'<path fill="currentColor" d="M6 3.8Q6 2.3 7.4 3.2l13 8q1 .8 0 1.6l-13 8Q6 21.6 6 20Z" stroke="none"/>',
  pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  next:'<path fill="currentColor" d="M4 5v14l11-7Z"/><path stroke-width="2.6" d="M19 5v14"/>',
  prev:'<path fill="currentColor" d="M20 5v14L9 12Z"/><path stroke-width="2.6" d="M5 5v14"/>',
  volume:'<path d="M11 4 6 9H2v6h4l5 5zM15 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute:'<path d="M11 4 6 9H2v6h4l5 5zm5 5 6 6m-6 0 6-6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  send:'<path d="m3 10 18-7-7 18-3-8zM11 13 21 3"/>',
  list:'<path d="M4 6h16M4 12h16M4 18h10"/>'
};
export const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+(symbols[name]||symbols.link)+'</svg>';
export function icons(){
 $$('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
}
export async function api(key){
 const result=await fetch('./content/'+key+'.json',{cache:'no-cache'});
 if(!result.ok)throw Error('数据暂时不可用，请刷新页面');
 return result.json();
}
let toastTimer;
export function notice(text){
 const toast=$('#toast');
 toast.textContent=text;toast.hidden=false;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,3500);
}
