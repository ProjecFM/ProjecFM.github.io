import {setTimeout as wait} from 'node:timers/promises';
export const uid='470971938';
export const profile='https://space.bilibili.com/'+uid;
export const bv=/^BV[0-9a-zA-Z]{10}$/;

const headers={'User-Agent':'ProFM/1.0 (personal video gallery; +'+profile+')',Accept:'application/json'};


export function requireData(ok,message='B 站返回的数据不完整'){
 if(!ok)throw Object.assign(Error(message),{status:502});
}
export async function request(path){
 const fail='暂时无法连接 B 站，稍后会自动重试';
 let response;
 try{
   response=await fetch('https://api.bilibili.com/x/'+path,{headers,redirect:'error',signal:AbortSignal.timeout(12000)});
 }catch{throw Object.assign(Error(fail),{status:502,archiveStatus:'网络连接失败或超时',retryable:true})}
 if(!response.ok){
   await response.body?.cancel();
   const archiveStatus='HTTP '+response.status;
   throw Object.assign(Error('B 站暂未提供数据（'+archiveStatus+'）'),{status:502,archiveStatus,retryable:response.status>=500});
 }
 let result;
 try{result=await response.json()}catch{throw Object.assign(Error(fail),{status:502,archiveStatus:'响应格式异常'})}
 if(result?.code!==0||!result.data){
   const archiveStatus=Number.isSafeInteger(result?.code)?'API '+result.code:'无数据';
   throw Object.assign(Error('B 站暂未提供数据（'+archiveStatus+'）'),{status:502,archiveStatus});
 }
 return result.data;
}
export function poster(value){
 try{
   const url=new URL(value,'https://www.bilibili.com');
   if(!/^i\d+\.hdslb\.com$/.test(url.hostname)||!url.pathname.startsWith('/bfs/'))return '';
   return 'https://'+url.hostname+url.pathname;
 }catch{return ''}
}
export function normalize(raw){
 requireData(bv.test(raw?.bvid)&&typeof raw.title==='string'&&raw.title.trim());
 return {bvid:raw.bvid,title:raw.title.trim().slice(0,250),cover:poster(raw.pic),
   date:Number(raw.pubdate)||0,views:Number.isFinite(raw.stat?.view)?Math.max(0,raw.stat.view):null,
   seconds:Math.max(0,Number(raw.duration)||0)};
}
export async function loadArchive(get=request){
 const videos=new Map();
 let total,limit;
 for(let pn=1;pn<=1000;pn++){
   const {archives,page}=await get('series/recArchivesByKeywords?keywords=&mid='+uid+'&pn='+pn+'&ps=100&orderby=pubdate');
   requireData(Number.isInteger(page?.total)&&page.total>=0&&Array.isArray(archives)&&Number(page.num)===pn);
   if(pn===1){total=page.total;limit=Number(page.size)||100}
   requireData(total===page.total&&limit>0&&limit<=100&&total<=limit*1000);
   const before=videos.size;
   for(const item of archives){
     if(item.state!==undefined&&item.state!==0)continue;
     const entry=normalize(item);videos.set(entry.bvid,entry);
   }
   requireData(total===0||videos.size>before,'B 站分页数据暂不完整');
   if(pn*limit>=total)break;
   await wait(1200);
 }
 requireData(videos.size<=total);
 return {items:[...videos.values()],total};
}
