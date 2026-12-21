import * as T from 'three';
import {marketActor,resident} from './Residents.js';
import {localPerson} from './Portraits.js';
import {Commuters} from './Commuters.js';
import {box,paint,rod} from '../models/StreetArt.js';
import {clamp,stops,distance} from './MarketBlock.js';
import {bazaar} from './Bazaar.js';
import {randomSequence} from './NightCity.js';

const angle=(p,t)=>Math.atan2(t.x-p.x,t.z-p.z);
const ringPos=p=>({x:p.x-4.97,z:p.z-2.3});
function action(g,t,walk,mode,reach){
  const {arms,head,eyes}=g.userData;
  const stride=Math.sin(t*(walk>4?12:8))*Math.min(1,walk/3);
  head.rotation.y=.13*Math.sin(t*2);
  eyes.scale.y=t%3.8>3.68?.15:1;
  if(!arms){
    const u=g.userData;
    u.leftLeg.rotation.x=-stride*.44;u.rightLeg.rotation.x=stride*.44;
    u.leftArm.rotation.x=mode==='talk'?-.9-.35*Math.sin(t*4):stride*.33;
    return;
  }
  for(const {leg,arm,elbow,mitt,side} of arms){
    const boxing=!!mode&&mode!=='talk';
    const strike=side===1?reach:0;
    mitt.visible=boxing;
    leg.rotation.x=boxing?.21*side:side*stride*.56;
    arm.rotation.x=boxing?-.5-.98*strike:mode==='talk'&&side===1?-.55:-side*stride*.58;
    elbow.rotation.x=boxing?(mode==='block'?-2.35:mode==='wind'?-2.03:-1.61)*(1-strike):
      walk>4?-1.21:mode==='talk'&&side===1?-1.15-.35*Math.sin(t*6):-.21;
    arm.rotation.z=boxing?-side*(.22-.15*strike):side*.06;
  }
  g.rotation.x=mode==='hurt'?-.21:mode==='wind'?-.11:walk>4?.118:reach*.16;
}
export function blockView(renderer,factory,map){
  const {camera,world,render}=bazaar(renderer,map),rand=randomSequence(6532);
  const actors={player:marketActor(0xde4928,0x1d3749,0x2ea4fa),runner:marketActor(0xffb911,0x191820,0x35252a),
    coach:marketActor(0x353e5b,0xa92239,0xe22630),sunny:localPerson(factory,3),pal:resident(2),
    till:marketActor(0x13a591,0x1d523f,0x344055,3),guard:marketActor(0x3a548c,0x142536,0x344055)};
  const shadows=[];
  for(const g of Object.values(actors)){
    const shadow=new T.Mesh(new T.CircleGeometry(.41,24).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({color:0x140d25,transparent:true,opacity:.52,depthWrite:false}));
    world.add(g,shadow);shadows.push([shadow,g]);
  }
  // The bag changes hands in the world, not just in the objective text.
  const bag=new T.Group();world.add(bag);
  box(bag,.41,.32,.211,paint(0xb51b32),0,1.124,-.195,.04);
  box(bag,.36,.156,.045,paint(0xf04432),0,1.103,-.307,.022);
  box(bag,.082,.06,.013,paint(0xeca756),0,1.159,-.337);
  for(const s of [-1,1])rod(bag,[s*.14,1.24,-.23],[s*.13,1.432,.043],.024,paint(0x44252c));
  const drink=new T.Group();
  box(drink,.113,.215,.113,paint(0x58cb97),0,0,0,.032);
  box(drink,.127,.039,.127,paint(0xf7f6de),0,.09,0,.01);
  rod(drink,[0,.09,0],[.04,.23,0],.009,paint(0xee6038));
  actors.player.userData.arms[1].elbow.add(drink);drink.position.set(.016,-.29,.101);
  const extras=new Commuters(world,56);
  const people=Array.from({length:50},(_,i)=>({
    style:i%6,tint:Math.floor(rand()*16),trousers:i%6,rain:i%11===0,
    phase:i,heading:0,width:.94+rand()*.17,height:.88+rand()*.17,
    cadence:5+rand(),x:(i%2?1:-1)*(2.96+rand()*2.12),moving:i<27,
    offset:rand()*33,dir:i%3?1:-1
  }));
  const v=new T.Vector3(),look=new T.Vector3(),eye=new T.Vector3();
  let last='',yaw=Math.PI,passer=null,animation=0;
  function react(kind){
    if(!passer)return;
    const a=passer.actor;
    a.mood=kind;a.until=animation+3;
    if(kind==='flee'){a.moving=true;a.dir=-1;a.start=animation;a.from=passer.z;}
  }
  function project(point,h=2.04){
    v.set(point.x,h,point.z).project(camera);
    return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2,behind:v.z>1};
  }
  function frame(m,t,dt,talk){
    const {p,runner,pal,guard}=m,boxing=m.phase==='box',f=m.fight;
    if(t<animation){for(const a of people){a.mood='';a.moving=a.phase<27;}}
    if(!talk)animation=t;
    for(const g of Object.values(actors))g.visible=true;
    const duel=talk==='coach'&&boxing;
    function pose(k,pos,h,speed=0,mode='',reach=0){
      const g=actors[k];
      g.position.set(pos.x,(k==='coach'||boxing&&k==='player'?.073:.041)+.016*Math.sin(t*3+pos.x),pos.z);
      g.rotation.set(0,h,0,'YXZ');
      action(g,k===talk?performance.now()*.001:t,speed,k===talk&&!duel?'talk':mode,reach);
    }
    const guest=talk&&talk!=='tea'&&actors[talk];
    pose('sunny',stops.sunny,distance(p,stops.sunny)<3?angle(stops.sunny,p):.21);
    pose('pal',pal,distance(p,pal)>2&&m.guide?pal.heading||0:angle(pal,p),distance(p,pal)>1.9&&m.guide?4:0);
    pose('till',{x:4.02,z:-5.8},0);
    pose('guard',guard,m.phase==='escape'?guard.heading||0:-.47,m.phase==='escape'?5:0);
    actors.guard.visible=m.phase==='escape';
    actors.runner.visible=['run','deal'].includes(m.phase)||m.phase==='walk'&&!m.data.result;
    pose('runner',runner,m.phase==='deal'?angle(runner,p):runner.heading??Math.PI,m.phase==='run'?5:0);
    drink.visible=m.carry||m.phase==='escape';
    if(boxing){
      const a=ringPos(f.player),b=ringPos(f.rival);
      const punch=u=>Math.sin(u/.30*Math.PI);
      pose('player',a,angle(a,b),0,f.block?'block':f.flash?'hurt':'ready',punch(f.attack));
      pose('coach',b,angle(b,a),0,f.wind?'wind':f.stun?'hurt':'ready',punch(f.swing));
    }else{
      pose('coach',stops.coach,.56);
      const target=guest?angle(p,guest.position):p.heading;
      yaw+=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw))*Math.min(1,dt*19);
      pose('player',p,yaw,talk?0:m.speed||0);
    }
    const owner=m.phase==='return'?actors.player:m.data.result==='returned'&&!actors.runner.visible?actors.sunny:actors.runner;
    bag.visible=owner.visible;bag.position.copy(owner.position);bag.rotation.copy(owner.rotation);
    for(const [shadow,g] of shadows){
      shadow.position.set(g.position.x,g.position.y+.012,g.position.z);shadow.visible=g.visible;
    }
    camera.aspect=innerWidth/innerHeight;
    const portrait=camera.aspect<.86;
    camera.fov=portrait?64:52;
    if(boxing){
      const a=actors.player.position,b=actors.coach.position;
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
      const back=Math.max(3.5,(distance(a,b)+1.65)/(camera.aspect*1.05));
      eye.set(x,1.94,z+back);look.set(x,.92,z);
    }else if(guest){
      const a=guest.position;
      eye.set(a.x+.57,1.64,a.z+(portrait?2.05:1.91));
      look.set(a.x,portrait?1.12:1.14,a.z);
      guest.rotation.y=.28;
    }else{
      const fast=m.phase==='run'||m.phase==='escape';
      eye.set(p.x*.85,fast?5.03:3.16,p.z+(portrait?5.8:5.4));
      look.set(p.x,fast?.72:1.01,p.z-(fast?2.15:2.35));
    }
    const mode=boxing?'box':guest?'talk':m.phase;
    camera.position.lerp(eye,last===mode?Math.min(1,dt*12):1);last=mode;
    camera.lookAt(look);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    actors.player.visible=!guest||boxing;
    if(guest&&!boxing){
      for(const [key,g] of Object.entries(actors))if(g!==guest)g.visible=false;
      bag.visible=owner.visible;
    }else if(!boxing&&p.z< -6.65){actors.till.visible=actors.coach.visible=false;}
    for(const [shadow,g] of shadows)shadow.visible=g.visible;
    extras.begin();
    const previous=passer;
    passer=null;
    const occupied=[];
    for(const [i,a] of people.entries()){
      const x=a.x+.17*Math.sin(t+i);
      const normal=a.moving?((a.offset+t*a.dir*1.18+340000)%34)-26:a.offset-26;
      const z=a.mood==='flee'?((a.from-Math.min(3,t-a.start)*3.7-Math.max(0,t-a.start-3)*1.18+340026)%34)-26:normal;
      if(z>camera.position.z-.85||z<camera.position.z-32||z> -7.6&&z<1.4||guest&&z>guest.position.z-1)continue;
      const d=Math.hypot(p.x-x,p.z-z);
      if(d<.58||Math.hypot(pal.x-x,pal.z-z)<.89||occupied.some(o=>Math.hypot(o.x-x,o.z-z)<.63))continue;
      occupied.push({x,z});
      if(!m.busy&&d<1.97&&(!passer||d<passer.d)&&!(a.mood==='flee'&&t<a.until))passer={x,z,d,actor:a};
      a.heading=a.moving?(a.dir===1?0:Math.PI):Math.sign(x)*1.48;
      const lookAtPlayer=(previous?.actor===a&&talk==='local')||(a.mood==='hi'&&t<a.until);
      if(lookAtPlayer)a.heading=angle({x,z},p);
      extras.draw(lookAtPlayer?{...a,moving:false}:a,x,z,t,true);
    }
    extras.end();
    render(innerWidth<680,!guest&&!boxing&&p.z< -6.65);
  }
  return {frame,project,react,get passer(){return passer;}};
}
