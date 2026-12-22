import {CollectionRide,SortRun,bins} from './Cleanup.js';
import {cleanTruck} from './CleanTruck.js';
import {direction} from './SideTrips.js';
import {safeSpeed} from './Neighbours.js';
import {names} from './IslandRoad.js';

const $=id=>document.getElementById(id);
// A short original collection melody. Schedule only the current note so
// pausing the street or muting effects cuts it off without a pending timer.
const tune=[659,784,880,0,784,659,587,0,523,587,659,784,659,0,523];
const icons={
  tissue:'<path d="M18 18l32-6 26 10-11 53-44 6 4-30z" fill="#fff"/><path d="M25 51l24-9 16 33M49 42l1-30" fill="none"/>',
  cloth:'<path d="M10 30l54-14 19 53-61 8z" fill="#cc8d68"/><path d="M23 43l40-9M31 65l40-8"/><circle cx="49" cy="47" r="10" fill="#915538"/>',
  bowl:'<path d="M8 32h80q-7 43-40 43T8 32" fill="white"/><path d="M14 48h68" stroke="#3d90da" stroke-width="6"/><path d="M45 32l6 11-9 8 13 15" fill="none"/>',
  mask:'<rect x="4" y="32" width="88" height="31" rx="12" fill="none"/><rect x="17" y="24" width="62" height="47" rx="7" fill="#6eced5"/><path d="M28 38h40M28 48h40M28 58h40"/>',
  can:'<rect x="30" y="13" width="36" height="70" rx="8" fill="#e46949"/><path d="M31 18h34M31 78h34M32 60l32-24" stroke="#fff" stroke-width="6"/>',
  box:'<path d="M12 26l36-14 36 14v44L48 84 12 70z" fill="#eeb66b"/><path d="M12 26l36 14 36-14M48 40v44M29 20l36 14v15" fill="none"/>',
  bottle:'<path d="M38 18h20v10l10 15v38H28V43l10-15z" fill="#9de5f4"/><path d="M36 14h24" stroke="#3d90da" stroke-width="9"/><path d="M28 58h40" stroke="#fff" stroke-width="15"/>',
  paper:'<path d="M12 17h70v62H12z" fill="#fff"/><path d="M21 28h52M48 40h25M48 51h25M21 66h52"/><path d="M22 39h17v16H22z" fill="#4b95af"/>',
  rice:'<path d="M10 45Q8 25 27 25q16-25 36-3 18-5 24 23" fill="#fff"/><path d="M8 45h80q-5 34-40 34T8 45" fill="#eb6352"/>',
  banana:'<path d="M35 15h10l4 26q13 17 38 12-9 23-36 4l13 24q-24-2-24-29Q24 80 7 61q23 0 30-20z" fill="#ffce3e"/>',
  noodle:'<path d="M20 50V19q8-9 16 0v31M43 51V23q8-9 16 0v28" stroke="#f39829" fill="none" stroke-width="5"/><path d="M9 46h78q-4 32-39 32T9 46" fill="#66b6c4"/><path d="M10 27l77-17M10 31l78-14"/>',
  leaf:'<path d="M20 74Q2 18 78 13q6 76-58 61" fill="#77c765"/><path d="M12 83l53-54M34 57l-2-18M46 44l16-2" fill="none"/>'
};

