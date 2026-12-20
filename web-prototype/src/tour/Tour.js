import * as T from 'three';
import { ScooterController } from '../physics/ScooterController.js';
import { ModelFactory } from '../models/ModelFactory.js';
import { RIDE_IDS } from '../models/RideModels.js';
import { taipei, buildStreets, streetMaterials } from './Streets.js';
import { installSky } from './Light.js';
import { dressCourier, NightCart } from './StreetDetails.js';
import { Errands, planErrand, guidance } from './Errands.js';
import { inMarketRange } from './Rings.js';
import { nightMarket } from './NightMarket.js';
import { Neighbours } from './Neighbours.js';
import { StreetStream } from './Stream.js';
import { inRegion, starts, project, unproject, metres, nearest, bearing } from './Geo.js';
import { setupViewer } from './Google.js';
import district from '../city/real/taipei-east.json';

const el=id=>document.getElementById(id);
const scene=new T.Scene(), camera=new T.PerspectiveCamera(61,1,0.06,420);
const renderer=new T.WebGLRenderer({canvas:el('view'),antialias:true});
renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
function resize() {
  camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight,false);
}
resize(); window.addEventListener('resize',resize);
scene.background=new T.Color(0xc1dfec);
const ground=new T.Mesh(new T.PlaneGeometry(1100,1100), new T.MeshLambertMaterial({color:0x9caa9e}));
ground.rotation.x=-Math.PI/2;ground.position.y=-0.04;
const factory=new ModelFactory(), mesh=factory.createPlayerScooter({lights:true});
const neighbours=new Neighbours(factory,scene);
const courier=dressCourier(mesh,factory), cart=new NightCart(scene,factory);
let storage;
try {storage=window.localStorage;}catch {}
const errands=new Errands(storage);
const drop=new T.Group();
const marker=new T.Mesh(new T.RingGeometry(5.7,6,48),new T.MeshBasicMaterial({
  color:0xffcc39,side:T.DoubleSide,transparent:true,opacity:0.85
}));
marker.rotation.x=-Math.PI/2;marker.position.y=0.068;
const diamond=new T.Mesh(new T.OctahedronGeometry(0.58),new T.MeshStandardMaterial({
  color:0xffd447,emissive:0xff9208,emissiveIntensity:0.9,flatShading:true
}));
diamond.scale.y=1.45;
drop.add(marker,diamond);drop.visible=false;scene.add(drop);
const arrow=new T.Shape();
arrow.moveTo(0,0.78);arrow.lineTo(0.64,-0.45);arrow.lineTo(0,-0.12);arrow.lineTo(-0.64,-0.45);
const routeMarks=new T.InstancedMesh(new T.ShapeGeometry(arrow).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({color:0x49deff,side:T.DoubleSide}),48);
routeMarks.count=0;routeMarks.frustumCulled=false;scene.add(routeMarks);
const rider=new ScooterController(mesh,null);
const shadow=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x10242d,transparent:true,opacity:0.48}));
shadow.rotation.x=-Math.PI/2;shadow.scale.set(0.48,1.15,1);
scene.add(mesh,ground,shadow,rider.particleGroup);
const paint=streetMaterials(), base=taipei(district);
installSky(scene,mesh,paint,el('light'));
let origin, streets, roads=[], travelled=0, paused=false, last, roadName='', info='';
let point=project(...starts[0].slice(1)), data=[base];
const brake=()=>{rider.keys={};rider.speed=0;rider.clearSlide();rider.apexBoostTimer=0;};
const market=nightMarket(factory,mesh.getObjectByName('deliveryBox'),errands,brake);
const atMarket=()=>!paused && !errands.job && inMarketRange(cart.spot,point,metres(point),rider.getSpeedKmH());
function enterMarket() {
  if(atMarket()&&!viewing()&&!place.open&&!el('fair').open)market.open();
}
el('market').onclick=enterMarket;
const viewing=setupViewer(()=>({...unproject(point),heading:bearing(rider.heading)}),brake);
const names=['勁戰 125','豪邁 125','復古 150','小巧 110','瓦斯車','菜籃 50','野狼 125','跑車','街車','美式巡航'];
RIDE_IDS.forEach((id,i)=>el('bike').add(new Option(names[i],id)));
el('bike').onchange=e=>{mesh.userData.setVehicle(e.target.value);e.target.blur();};
let view=0, orbit=0, dispatchInfo='';
const changeView=()=>{
  view=(view+1)%3;orbit=0;
  el('camera').textContent=['追車視角 C','近距離 C','環車視角 C'][view];
  el('camera').blur();
};
el('camera').onclick=changeView;
function setJob() {
  if(paused||viewing()||place.open)return;
  if(errands.job) {
    errands.job=null;errands.receipt='已取消委託';
    cart.place(roads,point,x=>neighbours.wall(x),errands.count);
    return;
  }
  const route=planErrand(roads,point,rider.heading,p=>neighbours.wall(p),errands.count);
  if(!route) {dispatchInfo='附近路線太短，換條街再試。';return;}
  dispatchInfo='';
  errands.begin(route,neighbours.near?.type??errands.count%3);
  cart.place(roads,route.goal,x=>neighbours.wall(x),errands.count+1);
  const matrix=new T.Matrix4(),scale=metres(point);
  let count=0,offset=5;
  for(const leg of route.path) {
    while(offset<leg.length && count<48) {
      const t=offset/leg.length;
      const x=leg.a.x+(leg.b.x-leg.a.x)*t, z=leg.a.z+(leg.b.z-leg.a.z)*t;
      matrix.makeRotationY(leg.heading+Math.PI);
      matrix.setPosition((x-route.goal.x)*scale,0.055,(z-route.goal.z)*scale);
      routeMarks.setMatrixAt(count++,matrix);
      offset+=7;
    }
    offset-=leg.length;
  }
  routeMarks.count=count;routeMarks.instanceMatrix.needsUpdate=true;
}
el('jobAction').onclick=()=>{setJob();el('jobAction').blur();};
function jobHud() {
  const j=errands.job;
  el('dispatch').classList.toggle('busy',!!j);
  el('ledger').textContent=errands.count+' 單 · $'+errands.cash;
  el('client').textContent=j?j.client+' · '+j.item:'街坊小幫手';
  el('jobAction').disabled=paused;
  el('market').hidden=!atMarket();
  el('jobAction').textContent=j?'取消委託 F':neighbours.near?'幫忙跑腿 F':'接單 F';
  el('progress').hidden=!j||!j.hold;
  if(!j) {
    el('task').textContent=dispatchInfo||errands.receipt||'按 F 接單，或停在路人旁幫忙。';
    return;
  }
  el('progress').value=j.hold;
  const hint=j.hold?'停穩交件中…':guidance(j,point,rider.heading);
  const seconds=Math.ceil(j.par-j.elapsed);
  el('task').textContent=(j.elapsed<3?j.line:hint)+'　'+j.name+' · $'+j.pay+
    (seconds>0?' · 準時加碼 '+seconds+' 秒':' · 不限時');
}
let online=false, dirty=false, waiting=false, message='';
const stream=new StreetStream(()=>{dirty=true;});
el('start').add(new Option('台北東區 · 離線試騎','local'));
starts.forEach(([name],i)=>el('start').add(new Option('全台｜'+name,i)));
el('start').add(new Option('自訂座標','custom'));
el('start').onchange=e=>{
  const value=e.target.value; e.target.blur();
  if(value==='custom') { el('locate').click();return; }
  depart(project(...starts[value==='local'?0:Number(value)].slice(1)),value!=='local');
};
const place=el('place');
el('locate').onclick=()=>{
  brake();
  const {lat,lng}=unproject(point);
  el('lat').value=lat.toFixed(6);el('lng').value=lng.toFixed(6);place.showModal();
};
el('cancel').onclick=()=>place.close();
el('coords').onsubmit=e=>{
  e.preventDefault();
  const lat=Number(el('lat').value),lng=Number(el('lng').value);
  if(!inRegion(lat,lng))return;
  place.close(); el('start').value='custom';
  depart(project(lat,lng),true);
};
function depart(p,live) {
  errands.job=null;errands.receipt=dispatchInfo="";cart.spot=null;cart.group.visible=false;
  dirty=false; stream.reset(); neighbours.reset(); brake(); point=p;online=live;
  rider.reset();travelled=0;roadName='';paused=waiting=live;
  message=live?'載入附近道路…':'';
  el('retry').hidden=true;
  data=live?[]:[base];
  rebuild();
  if(live)stream.update(point);else respawn();
}
el('retry').onclick=()=>{
  if(waiting)depart(point,true);
  else {stream.reset();stream.update(point);message='重新連線中…';}
};
function refresh() {
  dirty=false;
  const slots=stream.active, pending=slots.some(s=>s.pending);
  data=slots.filter(s=>s.data).map(s=>s.data);
  const failed=slots.some(s=>s.failed);
  el('retry').hidden=!failed;
  message=failed?'圖資無法載入，請重試或改選離線試騎':pending?'載入附近道路…':'';
  rebuild();
  if(waiting && !pending) {
    if(roads.length) {respawn();waiting=false;}
    else if(!failed) message='附近沒有可騎道路，請重選起點或座標';
  }
}

