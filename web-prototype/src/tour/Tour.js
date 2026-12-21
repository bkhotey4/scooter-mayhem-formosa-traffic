import {cornerMart} from './CornerMart.js';
import {rideTogether} from './RideTogether.js';
import {fareRoute} from './NightFare.js';
import {doorFor} from './Mart.js';
import {sidewalkTalk} from './SidewalkTalk.js';
import {photoStory} from './PhotoStory.js';
import {blockPlay} from './BlockPlay.js';
import {patrol} from './Patrol.js';
import {defaultRide} from './MotorPool.js';
import { finale } from './Finale.js';
import { workshop } from './Workshop.js';
import { cleanupEvent } from './CleanupEvent.js';
import { district as offlineDistrict, crossing, redirect, credit, names } from './IslandRoad.js';
import { tunnels } from './Tunnels.js';
import { connections } from './Connections.js';
import {regions} from './Regions.js';
import { games } from './Passport.js';
import { regionalView } from './RegionalView.js';
import { islandArcade } from './IslandArcade.js';
import { avenueEvents } from './AvenueEvents.js';
import { streetPhone } from './Phone.js';
import { tourAudio } from './TourAudio.js';
import { tripBoard } from './TripBoard.js';
import { direction } from './SideTrips.js';
import * as T from 'three';
import { ScooterController } from '../physics/ScooterController.js';
import { ModelFactory } from '../models/ModelFactory.js';
import { StreetFleet, parkedNear } from './OnFoot.js';
import { taipei, buildStreets, streetMaterials, shopSigns } from './Streets.js';
import { installSky } from './Light.js';
import { dressCourier, NightCart } from './StreetDetails.js';
import { Errands, planErrand, guidance } from './Errands.js';
import { inMarketRange } from './Rings.js';
import { nightMarket } from './NightMarket.js';
import { avenueStart, skyline } from './Xinyi.js';
import { rainLight } from './RainLight.js';
import { Neighbours } from './Neighbours.js';
import { streetLife } from './StreetLife.js';
import { cast } from './StreetStories.js';
import { Transit, stops, closestStop, stationOrder } from './Transit.js';
import { StreetStream } from './Stream.js';
import { inRegion, starts, project, unproject, metres, nearest, bearing } from './Geo.js';
import { setupViewer } from './Google.js';
import district from '../city/real/taipei-east.json';

