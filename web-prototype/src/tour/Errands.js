import {restoreFares} from './NightFare.js';
import {restoreMart} from './Mart.js';
import { restoreAlbum } from './Exposure.js';
import { restoreBlock } from './MarketBlock.js';
import { restorePool } from './MotorPool.js';
import { restoreCrew } from './NightCrew.js';
import { restoreCountdown } from './Countdown.js';
import { restoreTuning,crewPaint } from './Tuning.js';
import { restoreCleanup } from './Cleanup.js';
import {restoreRoad} from './IslandRoad.js';
import {restorePassport} from './Passport.js';
import { restoreRecords } from './Sprint.js';
import { restoreTea } from './TeaOrders.js';
import { metres, nearest } from './Geo.js';
import { restoreStory } from './StreetStories.js';

const orders = [
  ['阿姨', '粉圓冰', '幫我送兩杯粉圓冰，記得一杯不加糖。'],
  ['阿公', '老花眼鏡', '老伴又忘了帶眼鏡，拜託你幫忙跑一趟。'],
  ['遛狗大哥', '豆花的牽繩', '這條牽繩借隔壁用，別讓豆花跟著你跑啦！']
];
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const mix=(a,b,t)=>({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)});

// Trace continuous, legal segments from the current road. Reject segments
// that run into a footprint, e.g. a covered passage in the flat street model.
export function planErrand(roads,p,yaw,wall,serial=0) {
  const scale=metres(p), start=nearest(roads,p,20/scale);
  if(!start)return null;
  const wanted=[155,205,240][serial%3];
  let best=null, bestScore=-Infinity, budget=180;
  const used=new Set();
  function follow(r,dir,from,distance,path,turns) {
    if(--budget<0 || used.has(r) || (r.oneway && dir!==r.oneway))return;
    const end=dir===1?r.b:r.a;
    const len=gap(from,end)*scale;
    if(len<0.05 && path.length)return;
    const h=heading(from,end);
    const bend=len<0.05?0:Math.abs(angle(h,path.at(-1)?.heading??yaw));
    if(path.length && bend>2.55)return;
    const moved=Math.min(len,wanted-distance);
    const steps=Math.max(1,Math.ceil(moved/2));
    let to=from;
    for(let i=1;i<=steps;i++) {
      const test=mix(from,end,i/steps*moved/(len||1));
      if(wall(test))break;
      to=test;
    }
    const length=gap(from,to)*scale;
    const total=distance+length;
    const next=length>0.05?[...path,{a:from,b:to,heading:h,name:r.name,length}]:path;
    const bends=turns+Number(path.length>0 && bend>0.5);
    if(total>=55 && gap(p,to)*scale>45 && length>1) {
      const score=total + Math.min(bends,serial?2:1)*12 - Math.abs(angle(next[0].heading,yaw))*18;
      if(score>bestScore) {
        bestScore=score;
        best={path:next,goal:to,length:total,name:r.name||'巷口'};
      }
    }
    if(total>=wanted-0.01||length+0.01<len||next.length>48)return;
    used.add(r);
    const exits=[];
    for(const road of roads) {
      if(used.has(road))continue;
      for(const d of [1,-1]) {
        if(road.oneway && d!==road.oneway)continue;
        const a=d===1?road.a:road.b,b=d===1?road.b:road.a;
        if(gap(a,end)*scale<=1.2)exits.push({road,d,angle:angle(heading(a,b),h)});
      }
    }
    const prefer=serial%3===0?0:serial%3===1?1.3:-1.3;
    exits.sort((a,b)=>Math.abs(a.angle-prefer)-Math.abs(b.angle-prefer));
    for(const e of exits)follow(e.road,e.d,end,total,next,bends);
    used.delete(r);
  }
  const dir=Math.cos(yaw-start.heading)>=0?1:-1;
  for(const d of [dir,-dir]) {
    budget=90;
    follow(start.road,d,{x:start.x,z:start.z},0,[],0);
  }
  return best;
}

export function guidance(route,p,yaw) {
  const scale=metres(p), hit=nearest(route.path,p);
  const i=route.path.indexOf(hit.road), offset=hit.distance*scale;
  const remaining=gap(hit,hit.road.b)*scale;
  const left=remaining+route.path.slice(i+1).reduce((n,r)=>n+r.length,0);
  if(offset>14)return '偏離路線 · 沿虛線返回 '+Math.ceil(offset)+' m';
  if(left<16)return '前方交件 · 減速停進金色圈';
  if(Math.cos(hit.heading-yaw)<-0.35)return '請迴轉 · 回到引導線';
  let ahead=remaining;
  for(const r of route.path.slice(i+1)) {
    if(ahead>65)break;
    const turn=angle(r.heading,hit.heading);
    if(Math.abs(turn)>0.55)return Math.ceil(ahead)+' m 後'+(turn>0?'左轉':'右轉');
    ahead+=r.length;
  }
  return '沿藍線前進 · 剩 '+Math.ceil(left)+' m';
}