function rebuild() {
  const scale=metres(point), span=390/scale, blocks=[], water=[], signals=[], trees=[];
  origin={...point}; roads=[];
  for(const tile of data) {
    for(const r of tile.roads) {
      if(Math.min(r.a.x,r.b.x)>point.x+span || Math.max(r.a.x,r.b.x)<point.x-span ||
         Math.min(r.a.z,r.b.z)>point.z+span || Math.max(r.a.z,r.b.z)<point.z-span) continue;
      roads.push(r);
    }
    signals.push(...(tile.signals||[]));trees.push(...(tile.trees||[]));
    for(const poly of tile.water||[])water.push(poly);
    for(const b of tile.blocks)if(b.points.some(p=>Math.abs(p.x-point.x)<span && Math.abs(p.z-point.z)<span))blocks.push(b);
  }
  if(streets) { scene.remove(streets); streets.children.forEach(o=>o.geometry.dispose()); }
  neighbours.setRoads(roads,blocks);
  streets=buildStreets(roads,blocks,origin,paint,water,signals,trees);
  scene.add(streets);
}

function respawn() {
  const hit=nearest(roads,point);
  if(!hit)return;
  point={x:hit.x,z:hit.z};
  rider.reset(0,0,hit.heading+(hit.road.oneway===-1?Math.PI:0));
  roadName=hit.road.name;
  paused=false;
  if(!cart.spot&&!errands.job)cart.place(roads,point,x=>neighbours.wall(x),errands.count);
  neighbours.update(0,point,0,true);
}
rebuild(); respawn();
el('talk').onclick=()=>{neighbours.talk();el('talk').blur();};
el('reset').onclick=()=>{respawn();el('reset').blur();};
window.addEventListener('keydown',e=>{
  if(viewing()||place.open||e.target.matches?.('input,select'))return;
  if(e.repeat)return;
  if(e.key.toLowerCase()==='r'&&!waiting)respawn();
  if(e.key.toLowerCase()==='f')setJob();
  if(e.key.toLowerCase()==='m')enterMarket();
  if(e.key.toLowerCase()==='c')changeView();
  if(e.key.toLowerCase()==='e'&&!e.repeat)neighbours.talk();
});
for(const btn of document.querySelectorAll('[data-key]')) {
  btn.onpointerdown=e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);rider.keys[btn.dataset.key]=true;};
  btn.onlostpointercapture=()=>{rider.keys[btn.dataset.key]=false;};
}
const ctx=el('radar').getContext('2d');
function radar(scale) {
  ctx.setTransform(1,0,0,1,178,114);
  ctx.fillStyle='#142f39';ctx.fillRect(-178,-114,356,228);
  ctx.strokeStyle='#77999d';ctx.lineCap='round';
  for(const r of roads) {
    ctx.beginPath();ctx.lineWidth=Math.max(2,r.width*0.85);
    ctx.moveTo((r.a.x-point.x)*scale,(r.a.z-point.z)*scale);
    ctx.lineTo((r.b.x-point.x)*scale,(r.b.z-point.z)*scale);ctx.stroke();
  }
  if(errands.job) {
    const {path,goal}=errands.job;
    const px=p=>(p.x-point.x)*scale,pz=p=>(p.z-point.z)*scale;
    ctx.strokeStyle='#47d8ff';ctx.lineWidth=5;ctx.beginPath();
    ctx.moveTo(px(path[0].a),pz(path[0].a));
    for(const leg of path)ctx.lineTo(px(leg.b),pz(leg.b));
    ctx.stroke();
    const hit=nearest(path,point);
    if(hit.distance*scale>14) {
      ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(0,0);
      ctx.lineTo(px(hit),pz(hit));ctx.stroke();ctx.setLineDash([]);
    }
    const k=Math.max(1,Math.abs(px(goal))/164,Math.abs(pz(goal))/100);
    ctx.fillStyle='#ffca59';ctx.beginPath();ctx.arc(px(goal)/k,pz(goal)/k,9,0,Math.PI*2);ctx.fill();
  }
  for(const a of neighbours.actors)if(a.active) {
    ctx.fillStyle=a.walk?'#85ffce':'#ff9991';
    ctx.beginPath();ctx.arc((a.x-point.x)*scale,(a.z-point.z)*scale,a.walk?3:4.5,0,Math.PI*2);ctx.fill();
  }
  if(cart.spot&&!errands.job) {
    const x=(cart.spot.x-point.x)*scale,z=(cart.spot.z-point.z)*scale;
    ctx.beginPath();ctx.arc(x,z,9,0,Math.PI*2);ctx.strokeStyle='#ff946a';ctx.lineWidth=4;ctx.stroke();
  }
  ctx.fillStyle='#fbfffa';ctx.font='bold 21px system-ui';ctx.fillText('N',-164,-85);
  ctx.rotate(-rider.heading);
  ctx.beginPath();ctx.moveTo(0,18);ctx.lineTo(12,-13);ctx.lineTo(0,-7);ctx.lineTo(-12,-13);ctx.closePath();
  ctx.fillStyle='#ffcf4e';ctx.fill();ctx.strokeStyle='#122531';ctx.lineWidth=3;ctx.stroke();
}
function tick(dt) {
  const scale=metres(point);
  // Reset the local physics origin each step. Translate live particles with it.
  rider.position.set(0,0,0);
  rider.update(dt,null,[],[]);
  const dx=rider.position.x, dz=rider.position.z;
  const next={x:point.x+dx/scale,z:point.z+dz/scale};
  const hit=nearest(roads,next,32/scale);
  const {lat,lng}=unproject(next);
  neighbours.update(dt,point,rider.getSpeedKmH());
  const contact=neighbours.blocksMove(point,next,scale);
  if(contact) {
    rider.speed=0; rider.clearSlide();
    info='前方有人車，請減速讓行';
  } else if(hit && inRegion(lat,lng) && !neighbours.wall(next) && hit.distance*scale<=hit.road.width/2+1.15) {
    point=next; travelled+=Math.hypot(dx,dz);
    roadName=hit.road.name;
    for(const p of rider.particleGroup.children)if(p.visible){p.position.x-=dx;p.position.z-=dz;}
  } else {
    // Glancing hits keep the component parallel to the kerb. Never snap
    // through a wall, move across a dead end, or reverse the bike.
    const h=hit?.heading??0, ux=Math.sin(h), uz=Math.cos(h);
    const along=dx*ux+dz*uz;
    const slip={x:point.x+along*ux/scale,z:point.z+along*uz/scale};
    const lane=hit&&nearest([hit.road],slip);
    if(lane && inRegion(lat,lng) && Math.abs(along)>Math.hypot(dx,dz)*0.68 &&
       lane.distance*scale<=hit.road.width/2+1.15 && !neighbours.wall(slip) &&
       !neighbours.blocksMove(point,slip,scale)) {
      point=slip; travelled+=Math.abs(along);
      const yaw=h+(Math.cos(h-rider.heading)<0?Math.PI:0);
      const diff=yaw-rider.heading;
      rider.heading+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*9);
      rider.speed*=Math.exp(-2*dt);
    } else {
      rider.speed=0; rider.clearSlide();
      info='已到路緣，按 R 回到車道';
    }
  }
  errands.update(dt,point,rider.getSpeedKmH(),contact||rider.isCrashed||!!info);
  mesh.position.x=mesh.position.z=0;
  if(Math.hypot(point.x-origin.x,point.z-origin.z)*scale>90)rebuild();
}

