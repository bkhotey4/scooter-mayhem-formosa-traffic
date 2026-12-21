import * as T from 'three';
import { box, part, paint, createLantern } from '../models/StreetArt.js';
import { flattenRigid } from '../models/Flatten.js';
import { RingRound, fee, goal, throws } from './Rings.js';

const el=id=>document.getElementById(id);
const gold=0xffcb41, mint=0x4fffe1;
const lamp=color=>new T.MeshBasicMaterial({color});

function face(cat) {
  const dark=paint(0x341630), pink=paint(0xc93232);
  const bead=(r,x,y,z,m)=>part(cat,new T.SphereGeometry(r,10,8),m,x,y,z);
  for(const s of [-1,1]) {
    bead(0.019,s*0.06,0.513,0.151,dark);
    bead(0.024,s*0.099,0.457,0.125,pink).scale.y=0.55;
    bead(0.022,s*0.092,0.612,0.058,pink);
  }
  bead(0.015,0,0.468,0.16,pink);
  bead(0.046,0,0.327,0.148,lamp(gold));
  part(cat,new T.TorusGeometry(0.135,0.02,6,24),pink,0,0.348,0).rotation.x=Math.PI/2;
  box(cat,0.052,0.052,0.01,lamp(gold),0,0.2,0.18).rotation.z=Math.PI/4;
}

// Use the actual stall markers for both picking and flight. The cat uses a larger hoop.
function buildBooth(factory,cargo) {
  // The near plane cuts away the projecting canopy and the front rail.
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-2,2,1,-1,4.20,18);
  scene.background=new T.Color(0x251424);
  const stall=factory.createRingTossStall();
  const {bottles,grandPrize}=stall.userData;
  face(grandPrize);
  const prize=grandPrize.clone();
  prize.position.set(-0.15,0.218,-0.13);
  prize.rotation.y=Math.PI;
  prize.scale.setScalar(0.26);
  flattenRigid(prize,[],{wholeBody:true});
  cargo.add(prize);
  const stage=new T.Group();
  const key=new T.DirectionalLight(0xffe5b4,2.5);
  key.position.set(-2,4,3);
  scene.add(key,new T.HemisphereLight(0xffe8cb,0xffbaa2,1.55),stall,stage);
  const targets=[...bottles,grandPrize].map(obj=>{
    const pos=obj.position.clone(), cat=obj===grandPrize;
    const tier=Math.round((pos.y-0.18)/0.2);
    return {pos,tier,cat,value:cat?5:tier+1,zone:cat?0.14:0.42-tier*0.07};
  }).sort((a,b)=>a.tier-b.tier||a.pos.x-b.pos.x);
  const colors=[0xffcb53,0x53e9c9,0xff8b95,0xc4acff];
  for(const x of [-1.85,1.85])for(const t of [0,2]) {
    const z=0.35-t*0.42,y=0.33+t*0.2;
    box(stage,0.044,0.304,0.206,lamp(0xffe2a1),x,y,z);
    box(stage,0.265,0.038,0.205,lamp(0xffe2a1),x,y,z);
  }
  for(const {pos,tier,cat} of targets) {
    const {x,y,z}=pos;
    part(stage,new T.CircleGeometry(cat?0.25:0.09,16),paint(0x523224),x,y+0.002,z).rotation.x=-Math.PI/2;
    if(!cat) {
      part(stage,new T.CylinderGeometry(0.047,0.047,0.1,12),lamp(colors[tier]),x,y+0.106,z);
      part(stage,new T.CylinderGeometry(0.023,0.023,0.024,10),lamp(gold),x,y+0.311,z);
    }
  }
  box(stage,6.3,4,0.09,paint(0x5b1d35),0,1,-1.29);
  for(let i=-12;i<=12;i++) {
    box(stage,0.023,3,0.03,paint(0x842f3c),i*0.19,1.3,-1.22);
    part(stage,new T.SphereGeometry(0.03,8,5),lamp(i%2?gold:0xffebc7),i*0.17,1.61+i*i*0.0017,-1.11);
  }
  for(const x of [-1.77,-0.83,0.83,1.77]) {
    const lantern=createLantern();
    lantern.scale.setScalar(0.49);lantern.position.set(x,1.48,-1.09);stage.add(lantern);
  }
  flattenRigid(stage,[],{wholeBody:true});
  const hoop=(color,radius)=>{
    const ring=part(scene,new T.TorusGeometry(radius,0.016,10,48),lamp(color));
    ring.rotation.x=Math.PI/2;
    return ring;
  };
  const cursor=hoop(mint,0.16), rings=Array.from({length:throws},()=>hoop(gold,0.14));
  for(const r of rings)r.visible=false;
  return {scene,camera,targets,cursor,rings,prize};
}