const el=id=>document.getElementById(id);
const scene=new T.Scene(), camera=new T.PerspectiveCamera(64,1,0.095,2450);
const renderer=new T.WebGLRenderer({canvas:el('view'),antialias:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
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
let region=null;
const taipeiView=skyline(scene),regional=regionalView(scene),roadView=tunnels(scene);
function updateSkyline(p,now,light){
  taipeiView(p,now,light);regional(region,p,now);roadView(districtNow(),p);
}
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
  new T.MeshBasicMaterial({color:0x49deff,side:T.DoubleSide}),192);
routeMarks.count=0;routeMarks.frustumCulled=false;scene.add(routeMarks);
const audio=tourAudio(el),sound=audio.sound;
const rider=new ScooterController(mesh,sound);
const fleet=new StreetFleet(scene,factory);
const choosing=()=>el('arrival').open;
const shadow=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x10242d,transparent:true,opacity:0.48}));
shadow.rotation.x=-Math.PI/2;shadow.scale.set(0.48,1.15,1);
scene.add(mesh,ground,shadow,rider.particleGroup);
const paint=streetMaterials(), base=taipei(district), demo=offlineDistrict(0).data;
installSky(scene,mesh,paint,el('light'));
const reflections=rainLight(renderer,paint.road,ground);
let origin, streets, roads=[], travelled=0, paused=false, last, roadName='', info='';
let point={...avenueStart}, data=[demo];
const brake=()=>{rider.keys={};if(rider.hornPressed){rider.hornPressed=false;sound.hornUp();}rider.speed=0;rider.clearSlide();rider.apexBoostTimer=0;};
const availableBike=()=>paused?null:fleet.active||parkedNear(fleet.slots,point,metres(point));
const garage=workshop(factory,errands,rider,fleet,brake,sound,availableBike,level=>chase.start(level));
const chase=patrol(scene,factory,errands,rider,sound,brake,()=>({
  p:point,roads,wall:p=>neighbours.wall(p),
  canRide:!paused&&!transit.ride&&!events.active&&!links.riding&&!!availableBike(),
  mount:prepareStart,
  traffic:(a,b)=>cleanup.blocks(a,b)||neighbours.blocksMove(a,b,metres(a)),
  depot:tab=>garage.open(tab)
}));
function prepareStart(level){
  if(!fleet.active)toggleRide();
  if(!fleet.active)return false;
  // The shop stages trials in a clear lane beside the parking space.
  // A street incident instead begins at the player's actual position.
  if(level>=0){
    const m=metres(point),road=nearest(roads,point,28/m,{scale:m,margin:2});
    if(road){
      const h=road.heading+(Math.cos(road.heading-rider.heading)<0?Math.PI:0);
      const dx=Math.sin(h),dz=Math.cos(h);
      for(const offset of [.45,4,2,6,8]){
        if(offset>road.road.width/2-.85)continue;
        const at=d=>({x:road.x+(dx*d-dz*offset)/m,z:road.z+(dz*d+dx*offset)/m});
        let clear=true;
        for(let i=-2;i<=14;i++){
          const a=at(i-1),b=at(i);
          if(neighbours.wall(b)||cleanup.blocks(a,b)||neighbours.blocksMove(a,b,m)){clear=false;break;}
        }
        if(!clear)continue;
        point=at(0);rider.heading=h;pullOut=null;break;
      }
    }
  }
  return true;
}
function midnight(){
  if(paused||events.active||transit.ride||links.riding||chase.active)return;
  if(!garage.open('chase'))dispatchInfo='靠近路邊機車或騎車停穩，按 Z 進午夜車行。';
}
el('depotLink').onclick=midnight;
el('chaseHome').onclick=()=>{
  const fresh=el('resume').hidden;
  el('arrival').close();
  if(fresh){
    // Start past the station crossing so the first light cannot trap a new rider.
    depart({...avenueStart,x:avenueStart.x+35/metres(avenueStart)},false,true);
    el('light').value='night';el('light').onchange();
  }
  midnight();
};
const premiere=finale(renderer,factory,paint,errands,rider,brake,sound,nightOrder);
const market=nightMarket(factory,mesh.getObjectByName('deliveryBox'),errands,brake,sound);
const block=blockPlay(renderer,factory,paint.road.map,errands,brake,sound,fresh=>{
  el('resume').hidden=fresh;el('homeMain').hidden=false;el('pickDistrict').hidden=true;
  premiere.homeStats();el('arrival').showModal();
});
el('bazaarLink').onclick=()=>{
  if(paused||events.active||transit.ride||links.riding||chase.active)return;
  if(fleet.active&&rider.getSpeedKmH()>=3){dispatchInfo='先停穩，再進廟口夜市。';return;}
  block.open();
};
const transit=new Transit(scene,factory);
const crowd=neighbours.crowd;
neighbours.cart=cart;
el('density').onchange=()=>{
  crowd.density=Number(el('density').value);
  el('density').blur();
};
const onAvenue=()=>data[0]===demo&&!online;
const districtNow=()=>onAvenue()?offlineDistrict(0):region?offlineDistrict(region.id):null;
function placeCart(anchor,index){
  const city=districtNow(),door=doorFor(city);
  const booth=city&&fareRoute(city,city.region?.stops||stops)[0];
  // Reserve the full width of the storefront, also after a delivery moves the cart.
  const blocked=p=>neighbours.wall(p)||(door&&Math.abs(p.x-door.x)*city.scale<5.6&&Math.abs(p.z-door.z)*city.scale<3.2)
    ||(booth&&Math.abs(city.x(p)-booth.x)<4.2&&Math.abs(city.z(p)-booth.z)<2.6);
  cart.place(roads,anchor,blocked,index);
}
const film=photoStory(scene,renderer,errands,sound,rider,brake,()=>({
  point,scale:metres(point),mounted:!!fleet.active,enabled:onAvenue()&&!paused&&!transit.ride&&!events.active&&!mart.wanted&&
    !chase.active&&!links.riding&&!choosing()&&!block.active&&!premiere.active
}));
el('filmStart').onclick=()=>{
  el('arrival').close();
  const district=offlineDistrict(0);
  depart(district.at(1054.4),false,true);
  point=district.at(1054.4,-12.55);rider.heading=1.84;setView(0);
  // Leave the bikes on the same side of the road as the shoot.
  for(const [i,d] of [1053,1108.8].entries()){
    if(fleet.slots[i])Object.assign(fleet.slots[i],district.at(d,-11.2));
  }
  neighbours.update(0,point,0,false,rider.heading);
  el('light').value='sunset';el('light').onchange();
  film.track();
};
el('filmLink').onclick=()=>{if(onAvenue())film.track();};
const sidewalk=sidewalkTalk(film.say,errands,sound,setJob,film.track);
const mart=cornerMart(scene,renderer,errands,sound,brake,()=>({
  city:districtNow(),point,mounted:!!fleet.active,heading:rider.heading,
  keys:rider.keys,turn:angle=>{rider.heading+=angle;},say:film.say,guest:film.guest,talking:film.talking,
  suspended:film.following||mart.wanted,blocked:p=>neighbours.wall(p)||!!cart.spot&&Math.hypot(p.x-cart.spot.x,p.z-cart.spot.z)*metres(p)<3,
  enabled:!paused&&!events.active&&!transit.ride&&!chase.active&&!links.riding&&!choosing()&&!block.active&&!premiere.active,
  trackFare:i=>fare.track(i),bike:!!availableBike(),chase:()=>chase.start(-2),message:text=>{dispatchInfo=text;nextHud=0;},
  faceStreet:()=>{setView(0);rider.heading=Math.PI/2;nextHud=0;}
}));
el('martStart').onclick=()=>{
  el('arrival').close();
  const target=offlineDistrict(0),door=doorFor(target);
  depart(target.at(target.x(door)),false,true);
  point={...door};rider.heading=Math.PI/2;setView(0);
  if(fleet.slots[0])Object.assign(fleet.slots[0],target.at(target.x(door)+.72,11.36),{heading:rider.heading});
  neighbours.update(0,point,0,false,rider.heading);
  el('light').value='night';el('light').onchange();mart.enter();
};
const fare=rideTogether(scene,factory,mesh,errands,sound,brake,()=>({
  frontShot:view===3,
  p:point,rider,renderer,city:districtNow(),mounted:!!fleet.active,guest:film.guest,say:film.say,
  ready:!paused&&!events.active&&!transit.ride&&!links.riding&&!chase.active&&!mart.active&&!mart.wanted&&!choosing()&&!premiere.active&&!block.active,
  busy:mart.lost.active||film.following||errands.story.report!==null,
  mount:stageFare,note:t=>{dispatchInfo=t;nextHud=0;},
  focus:()=>{el('tools').open=false;activities(false);setView(0);nextHud=0;dispatchInfo='';}
}));
function stageFare(x){
  const city=districtNow();if(!city)return false;
  if(fare.active&&Math.abs(city.z(point))>15){
    fare.trip.say('先騎回主幹道，再按 R 調整車道。');return false;
  }
  const scale=city.scale;
  const lanes=[7.3,5.5,9.5,3.1,10.6];
  let landing;
  // Leave the running street and its traffic intact. Find a clear space
  // beside the pickup instead of teleporting past a blocked junction.
  for(const space of [19,8,2])for(const z of lanes){
    if(landing)break;
    const test=city.at(x,z);
    if(!nearest(roads,test,24/scale,{scale,margin:1})||neighbours.wall(test))continue;
    let free=true;
    for(let i=-2;i<=space;i++){
      const a=city.at(x+i-1,z),b=city.at(x+i,z);
      if(cleanup.blocks(a,b)||neighbours.blocksMove(a,b,scale)){free=false;break;}
    }
    if(free)landing=test;
  }
  if(!landing)return false;
  if(!fleet.active){
    const parked=availableBike();
    if(parked)toggleRide();
    else{
      const loan=fleet.slots.find(slot=>slot.courtesy)??{courtesy:true,id:'cygnus',name:'雙載 125'};
      Object.assign(loan,landing,{heading:Math.PI/2,visited:true,parked:false});
      if(!fleet.slots.includes(loan))fleet.slots.push(loan);
      fleet.active=loan;mesh.userData.setVehicle(loan.id);garage.apply();
    }
  }
  if(!fleet.active)return false;
  point=landing;pullOut=null;setView(0);
  rider.reset(0,0,Math.PI/2);mesh.rotation.set(0,Math.PI/2,0);
  // The shutter can be pressed before the first animation frame after boarding.
  mesh.visible=true;courier(rider,null,0,performance.now()/1000);
  return true;
}
el('fareStart').onclick=()=>{
  const fresh=el('resume').hidden;
  el('arrival').close();
  if(!fresh&&districtNow()){fare.track();return;}
  const city=offlineDistrict(0),stop=fareRoute(city,stops)[0];
  depart(city.at(stop.x),false,true);point=city.at(stop.x-1.35,12.48);
  rider.heading=.7;setView(0);el('light').value='night';el('light').onchange();
  if(fleet.slots[0])Object.assign(fleet.slots[0],city.at(stop.x-.1,11.15),{heading:Math.PI/2});
  neighbours.update(0,point,0,false,rider.heading);fare.track();
};
const events=avenueEvents(scene,factory,errands,sound,rider,brake,
  ()=>({point,mounted:!!fleet.active,region,avenue:(onAvenue()||!!region)&&!paused}),
  p=>{
    point=p;crowd.closedCourse=false;nextHud=0;
    mesh.rotation.set(0,rider.heading,0);
    if(Math.hypot(point.x-origin.x,point.z-origin.z)*metres(point)>90)rebuild();
    neighbours.update(0,point,0,true,rider.heading);
  });