export class Errands {
  constructor(storage) {
    this.fares=restoreFares();
    this.storage=storage;
    this.count=0;this.cash=0;this.job=null;this.receipt='';
    this.pool=restorePool();this.block=restoreBlock();this.album=restoreAlbum();
    this.mart=restoreMart();
    this.countdown=restoreCountdown();this.crew=restoreCrew();
    this.tuning=restoreTuning();
    this.cleanup=restoreCleanup();this.links=restoreRoad();this.tour=restorePassport();this.records=restoreRecords();this.tea=restoreTea();this.sideStamps=0;this.best=0;this.luckyCat=false;this.story=restoreStory();
    try {
      const saved=JSON.parse(storage?.getItem('formosa.tour.jobs.v1'));
      if([saved?.count,saved?.cash].every(v=>Number.isSafeInteger(v)&&v>=0)) {
        this.count=saved.count;this.cash=saved.cash;
        if(Number.isSafeInteger(saved.best)&&saved.best>=0)this.best=saved.best;
        this.luckyCat=saved.luckyCat===true;
        this.story=restoreStory(saved.story);
        this.tour=restorePassport(saved.tour);
        this.links=restoreRoad(saved.links);
        this.cleanup=restoreCleanup(saved.cleanup);
        this.countdown=restoreCountdown(saved.countdown);
        this.tuning=restoreTuning(saved.tuning);
        this.crew=restoreCrew(saved.crew);
        this.pool=restorePool(saved.pool);this.block=restoreBlock(saved.block);
        this.album=restoreAlbum(saved.album);
        this.mart=restoreMart(saved.mart);
        this.fares=restoreFares(saved.fares);
        this.tuning.colors[crewPaint]=this.crew.times.length===3;
        if(this.tuning.color===crewPaint&&!this.tuning.colors[crewPaint])this.tuning.color=0;
        this.records=restoreRecords(saved.records);
        this.tea=restoreTea(saved.tea);
        if(Number.isInteger(saved.sideStamps))this.sideStamps=saved.sideStamps&7;
      }
    } catch { /* private browsing: keep this ride's earnings */ }
  }
  begin(route,type) {
    if(this.job||!route)return false;
    const [client,item,line]=orders[type];
    this.receipt='';
    this.job={...route,client,item,line,type,elapsed:0,hold:0,clean:true,
      pay:35+Math.ceil(route.length/10),par:12+route.length/6};
    return true;
  }
  update(dt,p,speed,contact=false) {
    if(this.mart.coffee>0)this.mart.coffee=Math.max(0,this.mart.coffee-dt);
    const job=this.job;
    if(!job)return;
    job.elapsed+=dt;
    if(contact)job.clean=false;
    const stopped=gap(p,job.goal)*metres(p)<=6 && Math.abs(speed)<5;
    job.hold=stopped?job.hold+dt:0;
    if(job.hold<0.8)return;
    const tip=this.tea.done===15?10:0;
    const exhibition=this.album.covers&1?8:0;
    const meal=this.mart.meals?20:0;
    if(meal)this.mart.meals--;
    const reward=job.pay+tip+exhibition+meal+(job.clean?15:0)+(job.elapsed<=job.par?10:0);
    this.cash+=reward;this.count++;
    this.receipt=job.item+' 已交件　+$'+reward+(job.clean?' · 平安送達':'')+(job.elapsed<=job.par?' · 準時':'')+(tip?' · 阿春嬤加碼 $10':'');
    if(exhibition)this.receipt+=' · 聯展加碼 $8';
    if(meal)this.receipt+=' · 超商補給 $20';
    if(job.crewSupper&&!this.crew.supper){
      this.crew.supper=true;
      this.receipt+=' · 車隊起跑能量 +20，按 V 約戰';
    }
    this.job=null;
    this.save();
  }
  save() {
    const {cash,count,best,luckyCat,story,sideStamps,tea,records,tour,links,cleanup,tuning,countdown,crew,pool,block}=this;
    const data={cash,count,best,luckyCat,story,sideStamps,tea,records,tour,links,cleanup,tuning,countdown,crew,pool,block,mart:this.mart,fares:this.fares};
    try {this.storage?.setItem('formosa.tour.jobs.v1',JSON.stringify({...data,album:this.album}));}
    catch {
      // A full album should never keep a rider from saving other progress.
      const light={...data,fares:{...this.fares,photos:[]}};
      try {this.storage?.setItem('formosa.tour.jobs.v1',JSON.stringify({...light,album:this.album}));}
      catch {try {this.storage?.setItem('formosa.tour.jobs.v1',JSON.stringify({...light,album:{...this.album,image:''}}));}catch {}}
    }
  }
}