export function nightMarket(factory,cargo,wallet,brake,sound) {
  const dialog=el('fair'), round=new RingRound(wallet);
  let booth, target, elapsed=0, result='', lastLayout='';
  function ensureBooth() {
    if(booth)return;
    booth=buildBooth(factory,cargo);
    booth.prize.visible=wallet.luckyCat;
    target=booth.targets[3];
  }
  if(wallet.luckyCat)ensureBooth();
  function layout() {
    const {camera}=booth;
    const top=dialog.querySelector('.banner').getBoundingClientRect().bottom;
    const bottom=dialog.querySelector('footer').getBoundingClientRect().top;
    const height=Math.max(1,bottom-top);
    const unit=Math.min(innerWidth/4.35,height/2.65);
    const shift=(top+bottom-innerHeight)/2/unit;
    camera.left=-innerWidth/2/unit;camera.right=-camera.left;
    camera.top=innerHeight/2/unit+shift;camera.bottom=camera.top-innerHeight/unit;
    camera.position.set(0,3.65,3.8);camera.lookAt(0,0.75,-0.22);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    lastLayout=innerWidth+'x'+innerHeight;
  }
  function select(next) {
    if(!next||round.flight||round.hits?.has(next))return;
    target=next;
    const {cursor}=booth;
    cursor.position.copy(next.pos);cursor.position.y+=0.036;
    cursor.scale.setScalar(next.cat?1.7:1);
    el('sweet').style.width=next.zone*100+'%';
    el('pitch').textContent='投圈  ·  '+(next.cat?'金貓':(next.tier+1)+' 排')+' +'+next.value;
  }
  function move(step) {
    if(!round.active||round.flight)return;
    const list=booth.targets, idx=list.indexOf(target);
    for(let i=1;i<=list.length;i++) {
      const next=list[(idx+step*i+list.length)%list.length];
      if(!round.hits.has(next)){select(next);break;}
    }
  }
  function hud() {
    const playing=round.active;
    el('marketScore').textContent=playing?
      (round.practice?'練習':'挑戰')+' · '+round.score+' 分 · 剩 '+round.left+' 圈':
      '最高 '+wallet.best+' 分 · $'+wallet.cash;
    el('boothActions').hidden=playing;
    el('controls').hidden=!playing;
    el('compete').disabled=wallet.cash<fee;
    el('result').textContent=result||'一桶五圈，挑戰拿到 6 分就送金貓車飾';
    el('rules').textContent=playing?'點選瓶子或金貓，白線進入綠區時投圈　← → 選擇 · 空白鍵投圈':
      '每排由近到遠值 1 至 4 分，金貓 5 分。練習不計紀錄，挑戰費用可跑腿賺取。';
    el('pitch').disabled=!!round.flight;
    el('needle').style.left=50+round.drift*50+'%';
    booth.cursor.visible=playing&&!round.flight;
    layout();
  }
  function begin(practice) {
    if(!round.start(practice))return;
    for(const ring of booth.rings)ring.visible=false;
    result='白線進入綠區時，按下投圈';
    select(booth.targets[3]);hud();
  }
  function shoot() {
    if(!round.toss(target))return;
    elapsed=0;
    const ring=booth.rings[round.left];
    ring.visible=true;
    ring.scale.setScalar(target.cat?1.95:1);
    result='出手！';hud();
  }
  function finish() {
    const hit=round.land();
    if(hit)sound?.playRingTossClink();
    result=hit?'套中了！ +'+target.value+' 分':'差一點！等白線靠近正中央再投';
    if(!round.active) {
      result=(round.practice?'練習':'挑戰')+'結束 · '+round.score+' 分　'+
        (round.practice?'正式挑戰達 6 分可獲得金貓':round.score>=goal?'金貓已裝上外送箱！':'再拿 '+(goal-round.score)+' 分就能過關');
      booth.prize.visible=wallet.luckyCat;
    } else if(hit)move(1);
    hud();
  }
  function draw(dt,renderer) {
    if(lastLayout!==innerWidth+'x'+innerHeight)layout();
    const {camera,scene,rings}=booth;
    if(round.flight) {
      elapsed+=dt;
      const {error,hit}=round.flight;
      const ring=rings[round.left],p=target.pos;
      const t=Math.min(1,elapsed/0.72),u=Math.min(t/0.87,1);
      const miss=hit?0:Math.sign(error)*(0.18+0.012*Math.abs(error));
      ring.position.set(p.x*(0.66+0.34*u)+miss*u,
        0.92*(1-t)+(p.y+0.024)*t+(1.48+0.30*target.tier)*t*(1-t),p.z+(1-u)*(0.45-p.z));
      ring.rotation.x=Math.PI/2+0.24*Math.sin(t*Math.PI*2);
      if(t===1){ring.visible=hit;finish();}
    } else if(round.active) {
      round.advance(dt,target.tier);
      el('needle').style.left=50+round.drift*50+'%';
    }
    renderer.render(scene,camera);
  }
  dialog.onclick=e=>{
    if(e.target!==dialog || !round.active || round.flight)return;
    let best, distance=Infinity;
    for(const item of booth.targets) {
      const pos=item.pos.clone();pos.y+=item.cat?0.31:0.15;
      pos.project(booth.camera);
      const d=Math.hypot((pos.x+1)*innerWidth/2-e.clientX,(1-pos.y)*innerHeight/2-e.clientY);
      if(d<distance){best=item;distance=d;}
    }
    if(distance<Math.max(32,innerWidth*0.06))select(best);
  };
  el('practice').onclick=()=>begin(true);
  el('compete').onclick=()=>begin(false);
  el('pitch').onclick=shoot;
  el('aimLeft').onclick=()=>move(-1);
  el('aimRight').onclick=()=>move(1);
  el('leaveFair').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    if(dialog.open)return;
    document.body.classList.remove('playing');brake();
  };
  window.addEventListener('keydown',e=>{
    if(!dialog.open)return;
    e.stopImmediatePropagation();
    const k=e.key.toLowerCase();
    if(k==='m')dialog.close();
    if(!round.active)return;
    if(k===' '){e.preventDefault();if(!e.repeat)shoot();}
    if(k==='arrowleft'||k==='a')move(-1);
    if(k==='arrowright'||k==='d')move(1);
  },true);
  return {draw,open(){
    brake();ensureBooth();
    document.body.classList.add('playing');
    dialog.showModal();hud();
  }};
}