function eventFrame(dt,now) {
  const shot=events.step(dt);
  if(!shot)return;
  point=shot.p;
  const race=shot.mode==='race',waitingCab=shot.mode==='hail';
  const dir=shot.dir||1,heading=dir*Math.PI/2;
  if(Math.hypot(point.x-origin.x,point.z-origin.z)*metres(point)>90)rebuild();
  const scale=metres(origin);
  streets.position.set((origin.x-point.x)*scale,0,(origin.z-point.z)*scale);
  updateSkyline(point,now,el('light').value);
  transit.refresh(point,onAvenue());cart.update(point,scale);
  crowd.closedCourse=true;
  crowd.update(dt,point,scale,locals,cart.spot,null,heading);
  for(const a of neighbours.actors)a.group.visible=false;
  for(const m of [...badges,...fleet.models])m.visible=false;
  drop.visible=routeMarks.visible=false;
  fleet.person.body.visible=waitingCab;
  if(waitingCab)fleet.person.body.rotation.y=dir>0?Math.PI:0;
  mesh.visible=shadow.visible=race;
  if(race){
    mesh.position.set(0,0,0);
    mesh.rotation.set(0,heading-shot.lean*.46,shot.lean,'YXZ');
    shadow.scale.set(.48,1.15,1);shadow.rotation.z=heading;
    if(rider.frontWheel)rider.frontWheel.rotation.x+=dt*shot.speed;
    courier(rider,null,dt,now/1000);
    camera.position.set(-5.3,2.3,0);camera.lookAt(9,1.28,0);
  } else if(waitingCab){
    const dz=(point.z-(region?.origin||avenueStart).z)*scale;
    camera.position.set(4*dir,3.6,dir*16-dz);
    camera.lookAt(-2*dir,1,dir*8-dz);
  } else {
    camera.position.set(-8*dir,3.3,1.35*dir);camera.lookAt(7*dir,1,0);
  }
  if(sound.initialized){
    sound.tick(dt,{pos:{x:0,z:0},active:true,heading,onFoot:waitingCab,speedKmH:shot.speed,musicIntensity:race?1:.5});
    sound.updateEngine(shot.speed,race&&!!(rider.keys.w||rider.keys.arrowup));
  }
  crowd.draw(camera,point,scale);
  reflections(scene,camera,streets,el('surface').value==='wet');
  renderer.render(scene,camera);
}
function openStation() {
  if(!onAvenue()||fleet.active||transit.ride||paused||document.querySelector('dialog[open]'))return;
  const {station,distance}=closestStop(point);
  if(distance>9)return;
  sound.playStationChime();
  brake();
  transit.open(station,errands.job,(route,take)=>{
    if(take&&!errands.job)beginJob(stationOrder(route));
    transit.board(route);brake();sound.playTrainRide(transit.ride.duration);
  });
}
el('board').onclick=openStation;
el('exitStation').onclick=()=>el('station').close();
el('station').onclose=()=>{brake();el('board').blur();};
window.addEventListener('keydown',e=>{
  if(transit.ride||el('station').open||board.dialog.open)e.stopImmediatePropagation();
},true);
const life=streetLife(scene,factory,errands,brake,()=>{
  el('light').value='day';el('light').onchange();
},sound,{ready:()=>!!availableBike(),start:()=>chase.start(-1)},()=>block.open());
const locals=neighbours.actors.filter(a=>a.role!==null);
const board=tripBoard(el,errands,sound,brake,locals,neighbours);
el('sideLink').onclick=()=>{if(!paused&&!transit.ride&&!document.querySelector('dialog[open]'))board.open(onAvenue());};
const phone=streetPhone(errands,locals,sound,brake,()=>({
  p:point,heading:rider.heading,mounted:!!fleet.active,paused,
  crew:()=>premiere.openCrew(),region,station:onAvenue()&&closestStop(point),side:el('sideLink').textContent,
  fares:districtNow()&&!film.following&&!mart.lost.active&&!mart.wanted&&!chase.active?i=>fare.track(i):null
}));
const badges=locals.map(a=>{
  const marker=new T.Mesh(new T.OctahedronGeometry(0.135),new T.MeshBasicMaterial({color:0xffcc65}));
  scene.add(marker);return marker;
});
let selected=0,streetHeading=0;
function interact() {
  if(paused||choosing()||viewing()||place.open||el('fair').open||life.dialog.open)return;
  el('talk').blur();
  if(mart.lost.talk())return;
  if(fare.talk())return;
  if(errands.story.report===null&&!fleet.active&&mart.enter())return;
  if(errands.story.report===null&&film.interact())return;
  if(!fleet.active&&errands.story.report===null&&board.interact(point))return;
  sound.playUiClick();
  if(neighbours.near?.role!=null||errands.story.report!==null)life.open(neighbours.near);
  else if(neighbours.near&&!fleet.active&&!chase.active)sidewalk(neighbours.near,neighbours.intro,onAvenue());
  else neighbours.talk();
}
function storyHint(){
  const button=el('storyLink');
  button.hidden=paused;
  const a=locals[selected],s=errands.story;
  if(s.report!==null){button.textContent='警察到場 · 按 E 處理糾紛';return;}
  if(!a.active){button.textContent='街坊故事 · '+cast[selected]+' 暫時不在附近　›';return;}
  const x=a.x-point.x,z=a.z-point.z;
  const diff=Math.atan2(x,z)-rider.heading;
  const dir=Math.cos(diff)<-0.4?'後方':Math.cos(diff)>0.8?'前方':Math.sin(diff)>0?'左側':'右側';
  button.textContent='街坊 '+life.count()+'/3　'+cast[selected]+' · '+dir+Math.round(Math.hypot(x,z)*metres(point))+' m　›';
}
el('storyLink').onclick=()=>{
  if(errands.story.report!==null)interact();
  else {selected=(selected+1)%4;storyHint();}
};
life.dialog.addEventListener('close',()=>{
  const next=locals.find(a=>a.role<3&&!(errands.story.stamps&(1<<a.role)));
  selected=next?.role??3;
});
const atMarket=()=>!paused && !errands.job && inMarketRange(cart.spot,point,metres(point),rider.getSpeedKmH());
function enterMarket() {
  if(atMarket()&&!viewing()&&!place.open&&!el('fair').open)market.open();
}
el('market').onclick=enterMarket;
const viewing=setupViewer(()=>({...unproject(point),heading:bearing(rider.heading)}),brake);
function toggleRide() {
  if(paused||choosing()||viewing()||place.open||el('fair').open)return;
  const scale=metres(point);
  if(fleet.active) {
    if(Math.abs(rider.getSpeedKmH())>=3||rider.isCrashed)return;
    const h=rider.heading;
    for(const side of [1,-1]) {
      const p={x:point.x+side*Math.cos(h)/scale,z:point.z-side*Math.sin(h)/scale};
      if(neighbours.wall(p)||neighbours.blocksMove(point,p,scale))continue;
      Object.assign(fleet.active,point,{heading:h,parked:true});
      fleet.active=null;point=p;break;
    }
  } else {
    const slot=parkedNear(fleet.slots,point,scale);
    if(!slot)return;
    fleet.active=slot;slot.parked=false;slot.visited=true;
    point={x:slot.x,z:slot.z};
    mesh.userData.setVehicle(slot.id);garage.apply();
    rider.reset(0,0,slot.heading);
    // Ease away from a row of parked scooters when starting at the kerb.
    const lane=nearest(roads.filter(r=>Math.abs(Math.cos(Math.atan2(r.b.x-r.a.x,r.b.z-r.a.z)-slot.heading))>.92),
      point,32/scale,{scale,margin:1.15});
    pullOut=lane&&lane.distance*scale>2.5?{road:lane.road,heading:slot.heading}:null;
  }
  brake();orbit=0;
  el('mount').blur();
}
el('mount').onclick=toggleRide;
let view=0, orbit=0, dispatchInfo='', pullOut=null;
const setView=mode=>{
  view=mode;orbit=0;
  el('camera').textContent=['追車視角 C','近距離 C','環車視角 C','車側特寫 C'][view];
  el('fareCam').textContent=view===3?'追車':'特寫';
  el('camera').blur();
};
const changeView=()=>setView((view+1)%4);
el('camera').onclick=changeView;
el('fareCam').onclick=()=>{
  setView(view===3?0:3);el('fareCam').blur();
};
function setJob() {
  if(paused||viewing()||place.open)return;
  if(errands.job) {
    errands.job=null;errands.receipt='已取消委託';
    placeCart(point,errands.count);
    return;
  }
  const route=planErrand(roads.filter(r=>!r.link),point,rider.heading,p=>neighbours.wall(p),errands.count);
  if(!route) {dispatchInfo='附近路線太短，換條街再試。';return;}
  beginJob(route);
}
// Optional epilogue from a fresh title-screen run. Opening the race during
// an existing trip always returns to the same street and order instead.
function nightOrder(){
  if(errands.job)return;
  depart({...stops[2]},false,true);
  el('light').value='night';el('light').onchange();
  const route=stationOrder({from:stops[2],to:stops[3]});
  beginJob(route);
  Object.assign(errands.job,{client:'小晴',item:'散場宵夜',pay:160,crewSupper:true,
    line:'帶熱騰騰的滷肉飯去 101 廣場！可搭車 T 或騎車 G。'});
  nextHud=0;
}
function beginJob(route) {
  dispatchInfo='';
  sound.playAppNotification();
  errands.begin(route,neighbours.near?.role===3?errands.count%3:neighbours.near?.type??errands.count%3);
  if(region){
    const job=errands.job;
    job.item=region.snack;
    job.line='幫我帶一份'+region.snack+'！';
    if(errands.tour.scores[region.id]>=games[region.game].goal){
      job.pay+=20;
      job.line='在地集章加碼 $20 · '+region.snack;
    }
  }
  placeCart(route.goal,errands.count+1);
  paintJob(route);
}
function paintJob(route){
  const matrix=new T.Matrix4(),scale=metres(point);
  let count=0,offset=5;
  for(const leg of route.path) {
    while(offset<leg.length && count<routeMarks.instanceMatrix.count) {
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
function activities(open){
  el('dispatch').classList.toggle('expanded',open);
  el('activityList').setAttribute('aria-expanded',String(open));
  el('activityList').textContent=open?'收起活動 −':'城市活動 ＋';
}
el('activityList').onclick=()=>activities(!el('dispatch').classList.contains('expanded'));
el('dispatch').addEventListener('click',e=>{
  if(e.target.closest('button')&&e.target!==el('activityList'))activities(false);
});
function jobHud() {
  const j=errands.job;
  el('filmLink').hidden=!onAvenue()||paused;
  el('pads').querySelector('[data-key=" "]').textContent=fleet.active?'煞車':'跑步';
  const parked=parkedNear(fleet.slots,point,metres(point));
  el('mount').hidden=paused||(!fleet.active&&!parked);
  el('mount').disabled=!!fleet.active&&rider.getSpeedKmH()>=3;
  el('garageLink').hidden=el('mount').hidden||el('mount').disabled||rider.isCrashed;
  el('mount').textContent=fleet.active?(el('mount').disabled?'停穩可下車':'下車 G'):parked?'上車 G · '+parked.name:'';
  el('help').textContent=fleet.active?'W 加速　A / D 轉向　S 減速　空白鍵煞車　H 喇叭':'W / S 步行　A / D 轉向　Shift 跑步　靠近車輛按 G';
  el('forward').textContent=fleet.active?'油門':'前進';
  el('reverse').textContent=fleet.active?'倒車':'後退';
  el('dispatch').classList.toggle('busy',!!j);
  el('ledger').textContent=errands.count+' 單 · $'+errands.cash+
    (errands.mart.coffee?' · 咖啡 '+Math.ceil(errands.mart.coffee)+'s':'')+
    (errands.mart.meals?' · 補給 ×'+errands.mart.meals:'');
  el('client').textContent=j?j.client+' · '+j.item:region?region.name+'街坊':'街坊小幫手';
  el('jobAction').disabled=paused;
  el('market').hidden=!atMarket();
  el('dispatch').classList.toggle('atBazaar',atMarket()&&!fleet.active);
  const stop=onAvenue()&&closestStop(point);
  el('sprint').hidden=(!stop&&!region)||paused;
  el('hail').hidden=(!stop&&!region)||!!fleet.active||paused;
  el('board').hidden=!stop||paused;
  if(stop) {
    const here=stop.distance<=9;
    el('board').disabled=!here||!!fleet.active;
    el('board').textContent='Ⓜ '+stop.station.name+'站 · '+(here?(fleet.active?'停穩下車 G':'搭車 T'):direction(point,stop.station,rider.heading,metres(point)));
  }
  cleanup.hud();
  links.guide(paused?null:districtNow(),point,rider.heading);
  board.hud(point,rider.heading,!!fleet.active,paused,travelled);
  el('dispatch').classList.toggle('sideActive',board.side.id!==-1);
  el('dispatch').classList.toggle('talking',errands.story.report!==null);
  el('jobAction').textContent=j?'取消委託 F':neighbours.near?'幫忙跑腿 F':'接單 F';
  el('progress').hidden=!j||!j.hold;
  if(!j) {
    el('task').textContent=dispatchInfo||errands.receipt||(onAvenue()?'街坊互動 E · 捷運／台鐵 T':region?'在地外送 · '+region.snack+'　集章加碼 $20':'按 F 接單，或停在路人旁幫忙。');
    return;
  }
  el('progress').value=j.hold;
  const hint=j.hold?'停穩交件中…':guidance(j,point,rider.heading);
  const seconds=Math.ceil(j.par-j.elapsed);
  el('task').textContent=(j.elapsed<3?j.line:hint)+'　'+j.name+' · $'+j.pay+
    (seconds>0?' · 準時加碼 '+seconds+' 秒':' · 不限時');
}
const cleanup=cleanupEvent(scene,errands,brake,sound,neighbours,()=>({
  city:paused?null:districtNow(),p:point,yaw:rider.heading,speed:fleet.active?rider.getSpeedKmH():0
}));
const links=connections(errands,sound,brake,()=>({city:districtNow(),p:point}),arriveCity);
function arriveCity({to,point:landing,dir,service}) {
  const previous=districtNow(),bike=fleet.active,job=errands.job;
  if(!previous||previous.id===to.id)return;
  film.reset();mart.lost.reset();fare.reset();
  cleanup.reset();
  region=to.region;point=landing;data=[to.data];pullOut=null;
  shopSigns(paint,region);el('localGame').textContent=games[region?.game??0].name+' L';
  fleet.reset();neighbours.reset();cart.spot=null;cart.group.visible=false;
  if(service){
    brake();rider.reset(0,0,Math.PI/2);
    if(bike)mesh.userData.setVehicle(bike.id);
  }
  if(bike){
    Object.assign(bike,point,{parked:false,visited:true});
    fleet.active=bike;fleet.slots.push(bike);
  }
  rebuild();
  const front=service?0:to.ends[dir===1?0:1]+dir*38;
  streetHeading=dir*Math.PI/2;
  const block=to.at(front,dir*8);
  if(!bike){
    const hit=nearest(roads,block);
    const walk=fleet.arrive(roads,hit,streetHeading,p=>neighbours.wall(p));
    defaultRide(errands.pool,fleet.slots[0]);
    if(service)point=walk;
  }
  neighbours.meetLocals(block,streetHeading);
  neighbours.update(0,point,0,true,rider.heading);
  roadName=service?to.region?.road||'信義路四段':'環島公路';
  links.clear();
  const reward=service?0:credit(errands,previous.id,to.id);
  if(job){
    redirect(job,to,point,dir);
    paintJob(job);
    job.line=job.item+' 改送'+job.name;
  }else placeCart(block,errands.count);
  dispatchInfo='';
  links.message('抵達'+names[to.id]+(reward?'　公路獎金 +$'+reward:'')+(job?' · 改送轉運站':''));
  if(reward)sound.playCash();
  nextHud=0;
}
const arcade=islandArcade(errands,sound,brake,item=>{
  if(choosing())el('arrival').close();
  if(item.id===0)depart({...avenueStart},false,true);
  else depart({...item.origin},false,false,item);
});
el('localGame').onclick=()=>{
  if(!paused&&!online&&!events.active&&!transit.ride)arcade.show(region||regions[0]);
};
let online=false, dirty=false, waiting=false, message='';
const stream=new StreetStream(()=>{dirty=true;});
el('choosePlace').onclick=()=>el('places').click();
starts.forEach(([name],i)=>el('start').add(new Option('全台｜'+name,i)));
el('start').add(new Option('自訂座標','custom'));
function choose(value) {
  el('arrival').close();brake();
  if(value==='avenue'&&data[0]===demo&&!travelled&&!fleet.active&&el('resume').hidden)return;
  if(value==='custom') { el('locate').click();return; }
  if(value==='avenue'){depart({...avenueStart},false,true);return;}
  depart(project(...starts[value==='local'?0:Number(value)].slice(1)),value!=='local');
}
el('start').onchange=e=>choose(e.target.value);
el('east').onclick=()=>choose('local');
el('avenue').onclick=()=>choose('avenue');
el('places').onclick=()=>{brake();premiere.homeStats();el('pickDistrict').hidden=el('resume').hidden;el('homeMain').hidden=!el('resume').hidden;el('start').value='';el('arrival').showModal();};
el('arrival').onclose=()=>{brake();el('resume').hidden=false;el('tools').open=false;};
el('resume').onclick=()=>el('arrival').close();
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
function depart(p,live,avenueRide=false,destination=null) {
  film.reset();mart.lost.reset();fare.reset();
  region=destination;
  shopSigns(paint,region);
  el('localGame').hidden=live;
  el('localGame').textContent=games[region?.game??0].name+' L';
  board.reset();phone.reset();links.clear();cleanup.reset();activities(false);
  errands.job=null;errands.receipt=dispatchInfo="";cart.spot=null;cart.group.visible=false;
  dirty=false; stream.reset(); neighbours.reset();fleet.reset(); brake(); point=p;online=live;
  rider.reset();travelled=0;roadName='';paused=waiting=live;
  message=live?'載入附近道路…':'';
  el('retry').hidden=true;
  data=live?[]:[region?offlineDistrict(region.id).data:avenueRide?demo:base];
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
    if(roads.length) {respawn(true);waiting=false;}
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
  const streetsOnly=roads.filter(r=>!r.link);
  neighbours.setRoads(streetsOnly,blocks);
  crowd.rebuild(streetsOnly,point,q=>neighbours.wall(q),onAvenue()?stops:[],trees);
  if(fleet.slots.length)fleet.populate(streetsOnly,point,p=>neighbours.wall(p));
  streets=buildStreets(roads,blocks,origin,paint,water,signals,trees);
  scene.add(streets);
}

function respawn(arriving=false) {
  pullOut=null;
  const hit=nearest(roads,point);
  if(!hit)return;
  point={x:hit.x,z:hit.z};
  rider.reset(0,0,hit.heading+(hit.road.oneway===-1?Math.PI:0));
  if(arriving||!fleet.slots.length){
    point=fleet.arrive(roads,hit,rider.heading,p=>neighbours.wall(p));
    defaultRide(errands.pool,fleet.slots[0]);
  }
  else if(!fleet.active) {
    const closest=[...fleet.slots].sort((a,b)=>Math.hypot(point.x-a.x,point.z-a.z)-Math.hypot(point.x-b.x,point.z-b.z))[0];
    if(closest)point={x:closest.x-Math.sin(closest.heading)*1.7/metres(point),z:closest.z-Math.cos(closest.heading)*1.7/metres(point)};
  }
  roadName=hit.road.name;
  paused=false;
  if(arriving||!locals.some(a=>a.station)){
    streetHeading=rider.heading;
    neighbours.meetLocals(point,streetHeading);
  }
  if(!cart.spot&&!errands.job)placeCart(point,errands.count);
  neighbours.update(0,point,0,true,rider.heading);
}
rebuild(); respawn();el('places').click();
el('talk').onclick=interact;
el('reset').onclick=()=>{respawn();el('reset').blur();};
window.addEventListener('keydown',e=>{
  if(choosing()||viewing()||place.open||e.target.matches?.('input,select'))return;
  if(e.repeat||document.querySelector('dialog[open]'))return;
  if(e.key.toLowerCase()==='n'&&!paused&&!events.active&&!links.riding)premiere.intro();
  if(e.key.toLowerCase()==='o')el('bazaarLink').click();
  if(e.key.toLowerCase()==='z')midnight();
  if(e.key.toLowerCase()==='i')garage.open();
  if(e.key.toLowerCase()==='u')cleanup.show();
  if(e.key.toLowerCase()==='k'&&!paused)links.open();
  if(e.key.toLowerCase()==='l')el('localGame').click();
  if(e.key.toLowerCase()==='x')events.menu();
  if(e.key.toLowerCase()==='y')events.hail();
  if(e.key.toLowerCase()==='v')phone.open();
  if(e.key.toLowerCase()==='b')el('sideLink').click();
  if(e.key.toLowerCase()==='p')board.shoot();
  if(e.key.toLowerCase()==='r'&&!waiting)respawn();
  if(e.key.toLowerCase()==='f')setJob();
  if(e.key.toLowerCase()==='m')enterMarket();
  if(e.key.toLowerCase()==='g')toggleRide();
  if(e.key.toLowerCase()==='c')changeView();
  if(e.key.toLowerCase()==='e')interact();
  if(e.key.toLowerCase()==='j')el('storyLink').click();
  if(e.key.toLowerCase()==='t')openStation();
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
  for(const a of fleet.slots)if(a.parked) {
    const x=(a.x-point.x)*scale,z=(a.z-point.z)*scale;
    ctx.fillStyle='#51e2ff';ctx.fillRect(x-5,z-5,10,10);
  }
  for(const a of neighbours.actors)if(a.active) {
    ctx.fillStyle=a.role!==null?(a.role===selected?'#ffffff':'#ffca59'):a.walk?'#85ffce':'#ff9991';
    ctx.beginPath();ctx.arc((a.x-point.x)*scale,(a.z-point.z)*scale,a.role!==null?5:a.walk?3:4.5,0,Math.PI*2);ctx.fill();
  }
  if(cart.spot&&!errands.job) {
    const x=(cart.spot.x-point.x)*scale,z=(cart.spot.z-point.z)*scale;
    ctx.beginPath();ctx.arc(x,z,9,0,Math.PI*2);ctx.strokeStyle='#ff946a';ctx.lineWidth=4;ctx.stroke();
  }
  ctx.fillStyle='#fbfffa';ctx.font='bold 21px system-ui';ctx.fillText('N',-164,-85);
  if(onAvenue())for(const stop of stops) {
    const x=(stop.x-point.x)*scale,z=(stop.z-point.z)*scale;
    ctx.fillStyle='#345ab8';ctx.fillRect(x-12,z+9,24,24);
    ctx.fillStyle='white';ctx.fillText('M',x-10,z+29);
  }
  const city=districtNow();
  if(city)for(const gate of city.gates){
    const x=gate.edge-city.x(point),z=-city.z(point);
    if(Math.abs(x)>168||Math.abs(z)>104)continue;
    ctx.fillStyle='#48e3b4';ctx.fillRect(x-5,z-14,10,28);
  }
  if(!fare.active)cleanup.radar(ctx);
  const tracked=phone.target();
  if(tracked?.station){
    const x=(tracked.x-point.x)*scale,z=(tracked.z-point.z)*scale;
    const k=Math.max(1,Math.abs(x)/160,Math.abs(z)/99);
    ctx.strokeStyle='#ff9176';ctx.lineWidth=4;
    ctx.beginPath();ctx.arc(x/k,z/k,13,0,Math.PI*2);ctx.stroke();
  }
  chase.radar(ctx);
  film.radar(ctx);
  mart.radar(ctx);
  mart.lost.radar(ctx);
  fare.radar(ctx);
  ctx.rotate(-rider.heading);
  ctx.beginPath();ctx.moveTo(0,18);ctx.lineTo(12,-13);ctx.lineTo(0,-7);ctx.lineTo(-12,-13);ctx.closePath();
  ctx.fillStyle='#ffcf4e';ctx.fill();ctx.strokeStyle='#122531';ctx.lineWidth=3;ctx.stroke();
}
// Keep the assisted run on the pavement when another pedestrian is
// standing in the way. Every alternative still respects the collision map.
function footStep(from,heading,length,scale,assist){
  const sn=Math.sin(heading),cs=Math.cos(heading);
  const at=(ahead,side)=>({x:from.x+(sn*ahead+cs*side)/scale,z:from.z+(cs*ahead-sn*side)/scale});
  function open(p){
    return !neighbours.wall(p)&&!cleanup.blocks(from,p)&&!neighbours.blocksMove(from,p,scale,false)
      &&nearest(roads,p,35/scale,{scale,margin:5});
  }
  const next=at(length,0),lane=open(next);
  if(lane)return {next,lane};
  if(!assist||length<=0)return;
  // Prefer the side with more room past the obstruction, even if the
  // first step has to be completely lateral.
  for(const turn of [.63,1.12,Math.PI/2]){
    const side=Math.sin(turn)*length,forward=Math.cos(turn)*length;
    const left=at(forward,side),right=at(forward,-side);
    const l=open(left),r=open(right);
    if(!l&&!r)continue;
    const clearance=sign=>Number(!!open(at(.6,sign*.9)))+Number(!!open(at(1.4,sign*1.2)));
    if(l&&(!r||clearance(1)>=clearance(-1)))return {next:left,lane:l};
    return {next:right,lane:r};
  }
}
// At 45 km/h a 0.8 s look-ahead is about ten metres. Sample short spans
// so both crosswalk pedestrians and the moving collection truck are seen.
function fareSpeed(scale){
  const step=.85,dx=Math.sin(rider.heading)*step/scale,dz=Math.cos(rider.heading)*step/scale;
  let a=point;
  for(let i=1;i<=14;i++){
    const b={x:a.x+dx,z:a.z+dz};
    if(neighbours.blocksMove(a,b,scale)||cleanup.blocks(a,b)){
      fare.trip.obstacle=true;
      return Math.min(12.5,Math.sqrt(16*Math.max(0,step*i-1.4)));
    }
    a=b;
  }
  fare.trip.obstacle=false;
  return 12.5;
}
function tick(dt) {
  const scale=metres(point);
  crowd.onFoot=!fleet.active;
  if(!fleet.active) {
    const k=rider.keys;
    rider.heading+=((k.a||k.arrowleft?1:0)-(k.d||k.arrowright?1:0))*dt*2.25;
    const guide=mart.lost.steer(dt)||film.steer(dt),run=k.shift||k[' ']||guide==='run'||mart.wanted;
    const speed=run?(errands.mart.coffee>0?6.45:5.35):2.25;
    let distance=guide==='stop'?0:((guide==='run'||k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0))*dt*speed;
    neighbours.update(dt,point,Math.abs(distance)*3.6/dt,false,rider.heading);
    const step=footStep(point,rider.heading,distance,scale,guide==='run'||mart.wanted);
    if(step) {
      point=step.next;roadName=step.lane.road.name;
    } else distance=0;
    fleet.person.step(distance);audio.step(distance,run);
    errands.update(dt,point,Math.abs(distance)*3.6/dt);
    if(Math.hypot(point.x-origin.x,point.z-origin.z)*scale>90)rebuild();
    return;
  }
  if(pullOut) {
    const k=rider.keys;
    const lane=nearest([pullOut.road],point);
    const h=pullOut.heading;
    const across=((lane.x-point.x)*Math.cos(h)-(lane.z-point.z)*Math.sin(h))*scale;
    if(k.a||k.d||k.arrowleft||k.arrowright||k.s||k.arrowdown||Math.abs(across)<1.2||lane.distance*scale>pullOut.road.width) {
      pullOut=null;
    } else if(rider.speed>0.2) {
      const aim=h+Math.sign(across)*Math.min(0.26,Math.max(0,Math.abs(across)-1.6)*0.15);
      rider.heading=T.MathUtils.damp(rider.heading,aim,6,dt);
      if(Math.abs(across)<1.6 && Math.abs(rider.heading-h)<0.035){rider.heading=h;pullOut=null;}
    }
  }
  // Reset the local physics origin each step. Translate live particles with it.
  rider.position.set(0,0,0);
  // At walking pace let the rider paddle the scooter around a parked car.
  // Blend out before the normal steering model reaches full authority.
  const k=rider.keys;
  const turn=Number(!!(k.a||k.arrowleft))-Number(!!(k.d||k.arrowright));
  const creep=Math.max(0,1-Math.abs(rider.speed)/1.65);
  rider.heading+=turn*creep*dt*1.13*(rider.speed<-.05?-1:1);
  rider.update(dt,null,[],[]);
  if(fare.limited&&rider.speed>0){
    const ceiling=fareSpeed(scale);
    if(rider.speed>ceiling){
      rider.position.multiplyScalar(ceiling/rider.speed);
      rider.speed=rider.prevSpeed=ceiling;
    }
  }
  const dx=rider.position.x, dz=rider.position.z;
  const next={x:point.x+dx/scale,z:point.z+dz/scale};
  const surface=nearest(roads,next,32/scale,{scale,margin:1.15});
  const {lat,lng}=unproject(next);
  neighbours.update(dt,point,rider.getSpeedKmH(),false,rider.heading);
  const contact=cleanup.blocks(point,next)||neighbours.blocksMove(point,next,scale);
  const impact=contact&&Math.abs(rider.speed)>1.25;
  if(contact) {
    rider.speed=0; rider.clearSlide();
    info='前方有人車，請減速讓行';
  } else if(surface && inRegion(lat,lng) && !neighbours.wall(next)) {
    point=next; travelled+=Math.hypot(dx,dz);
    roadName=surface.road.name;
    for(const p of rider.particleGroup.children)if(p.visible){p.position.x-=dx;p.position.z-=dz;}
  } else {
    // Glancing hits keep the component parallel to the kerb. Never snap
    // through a wall, move across a dead end, or reverse the bike.
    const hit=nearest(roads,point,32/scale,{scale,margin:1.15})??nearest(roads,next,32/scale);
    const h=hit?.heading??0, ux=Math.sin(h), uz=Math.cos(h);
    const along=dx*ux+dz*uz;
    const slip={x:point.x+along*ux/scale,z:point.z+along*uz/scale};
    const lane=hit&&nearest([hit.road],slip);
    if(lane && inRegion(lat,lng) && Math.abs(along)>Math.hypot(dx,dz)*0.68 &&
       lane.distance*scale<=hit.road.width/2+1.15 && !neighbours.wall(slip) &&
       !cleanup.blocks(point,slip)&&!neighbours.blocksMove(point,slip,scale)) {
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
  fare.step(dt,impact||rider.isCrashed);
  mesh.position.x=mesh.position.z=0;
  if(Math.hypot(point.x-origin.x,point.z-origin.z)*scale>90)rebuild();
}

let nextHud=0;
let lastCount=errands.count;
function frame(now) {
  const elapsed=Math.max(0,(now-(last??now))/1000); last=now;
  const dt=Math.min(0.05,elapsed);
  requestAnimationFrame(frame);
  if(!fare.active&&(mart.active||events.active||transit.ride||life.dialog.open||chase.active||links.riding||film.inside||choosing()||premiere.active||block.active))fare.hide();
  if(mart.active){mart.frame(elapsed);return;}
  if(events.active||transit.ride||life.dialog.open||chase.active)mart.hide();
  if(film.inside){film.deckFrame(Math.min(.1,elapsed));return;}
  if(events.active||transit.ride||chase.active||links.riding||choosing()||block.active||premiere.active)film.hide();
  if(block.active){block.frame(Math.min(.1,elapsed));return;}
  if(premiere.active||choosing()){
    if(choosing())sound.setWorldActive(false);
    if(!document.hidden)premiere.frame(Math.min(.15,elapsed),now);
    return;
  }
  if(links.riding){
    sound.setWorldActive(false);
    if(!document.hidden)links.frame(renderer,camera.aspect,Math.min(.25,elapsed));
    return;
  }
  if(events.active||transit.ride||life.dialog.open)cleanup.hide();
  if(events.active&&!events.panel.open&&!document.hidden){eventFrame(Math.min(elapsed,.15),now);return;}
  const playing=!paused&&!document.hidden&&!transit.ride&&!document.querySelector('dialog[open]');
  audio.update(dt,point,rider,fleet.active,neighbours,cart.spot,onAvenue()?stops:null,playing,!!errands.job||film.running,chase.siren);
  if(chase.stop.open)return;
  if(garage.panel.open){if(!document.hidden)garage.frame(renderer);return;}
  if(cleanup.panel.open){if(!document.hidden)cleanup.frame(Math.min(.25,elapsed));return;}
  if(links.panel.open||arcade.play.open||arcade.map.open||viewing()||place.open||document.hidden||events.panel.open||phone.dialog.open||board.dialog.open)return;
  if(el('fair').open){market.draw(dt,renderer);return;}
  if(el('station').open)return;
  if(life.dialog.open) {
    film.hide();
    life.draw(renderer,streetHeading,Math.min(0.25,elapsed),now,[mesh,shadow,drop,routeMarks,fleet.person.body,cart.group,crowd.root,...transit.entrances,
      ...fleet.models,...badges,...neighbours.actors.map(a=>a.group)]);
    return;
  }
  if(transit.ride) {
    const trip=transit.ride;
    const rideTime=Math.min(0.25,elapsed,trip.duration-trip.elapsed);
    point=transit.advance(rideTime);
    if(errands.job)errands.job.elapsed+=rideTime;
    if(Math.hypot(point.x-origin.x,point.z-origin.z)*metres(point)>185)rebuild();
    const m=metres(origin);
    streets.position.set((origin.x-point.x)*m,0,(origin.z-point.z)*m);
    updateSkyline(point,now,el('light').value);
    transit.refresh(point,true);
    if(trip.elapsed<trip.duration) {
      const hidden=[mesh,shadow,drop,routeMarks,cart.group,crowd.root,fleet.person.body,...fleet.models,...badges,
        ...neighbours.actors.map(a=>a.group)].filter(o=>o.visible);
      hidden.forEach(o=>o.visible=false);
      transit.frame(camera);
      reflections(scene,camera,streets,false);
      renderer.render(scene,camera);
      hidden.forEach(o=>o.visible=true);
      return;
    }
    transit.alight();brake();
    if(board.side.id===2)board.advance(trip.service.name);
    rider.reset(0,0,trip.dir*Math.PI/2);
    roadName=trip.to.name+'站';
    dispatchInfo=errands.job?'':trip.to.name+'站到了，步行可轉乘。';
    if(errands.job)errands.job.hold=0;
    if(!errands.job)placeCart(point,errands.count);
    nextHud=0;
  }
  if(online&&!choosing()) {
    stream.update(point);
    if(dirty)refresh();
  }
  info='';
  crowd.wet=el('surface').value==='wet';
  if(playing&&dt>0){
    film.advance(dt);
    cleanup.tick(dt);
    tick(dt);
    mart.tick(dt);chase.tick(dt);
    const handoff=crossing(districtNow(),point);
    if(handoff){
      if(chase.active)chase.finish('left');
      arriveCity(handoff);
    }
  }
  const scale=metres(origin);
  if(lastCount!==errands.count){lastCount=errands.count;sound.playCash();}
  cleanup.draw(point,!fare.active);
  fleet.update(point,scale,rider.heading);
  mesh.visible=!!fleet.active;
  fleet.person.body.visible=!fleet.active&&!choosing()&&!paused;
  shadow.visible=!choosing()&&!paused;
  shadow.scale.set(0.48,fleet.active?1.15:0.44,1);
  streets.position.set((origin.x-point.x)*scale,0,(origin.z-point.z)*scale);
  const j=errands.job;
  drop.visible=routeMarks.visible=!!j;
  if(j) {
    drop.position.set((j.goal.x-point.x)*scale,0,(j.goal.z-point.z)*scale);
    routeMarks.position.copy(drop.position);
    diamond.position.y=3.3+Math.sin(now*0.004)*0.18;diamond.rotation.y=now*0.0017;
  }
  cart.update(point,scale);
  transit.refresh(point,onAvenue());
  locals.forEach((a,i)=>{
    const mark=badges[i];
    mark.visible=!fare.active&&!choosing()&&a.group.visible;
    if(!mark.visible)return;
    mark.material.color.setHex((errands.story.stamps&(1<<i))?0x69ffd4:i===3?0xf794ba:0xffcc65);
    mark.position.copy(a.group.position);mark.position.y=2.46+Math.sin(now/360+i)*0.08;
    if(a===phone.target()){mark.material.color.setHex(0xff805f);mark.scale.setScalar(1.9);}
    else if(a===board.target()){mark.material.color.setHex(0x43edff);mark.scale.setScalar(1.7);}
    else mark.scale.setScalar(1);
    mark.rotation.y=now/520;
  });
  updateSkyline(point,now,el('light').value);
  courier(rider,j,dt,now/1000);
  if(view===2 && Math.abs(rider.speed)<0.5)orbit+=dt*0.56;
  else orbit=0;
  const x=Math.sin(rider.heading+orbit),z=Math.cos(rider.heading+orbit);
  shadow.position.set(0,0.03,0); shadow.rotation.z=rider.heading;
  // A low front quarter at rest swings behind the rider on acceleration.
  // In portrait orientation step back to keep both wheels in frame.
  const side=view===3, pace=side?T.MathUtils.smoothstep(Math.abs(rider.speed),.45,7.8):0;
  const theta=side?2.1-1.84*pace:0;
  const dx=x*Math.cos(theta)-z*Math.sin(theta),dz=z*Math.cos(theta)+x*Math.sin(theta);
  const portrait=side?1-T.MathUtils.smoothstep(camera.aspect,.48,.9):0;
  let rear=[fleet.active?4.72:5.3,3.1,2.65,Math.max(1.96,1.71/camera.aspect)+1.68*pace][view];
  while(rear>1.3 && neighbours.wall({x:point.x-dx*rear/scale,z:point.z-dz*rear/scale}))rear-=0.6;
  camera.position.set(-dx*rear,side?.89+1.35*pace:view===2?1.3:view===1?1.96:1.7+0.18*rear,-dz*rear);
  if(side)camera.lookAt(x*pace*3.8,.86+.25*pace-.19*portrait*(1-pace),z*pace*3.8);
  else if(view===2)camera.lookAt(0,0.83,0);
  else if(view===1)camera.lookAt(x*3.2,0.53,z*3.2);
  else camera.lookAt(x*7.5,2.2,z*7.5);
  mart.draw();mart.lost.draw();fare.draw(now,dt);fare.frameCamera(camera,x,z,view);
  film.draw(now);film.portrait(camera);
  if(film.guest?.portraitLight){
    const lamp=film.guest.portraitLight;
    lamp.position.copy(camera.position);lamp.position.y+=.48;
    lamp.visible=true;
  }
  crowd.runner=film.bubble;
  crowd.clearZone=film.clearZone||fare.shelterZone;
  crowd.guest=film.guest;
  if(film.talking){mesh.visible=shadow.visible=fleet.person.body.visible=false;}
  crowd.draw(camera,point,scale);
  if(now>=nextHud) {
    nextHud=now+80;
    radar(scale);jobHud();storyHint();phone.hud(now);
    el('road').textContent=roadName||'街區巷道';
    el('speed').textContent=fleet.active?rider.getSpeedKmH():'步行';
    el('units').hidden=!fleet.active;
    el('stats').classList.toggle('walking',!fleet.active);
    el('km').textContent=(travelled/1000).toFixed(1)+' km';
    const {lat,lng}=unproject(point);
    el('location').textContent=lat.toFixed(5)+'° N　'+lng.toFixed(5)+'° E';
    el('talk').hidden=!neighbours.near&&errands.story.report===null;
    el('talk').textContent=errands.story.report!==null?'處理糾紛 E':neighbours.near?.role!=null?'互動 E · '+cast[neighbours.near.role]:'交談 E';
    if(!fleet.active&&errands.story.report===null&&board.closeTo(point)){
      el('talk').hidden=false;el('talk').textContent='失物 · '+cast[board.side.stage]+' E';
    }
    if(!fleet.active&&errands.story.report===null&&mart.near){
      el('talk').hidden=false;el('talk').textContent='進入超商 E';
    }
    if(mart.lost.near()){
      el('talk').hidden=false;el('talk').textContent='核對發票 E';
    }
    if(fare.near()&&!mart.lost.active&&!film.following&&errands.story.report===null){
      el('talk').hidden=false;el('talk').textContent='深夜雙載 E';
    }
    if(el('tools').open){
      const active=neighbours.actors.filter(a=>a.active&&a.group.visible);
      el('headcount').textContent='附近 '+(crowd.visible.length+active.filter(a=>a.walk).length)+' 人 · '+active.filter(a=>!a.walk).length+' 輛車';
    }
    el('notice').textContent=message || info || (fleet.active&&crowd.hint) || neighbours.caption || (rider.driftCharge===1?'放煞車！':rider.isPowerSliding?'甩尾蓄力 '+Math.floor(rider.driftCharge*100)+'%':rider.apexRemaining?'出彎加速':online?'全台連線 · 自由騎乘':region?region.name+' · '+region.road+' 示範街區':data[0]===demo?'信義路 · 101 示範街區':'台北東區 · 離線試騎');
  }
  reflections(scene,camera,streets,el('surface').value==='wet');
  renderer.render(scene,camera);
  if(film.guest?.portraitLight)film.guest.portraitLight.visible=false;
  chase.mirror(renderer,now);
  board.frame(camera,renderer.domElement,!fleet.active||rider.getSpeedKmH()<3);
}
requestAnimationFrame(frame);

