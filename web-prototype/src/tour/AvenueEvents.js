import * as T from 'three';
import { courses, Sprint, settleSprint } from './Sprint.js';
import { avenueStart } from './Xinyi.js';
import { stops } from './Transit.js';
import { metres } from './Geo.js';

const $=id=>document.getElementById(id);

const fmt=n=>n.toFixed(2)+' 秒';
const ease=u=>u*u*(3-2*u);

function gateModel(scene) {
  const g=new T.Group();
  const light=new T.MeshBasicMaterial({color:0x46fff1});
  function bar(x,y,w,h,d){
    const b=new T.Mesh(new T.BoxGeometry(w,h,d),light);
    b.position.set(x,y,0);g.add(b);
  }
  for(const x of [-2.35,2.35])bar(x,1.65,.14,3.3,.16);
  bar(0,3.3,4.84,.16,.16);bar(0,.065,4.7,.04,.5);
  for(const side of [-1,1])for(const step of [0,1,2]){
    const arrow=new T.Mesh(new T.BoxGeometry(.8,.14,.15),light);
    arrow.position.set(side*.34,2.93-step*.24,0);arrow.rotation.z=side*.45;g.add(arrow);
  }
  g.rotation.y=Math.PI/2;g.visible=false;
  scene.add(g);return {g,light};
}