export function cleanupEvent(scene,wallet,brake,sound,neighbours,state){
  const truck=cleanTruck(scene),panel=$('sorting'),button=$('trashLink');
  let ride=null,city=null,run=null,note=-1,hint=0;
  function reset(){
    ride=city=null;neighbours.truck=null;truck(null);button.hidden=true;
  }
  function launch(s){
    ride=new CollectionRide(s.city,s.p,s.yaw);note=-1;hint=0;
  }
  function tick(dt){
    const s=state();
    if(!s.city){if(city)reset();return;}
    if(city!==s.city){
      city=s.city;launch(s);
    }
    if(ride.finished)return;
    const a={...ride.target,active:true,dir:ride.dir,heading:ride.dir*Math.PI/2,
      radius:1.25,half:3.8,cruise:6.5};
    a.road=city.data.roads.find(r=>Math.abs(city.z(r.a))<.1&&Math.abs(city.z(r.b))<.1&&
      ride.x>=city.x(r.a)&&ride.x<city.x(r.b));
    const limit=Math.min(safeSpeed(a,neighbours.actors,city.scale),neighbours.crowd.limitSpeed(a,city.scale));
    ride.update(dt,s.p,limit);
    neighbours.truck=ride.finished?null:Object.assign(a,ride.target);
    const beat=Math.floor(ride.clock/.235)%64,d=ride.distance(s.p);
    if(beat!==note&&tune[beat]&&d<62&&!ride.finished)
      sound.playTone(tune[beat],.27,'triangle',.095*(1-d/62));
    note=beat;
  }
  function hud(){
    const s=state();
    button.hidden=!s.city||!ride;
    if(button.hidden)return;
    const near=ride.distance(s.p)<=12,far=ride.distance(s.p)>180;
    const ready=ride.ready(s.p,s.speed);
    const wait=ride.wait?' · '+Math.ceil(ride.wait)+' 秒':'';
    button.classList.toggle('collect',ready);
    button.textContent=(ride.finished||far)&&Math.abs(city.z(s.p))>32?'回主幹道按 U 再叫一班':
      ride.finished||far?'追垃圾車 U · 再叫一班':
      ready?'開始分類 U'+wait:
      hint>ride.clock?'靠近車尾 12 m 內，停穩按 U':
      near&&ride.wait?'減速停穩 U'+wait:
      '垃圾車 U · '+(ride.index+1)+'/3 '+direction(s.p,ride.target,s.yaw,city.scale)+wait;
  }
  function radar(ctx){
    if(!ride||ride.finished)return;
    const {p}=state(),x=ride.x-city.x(p),z=ride.z-city.z(p);
    const k=Math.max(1,Math.abs(x)/162,Math.abs(z)/98);
    ctx.save();ctx.translate(x/k,z/k);
    ctx.fillStyle='#102533';ctx.fillRect(-13,-10,26,20);
    ctx.fillStyle=ride.wait?'#72ffd2':'#ffe46c';ctx.fillRect(-10,-7,20,14);
    ctx.fillStyle='#102533';ctx.fillRect(ride.dir*6-2,-5,4,10);
    ctx.restore();
  }
  function stats(){
    const count=wallet.cleanup.filter(n=>n>=6).length;
    $('sortCity').textContent=names[city.id]+'清潔隊　·　達標 '+count+' / 22 縣市';
    $('sortBest').textContent='本地最佳 '+wallet.cleanup[city.id]+' / 8';
  }
  function show(){
    const s=state();
    if(!s.city||!ride||document.querySelector('dialog[open]'))return;
    if(ride.finished||ride.distance(s.p)>180){
      if(Math.abs(city.z(s.p))>32)return;
      launch(s);hud();return;
    }
    if(!ride.ready(s.p,s.speed)){hint=ride.clock+2;hud();return;}
    brake();run=null;
    $('sortChoices').hidden=true;$('sortClock').hidden=true;$('sortGo').hidden=false;
    $('sortGo').textContent='開始分類 U';$('sortExit').textContent='先離開';
    $('sortName').textContent='垃圾車來了！';
    $('sortArt').innerHTML=icons.bottle;
    $('sortText').textContent='20 秒分 8 件，對 6 件過關。答錯扣 2 秒，連對越多獎金越高。';
    $('sortCount').textContent='首次過關 +$100　首次全對再加 $60';
    stats();panel.showModal();
  }
  function card(){
    const item=run.hand[run.index];
    $('sortArt').innerHTML=icons[item.icon];
    $('sortName').textContent=item.name;
    $('sortCount').textContent='第 '+(run.index+1)+' / 8 件　答對 '+run.correct+'　連對 '+run.streak;
    $('sortClock').value=run.remaining;
  }
  function start(){
    if(run||!panel.open)return;
    run=new SortRun(city.id);
    $('sortGo').hidden=true;$('sortChoices').hidden=false;$('sortClock').hidden=false;
    $('sortText').textContent='按 1、2、3 或點選下方分類';
    card();
  }
  function finish(){
    const r=run.settle(wallet);
    ride.finished=true;neighbours.truck=null;truck(null);
    $('sortName').textContent=r.win?'回收成功　+$'+r.amount:'再接再厲！';
    $('sortCount').textContent='答對 '+run.correct+' / 8 件　最高連對 '+run.best;
    $('sortText').textContent=r.win?'清潔隊大哥「有你幫忙，今天提早收工啦！」':'對 6 件就能過關，回街上按 U 再叫一班。';
    $('sortChoices').hidden=true;$('sortClock').hidden=true;
    $('sortExit').textContent='回街上 U';stats();hud();
    if(r.win)sound.playCash();else sound.playDeny();
  }
  function answer(i){
    if(!run||run.done)return;
    const {item,hit}=run.choose(i);
    $('sortText').textContent=hit?'答對！ '+item.name+' → '+bins[item.bin]:item.name+' → '+bins[item.bin]+'　扣 2 秒';
    if(hit)sound.playComboSound(run.streak);else sound.playDeny();
    if(run.done)finish();else card();
  }
  function frame(dt){
    if(!run||run.done)return;
    run.update(dt);$('sortClock').value=run.remaining;
    $('sortBest').textContent=run.remaining.toFixed(1)+' 秒';
    if(run.done)finish();
  }
  window.addEventListener('keydown',e=>{
    if(!panel.open)return;
    e.stopImmediatePropagation();
    if(e.repeat){e.preventDefault();return;}
    if(e.key.toLowerCase()==='u'){if(run?.done)panel.close();else start();}
    if(['1','2','3'].includes(e.key))answer(Number(e.key)-1);
  },true);
  button.onclick=show;$('sortGo').onclick=start;$('sortExit').onclick=()=>panel.close();
  [...$('sortChoices').children].forEach((b,i)=>b.onclick=()=>answer(i));
  panel.onclose=()=>{run=null;brake();button.blur();};
  return {panel,tick,hud,radar,reset,show,frame,hide:()=>truck(null),draw:(p,markers)=>truck(ride,p,markers),
    blocks:(a,b)=>ride?.blocks(a,b),get ride(){return ride;}};
}