let nextHud=0;
function frame(now) {
  const dt=Math.min(0.05,(now-(last??now))/1000); last=now;
  requestAnimationFrame(frame);
  if(viewing()||place.open||document.hidden)return;
  if(el('fair').open){market.draw(dt,renderer);return;}
  if(online) {
    stream.update(point);
    if(dirty)refresh();
  }
  info='';
  if(!paused && dt>0)tick(dt);
  const scale=metres(origin);
  streets.position.set((origin.x-point.x)*scale,0,(origin.z-point.z)*scale);
  const j=errands.job;
  drop.visible=routeMarks.visible=!!j;
  if(j) {
    drop.position.set((j.goal.x-point.x)*scale,0,(j.goal.z-point.z)*scale);
    routeMarks.position.copy(drop.position);
    diamond.position.y=3.3+Math.sin(now*0.004)*0.18;diamond.rotation.y=now*0.0017;
  }
  cart.update(point,scale);
  courier(rider,j,dt,now/1000);
  if(view===2 && Math.abs(rider.speed)<0.5)orbit+=dt*0.56;
  else orbit=0;
  const x=Math.sin(rider.heading+orbit),z=Math.cos(rider.heading+orbit);
  shadow.position.set(0,0.03,0); shadow.rotation.z=rider.heading;
  let rear=[5.3,3.1,2.65][view];
  while(rear>1.3 && neighbours.wall({x:point.x-x*rear/scale,z:point.z-z*rear/scale}))rear-=0.6;
  camera.position.set(-x*rear,view===2?1.3:view===1?1.96:1.7+0.18*rear,-z*rear);
  if(view===2)camera.lookAt(0,0.83,0);
  else if(view===1)camera.lookAt(x*3.2,0.53,z*3.2);
  else camera.lookAt(x*5,1.05,z*5);
  if(now>=nextHud) {
    nextHud=now+80;
    radar(scale);jobHud();
    el('road').textContent=roadName||'街區巷道';
    el('speed').textContent=rider.getSpeedKmH();
    el('km').textContent=(travelled/1000).toFixed(1)+' km';
    const {lat,lng}=unproject(point);
    el('location').textContent=lat.toFixed(5)+'° N　'+lng.toFixed(5)+'° E';
    el('talk').hidden=!neighbours.near;
    el('notice').textContent=neighbours.caption || message || info || (rider.driftCharge===1?'放煞車！':rider.isPowerSliding?'甩尾蓄力 '+Math.floor(rider.driftCharge*100)+'%':rider.apexRemaining?'出彎加速':online?'全台連線 · 自由騎乘':'台北東區 · 離線試騎');
  }
  renderer.render(scene,camera);
}
requestAnimationFrame(frame);