export function avenueEvents(scene,factory,wallet,sound,rider,brake,state,arrive) {
  const panel=$('avenueMenu'),actions=$('avenueActions'),hud=$('eventHud');
  const origin=()=>state().region?.origin||avenueStart;
  const east=p=>(p.x-origin().x)*metres(origin());
  const at=(x,z)=>({x:origin().x+x/metres(origin()),z:origin().z+z/metres(origin())});
  const street=()=>state().region?.road||'信義路';
  const records=()=>state().region?wallet.tour.times[state().region.id]:wallet.records;
  const title=i=>state().region?state().region.name+(i?'極速盃':'衝刺'):courses[i].name;
  const destination=s=>s.name+(state().region?'':'站');
  let active=null,taxi,gate,preview;
  function page(title,msg) {
    $('eventTitle').textContent=title;$('eventMsg').textContent=msg;
    actions.replaceChildren();brake();$('tools').open=false;
    if(!panel.open)panel.showModal();
  }
  function choice(text,fn,primary=false) {
    const b=document.createElement('button');b.textContent=text;
    if(primary)b.className='accent';
    b.onclick=fn;actions.append(b);
  }
  function enter(mode) {
    brake();panel.close();
    document.body.classList.add('eventMode');
    document.body.classList.toggle('racing',mode==='race');
    hud.hidden=$('eventExit').hidden=false;
    $('forward').textContent='油門';$('reverse').textContent='煞車';
    $('eventExit').textContent=mode==='race'?'退出 Q':'取消 Q';
    $('eventTitleHud').textContent='';$('eventClock').textContent='';$('eventHint').textContent='';
    $('eventBar').value=0;
  }
  function exit(destination=null) {
    const original=active?.original;
    if(gate)gate.g.visible=preview.g.visible=false;
    if(taxi)taxi.visible=false;
    active=null;hud.hidden=$('eventExit').hidden=true;panel.close();
    document.body.classList.remove('eventMode','racing');
    brake();
    if(original)arrive(destination||original);
  }
  function start(i) {
    const original={...state().point};
    if(!gate){gate=gateModel(scene);preview=gateModel(scene);}
    active={mode:'race',race:new Sprint(i,state().region?.id),index:i,original,countdown:3,notice:'',until:0};
    enter('race');sound.playCountdownTick(3);
  }
  function menu(){
    if(active||!state().avenue||document.querySelector('dialog[open]'))return;
    page(street()+'封街賽','借用賽車從街區起點出發，賽後回到原處。W 加速、A / D 換線、S 煞車。穿門加速，漏過一門加 1.5 秒。');
    courses.forEach((c,i)=>choice(title(i)+' · '+(c.lanes.length*c.spacing)+' m ／ '+c.limit+' 秒　'+(records()[i]?'最佳 '+fmt(records()[i]):'首勝 $'+c.prize),()=>start(i),i===0));
  }
  function finish(a) {
    const r=a.race,record=records()[a.index];
    const pay=settleSprint(wallet,a.index,r,records());
    const best=r.won&&(!record||r.split<record);
    const result=r.won?fmt(r.split)+'　+$'+pay:'跑了 '+Math.floor(r.x)+' m';
    exit();
    if(r.won)sound.playCash();
    page(r.won?(best?'刷新最佳紀錄！':'完賽！'):'時間到',result+'　穿門 '+r.hits+'/'+r.course.lanes.length+'　罰時 '+r.penalty+' 秒');
    choice('再跑一次',()=>start(a.index),true);
    choice('換賽道',()=>{panel.close();menu();});
  }
  function raceFrame(a,dt) {
    const r=a.race;
    if(a.countdown>0) {
      const previous=Math.ceil(a.countdown);
      a.countdown=Math.max(0,a.countdown-dt);
      if(previous!==Math.ceil(a.countdown))sound.playCountdownTick(Math.ceil(a.countdown));
    } else {
      const before=r.next;
      r.step(dt,rider.keys);
      if(before!==r.next){
        a.notice=(r.lastHit?'加速！':'漏門 +1.5 s')+'　分段 '+fmt(r.split);a.until=r.time+1.15;
        if(r.lastHit)sound.playUpgradeChime();else sound.playUiClick();
      }
      if(r.finished){finish(a);return null;}
    }
    const {lanes}=r, {spacing}=r.course;
    for(const [i,m] of [[r.next,gate],[r.next+1,preview]]){
      m.g.visible=i<lanes.length;
      if(!m.g.visible)continue;
      m.g.position.set((i+1)*spacing-r.x,0,lanes[i]-r.z);
      m.light.color.setHex(i===lanes.length-1?0xffce44:i===r.next?0x32ffe2:0x629fbf);
    }
    $('eventTitleHud').textContent=title(a.index)+'　'+Math.round(r.v*3.6)+' km/h　'+r.hits+' / '+lanes.length;
    $('eventClock').textContent=a.countdown>0?'起跑 '+Math.ceil(a.countdown):r.left.toFixed(2)+' s';
    const side=lanes[r.next]-r.z;
    $('eventHint').textContent=a.countdown>0?'W 加速 · A / D 換線':r.time<a.until?a.notice:
      (Math.abs(side)<=2.35?'保持車道':side>0?'往右 →':'← 往左')+'　下一門 '+Math.ceil(r.goal-r.x)+' m';
    $('eventBar').value=r.x/r.length;
    return {p:at(r.x,r.z),mode:'race',speed:r.v*3.6,lean:r.lateral*.04};
  }
  function hail() {
    const {point,mounted,avenue}=state();
    if(active||!avenue||document.querySelector('dialog[open]'))return;
    if(mounted||Math.abs(point.z-origin().z)*metres(origin())>16) {
      page('招手攔車',mounted?'先停穩按 G 下車，再按 Y 叫車。':'請走回'+street()+'路邊，再按 Y 攔車。');return;
    }
    if(!taxi){taxi=factory.createTaxi();scene.add(taxi);}
    taxi.visible=true;
    active={original:{...point},mode:'hail',age:0,x:east(point),side:point.z>=origin().z?1:-1};
    enter('hail');sound.playHorn();
  }
  function fares(a) {
    page('小黃靠邊了',street()+'免費接駁 · 選一個下車地點。跑腿單會保留，抵達後請自行交件。');
    for(const stop of state().region?.stops||stops) {
      const d=Math.abs(east(stop)-a.x);
      if(d<15)continue;
      choice(destination(stop)+'　'+Math.round(d)+' m',()=>{
        a.mode='cab';a.to=stop;a.age=0;a.duration=3+d/27;
        a.dir=Math.sign(east(stop)-a.x);
        panel.close();sound.playDoorOpen();$('eventExit').textContent='直接到站';
      });
    }
  }
  function cabFrame(a,dt) {
    a.age+=dt;
    let dir=a.side,p=a.original;
    if(a.mode==='hail'){
      const u=Math.min(1,a.age/2.2);
      taxi.position.set(-dir*20*(1-u)**2,.03,dir*(5+4*ease(u))-(p.z-origin().z)*metres(origin()));
      $('eventTitleHud').textContent=street()+' · 招手攔車';$('eventClock').textContent='小黃靠站中';
      $('eventHint').textContent='上車後選擇目的地';$('eventBar').value=u;
      if(u===1)fares(a);
    } else {
      dir=a.dir;
      const u=Math.min(1,a.age/a.duration);
      if(wallet.job)wallet.job.elapsed+=dt;
      if(u===1){dropOff();return null;}
      const progress=u<.1?u*u/.18:u>.9?1-(1-u)**2/.18:(u-.05)/.9;
      p=at(a.x+(east(a.to)-a.x)*progress,dir*(5+4*Math.max(0,1-Math.min(u,1-u)*12)));
      taxi.position.set(0,.03,0);
      $('eventTitleHud').textContent='小黃接駁　→　'+a.to.name;
      $('eventClock').textContent='約 '+Math.ceil(a.duration-a.age)+' 秒';
      $('eventHint').textContent=street()+' · 抵達後自動下車';$('eventBar').value=progress;
    }
    taxi.rotation.y=dir*Math.PI/2;
    return {mode:a.mode,p,dir,speed:a.mode==='cab'?67:12};
  }
  function dropOff() {
    if(!active)return;
    if(active.mode!=='cab'){exit();return;}
    const a=active;
    if(wallet.job){wallet.job.elapsed+=Math.max(0,a.duration-a.age);wallet.job.hold=0;}
    sound.playDoorOpen();exit({x:a.to.x,z:a.to.z});
  }
  $('eventExit').onclick=dropOff;
  $('eventBack').onclick=()=>exit();
  panel.oncancel=e=>{e.preventDefault();exit();};
  panel.onclose=()=>{if(!active)brake();};
  $('sprint').onclick=menu;$('hail').onclick=hail;
  window.addEventListener('keydown',e=>{
    if(panel.open){e.stopImmediatePropagation();return;}
    if(!active)return;
    const k=e.key.toLowerCase();
    if(k==='q'&&!e.repeat)dropOff();
    if(!['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.stopImmediatePropagation();
  },true);
  return {get active(){return active;},panel,menu,hail,
    step(dt){return active.mode==='race'?raceFrame(active,dt):cabFrame(active,dt);}
  };
}
