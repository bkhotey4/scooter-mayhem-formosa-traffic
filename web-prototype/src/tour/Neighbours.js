import * as T from 'three';
import { metres, nearest } from './Geo.js';
import { flattenRigid } from '../models/Flatten.js';
import { localPerson } from './Portraits.js';
import { FootTraffic } from './FootTraffic.js';
import { bakePlain } from '../models/SidewalkModels.js';
import { cast } from './StreetStories.js';

const lines=[
  ['阿姨','前面巷口賣的粉圓，下午才有喔。','我去買菜，你慢慢騎，別急。'],
  ['阿公','這台菜籃車跟我走十幾年了，比機車還耐用。','轉彎先看旁邊，巷子裡常有車。'],
  ['遛狗大哥','豆花，坐下！不好意思，牠喜歡看機車。','牠叫豆花。你一停車牠就想跟你走。']
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const initialSpacing={0:31,1:66,2:11,3:92,4:47,5:28,6:63,7:39,8:36,9:56,10:86,11:98,20:9.7,21:24,22:107,23:73,24:54,25:114};
// Traffic uses rigid versions of the model kits. Share their geometry instead
// of constructing a new set of windows, wheels and lights for every vehicle.
function trafficModel(factory,kind){
  const source=[()=>factory.createTaxi(),()=>factory.createBlueTruck({cargo:false}),
    ()=>factory.createGrandmaScooter(),()=>factory.createAlphardVan(),()=>factory.createChunghwaPostScooter()][kind]();
  source.updateMatrixWorld(true);
  const body=new T.Group();
  source.traverseVisible(o=>{
    if(!o.isMesh)return;
    const copy=new T.Mesh(o.geometry,o.material);
    copy.applyMatrix4(o.matrixWorld);copy.castShadow=o.castShadow;copy.receiveShadow=o.receiveShadow;
    body.add(copy);
  });
  bakePlain(body);flattenRigid(body,[],{wholeBody:true});
  return body;
}
function pose(actor,scale) {
  const {road:r,t,dir}=actor;
  const dx=(r.b.x-r.a.x)*dir, dz=(r.b.z-r.a.z)*dir;
  const length=Math.hypot(dx,dz);
  const lane=r.oneway?(actor.scooter ? .21 : -.09):r.width>=18?(actor.scooter ? .367 : actor.i%2 ? .25 : .087):.24;
  const offset=actor.walk?r.width/2+.55:r.width*lane;
  const side=actor.walk?actor.side:dir;
  return {x:r.a.x+(r.b.x-r.a.x)*t-(r.b.z-r.a.z)/length*side*offset/scale,
    z:r.a.z+(r.b.z-r.a.z)*t+(r.b.x-r.a.x)/length*side*offset/scale,
    heading:Math.atan2(dx,dz)};
}
function inside(p,points) {
  let result=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[i],b=points[j];
    if((a.z>p.z)!==(b.z>p.z) && p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)result=!result;
  }
  return result;
}

// Prefer a straight continuation; never enter the wrong end of a one-way.
export function nextRoad(actor,roads,scale) {
  const {road,dir}=actor, end=dir>0?road.b:road.a;
  let best=null, score=-0.5;
  for(const r of roads) {
    if(r===road||r.width<5)continue;
    for(const d of [1,-1]) {
      if(r.oneway && d!==r.oneway)continue;
      if(dist(end,d>0?r.a:r.b)*scale>1.4)continue;
      const angle=Math.atan2((r.b.x-r.a.x)*d,(r.b.z-r.a.z)*d);
      const dot=Math.cos(angle-actor.heading);
      if(dot>score) {best={road:r,dir:d,t:d>0?0:1};score=dot;}
    }
  }
  return best;
}

export function safeSpeed(actor,obstacles,scale) {
  const fx=Math.sin(actor.heading),fz=Math.cos(actor.heading);
  let speed=actor.cruise;
  for(const other of obstacles) {
    if(actor===other || !other.active)continue;
    const dx=(other.x-actor.x)*scale,dz=(other.z-actor.z)*scale;
    const gap=dx*fx+dz*fz;
    if(gap<=0||gap>22||Math.abs(dx*fz-dz*fx)>actor.radius+other.radius)continue;
    speed=Math.min(speed,Math.max(0,(gap-actor.half-other.half-1.2)*0.8));
  }
  return speed;
}

// Project the pedestrian onto this frame's whole path, so a fast bike
// cannot skip from one side to the other. Always permit backing away.
export function sweptContact(from,to,a,scale) {
  const x=to.x-from.x,z=to.z-from.z,len=x*x+z*z;
  if(!len)return false;
  const t=Math.min(1,((a.x-from.x)*x+(a.z-from.z)*z)/len);
  return t>0&&Math.hypot(from.x+t*x-a.x,from.z+t*z-a.z)*scale<.86;
}
export class Neighbours {
  constructor(factory,scene) {
    this.actors=[];this.near=null;this.chat=0;this.speaker=null;
    const shade=new T.CircleGeometry(1,16);
    shade.rotateX(-Math.PI/2);
    const ink=new T.MeshBasicMaterial({color:0x161a26,opacity:0.36,transparent:true,depthWrite:false});
    this.crowd=new FootTraffic(scene);
    const templates=[];
    for(let i=0;i<38;i++) {
      const walk=i>=12&&i<20,type=i%3;
      const kind=[0,1,2,3,0,4,3,2,4,1,3,2][i%12];
      const scooter=!walk&&(kind===2||kind===4);
      const role=i>=12&&i<=15?i-12:null;
      const body=walk?localPerson(factory,role??type):(templates[kind]??=trafficModel(factory,kind)).clone();
      if(walk)flattenRigid(body,[],{wholeBody:true});
      const group=new T.Group(),shadow=new T.Mesh(shade,ink);
      const half=walk?0.4:scooter?1:2.45, radius=walk?0.3:scooter?0.4:1;
      shadow.scale.set(radius+0.16,1,half);shadow.position.y=0.033;
      group.add(body,shadow);group.visible=false;scene.add(group);
      this.actors.push({i,kind,role,walk,scooter,body,group,type,radius,half,active:false,speed:0,visits:0,
        cruise:walk?1.05+i%4*0.12:6.5+i%5*0.8});
    }
  }
  reset() {
    for(const a of this.actors){a.active=a.group.visible=false;a.station=null;}
    this.near=this.speaker=null;this.chat=0;this.crowd.time=0;
  }
  setRoads(roads,blocks) {
    this.roads=roads;
    this.spawnPoint=null;
    this.walls=blocks.map(({points})=>{
      const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
      return {points,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};
    });
    // Index buildings in small map cells for the repeated pavement checks.
    this.cells=new Map();this.wide=[];
    for(const b of this.walls) {
      if((b.x1-b.x0)*64>32||(b.z1-b.z0)*64>32){this.wide.push(b);continue;}
      for(let x=Math.floor(b.x0*64);x<=Math.floor(b.x1*64);x++)
        for(let z=Math.floor(b.z0*64);z<=Math.floor(b.z1*64);z++) {
          const key=x*1048576+z;
          if(!this.cells.has(key))this.cells.set(key,[]);
          this.cells.get(key).push(b);
        }
    }
  }
  wall(p) {
    const blocks=this.cells.get(Math.floor(p.x*64)*1048576+Math.floor(p.z*64));
    const hit=b=>p.x>b.x0&&p.x<b.x1&&p.z>b.z0&&p.z<b.z1&&inside(p,b.points);
    return !!blocks?.some(hit)||this.wide.some(hit);
  }
  meetLocals(p,heading) {
    const scale=metres(p),dx=Math.sin(heading),dz=Math.cos(heading),placed=[];
    for(const a of this.actors.filter(a=>a.role!==null)) {
      const target=[2.8,22,29,9][a.role];
      for(const offset of [0,1,-1,3,-3,6,-6,12,-12,20,-20,30,-30]) {
        const d=target+offset;
        const lane=nearest(this.roads,{x:p.x+dx*d/scale,z:p.z+dz*d/scale});
        if(!lane||lane.distance*scale>lane.road.width/2+4)continue;
        const h=lane.heading+(Math.cos(lane.heading-heading)<0?Math.PI:0);
        const side=lane.road.width/2+0.65;
        const q={x:lane.x-Math.cos(h)*side/scale,z:lane.z+Math.sin(h)*side/scale,heading:h+2.55};
        if(this.wall(q)||placed.some(s=>dist(s,q)*scale<4.5))continue;
        placed.push(q);a.station=q;Object.assign(a,q);
        a.active=true;a.speed=0;a.group.rotation.y=q.heading;break;
      }
    }
  }
  spawn(a,p,scale,initial) {
    // Seed the street in front of the rider before filling the surrounding blocks.
    // Use the same occupancy and wall checks as later random spawns.
    const ahead=initial && initialSpacing[a.i];
    let preferred;
    if(ahead) {
      const start=nearest(this.roads,p);
      if(start) {
        const yaw=start.heading+(start.road.oneway===-1?Math.PI:0);
        const q={x:start.x+Math.sin(yaw)*ahead/scale,z:start.z+Math.cos(yaw)*ahead/scale};
        const hit=nearest(this.roads,q,4/scale);
        if(hit&&hit.road.width>=8 && Math.abs(Math.cos(hit.heading-yaw))>0.9) {
          const dir=Math.cos(hit.heading-yaw)>0?1:-1;
          preferred={road:hit.road,t:dist(hit.road.a,hit)/dist(hit.road.a,hit.road.b),
            dir:hit.road.oneway||dir*(a.i%2?-1:1)};
        }
      }
    }
    for(let i=0;i<55 && this.roads.length;i++) {
      const slot=i===0?preferred:null;
      const r=slot?.road??this.spawnRoads[Math.floor(Math.random()*this.spawnRoads.length)];
      if(!r)break;
      if(r.width<(a.walk?6:5)||dist(r.a,r.b)*scale<(a.walk?15:8))continue;
      a.road=r; a.t=slot?.t??(0.1+Math.random()*0.8);
      a.dir=slot?.dir||(!a.walk&&r.oneway)||(Math.random()<0.5?-1:1);a.side=a.dir;
      const spot=pose(a,scale), range=dist(spot,p)*scale;
      if(range<(initial?9:60)||range>(a.walk?88:130)||this.wall(spot))continue;
      if(r.crossing&&Math.abs(r.crossing-dist(r.a,r.b)*a.t*scale)<3.6+a.half)continue;
      if(this.truck&&dist(spot,this.truck)*scale<5+a.half)continue;
      if(this.actors.some(b=>b.active&&dist(spot,b)*scale<(a.walk?3:a.half+b.half+1.8)))continue;
      Object.assign(a,spot);a.group.rotation.y=spot.heading;
      a.speed=0;a.active=true;return;
    }
  }
  talk() {
    if(!this.near)return;
    this.chat=4;this.speaker=this.near;
    this.near.visits++;
  }
  update(dt,p,kmh,initial=false,heading=0) {
    const scale=metres(p);
    this.near=null;this.chat=Math.max(0,this.chat-dt);
    if(initial||!this.spawnPoint||dist(this.spawnPoint,p)*scale>38){
      this.spawnRoads=this.roads.filter(r=>nearest([r],p,139/scale));
      this.spawnPoint={...p};
    }
    this.crowd.update(dt,p,scale,this.actors.filter(a=>a.station),this.cart?.spot,this.chat?this.speaker:null,heading);
    const obstacles=[...this.actors,...this.crowd.onRoad,{...p,active:true,half:1,radius:0.48}];
    if(this.truck)obstacles.push(this.truck);
    for(const a of this.actors) {
      if(a.i>=20&&a.i-20>=Math.floor(18*this.crowd.density)){a.group.visible=a.active=false;continue;}
      if(a.active&&!a.station&&dist(p,a)*scale>155)a.active=false;
      a.cooldown=(a.cooldown||0)-dt;
      if(!a.active&&(initial||a.cooldown<=0)) {
        this.spawn(a,p,scale,initial);a.cooldown=1.3;
      }
      a.group.visible=a.active;
      if(!a.active)continue;
      const range=dist(a,p)*scale;
      const talking=a===this.speaker&&this.chat>0;
      if(a.walk&&range<5&&kmh<5 && (!this.near||(a.role!==null&&this.near.role===null)||
        ((a.role===null)===(this.near.role===null)&&dist(p,a)<dist(p,this.near))))this.near=a;
      if(a.station) {
        a.group.visible=range<85;
        a.group.position.set((a.x-p.x)*scale,0.025,(a.z-p.z)*scale);
        const yaw=range<6?Math.atan2(p.x-a.x,p.z-a.z):a.heading;
        a.group.rotation.y+=Math.atan2(Math.sin(yaw-a.group.rotation.y),Math.cos(yaw-a.group.rotation.y))*Math.min(1,dt*9);
        continue;
      }
      const target=a.walk?(range<2||talking?0:a.cruise):Math.min(safeSpeed(a,obstacles,scale),this.crowd.limitSpeed(a,scale));
      a.speed=Math.min(target,a.speed+dt*2.6);
      const travel=a.speed*dt;
      const prev=a.t;
      a.t+=a.dir*travel/(dist(a.road.a,a.road.b)*scale);
      if(a.t<0||a.t>1) {
        const branch=!a.walk&&nextRoad(a,this.roads,scale);
        if(branch)Object.assign(a,branch);
        else if(a.walk||!a.road.oneway){a.dir*=-1;a.t=prev;}
        else {a.active=a.group.visible=false;continue;}
      }
      const at=pose(a,scale);
      // Step to the outside of a wide pavement when a runner approaches.
      // Apply to the collision centre too, and never move a vehicle or a
      // stationary contact. The player's road lane remains unchanged.
      if(a.walk&&a.road.width>=18){
        const giveWay=this.crowd.onFoot&&range<5&&kmh>5;
        a.yieldTime=giveWay?.85:Math.max(0,(a.yieldTime||0)-dt);
        const change=(a.yieldTime>0?2.12:0)-(a.offset||0);
        a.offset=(a.offset||0)+Math.sign(change)*Math.min(dt*4.6,Math.abs(change));
        const side=a.dir*a.side;
        const q={x:at.x-Math.cos(at.heading)*side*a.offset/scale,z:at.z+Math.sin(at.heading)*side*a.offset/scale};
        if(!this.wall(q))Object.assign(at,q);
      }
      if(a.walk && this.wall(at)) {a.dir*=-1;a.t=prev;}
      else Object.assign(a,at);
      const dx=(a.x-p.x)*scale,dz=(a.z-p.z)*scale;
      a.group.position.set(dx,0.025,dz);
      a.group.visible=range<(a.walk?75:125);
      const yaw=talking?Math.atan2(-dx,-dz):a.heading;
      a.group.rotation.y+=Math.atan2(Math.sin(yaw-a.group.rotation.y),Math.cos(yaw-a.group.rotation.y))*Math.min(1,dt*10);
      if(a.walk) {
        const u=a.body.userData;
        u.walkPhase+=travel*4.3;
        const swing=a.speed?Math.sin(u.walkPhase):0;
        u.leftLeg.rotation.x=0.4*swing;u.rightLeg.rotation.x=-0.4*swing;
        if(!u.heldArms.includes(u.leftArm))u.leftArm.rotation.x=-0.32*swing;
        if(!u.heldArms.includes(u.rightArm))u.rightArm.rotation.x=0.32*swing;
        if(!u.heldArms.includes(u.waveArm))u.waveArm.rotation.z=talking?1.5+Math.sin(this.chat*8)*0.2:0;
      }
    }
    if(kmh<5&&this.near?.role==null&&this.crowd.near&&(!this.near||dist(this.crowd.near,p)<dist(this.near,p)))this.near=this.crowd.near;
    if(this.chat&&this.speaker?.lines&&this.crowd.visible.includes(this.speaker)&&dist(p,this.speaker)*scale<3.3)this.near=this.speaker;
    if(!this.near||this.near!==this.speaker)this.chat=0;
  }
  blocksMove(from,to,scale,riding=true) {
    if(riding&&this.crowd?.onRoad.some(a=>sweptContact(from,to,a,scale)))return true;
    return this.actors.some(a=>{
      if(!a.active || dist(a,from)<=dist(a,to))return false;
      const dx=(a.x-to.x)*scale,dz=(a.z-to.z)*scale;
      const sn=Math.sin(a.heading),cs=Math.cos(a.heading);
      return Math.abs(dx*cs-dz*sn)<a.radius+0.36 && Math.abs(dx*sn+dz*cs)<a.half+0.6;
    });
  }
  get intro() {
    return this.near?.lines??lines[this.near?.type];
  }
  get caption() {
    if(!this.near)return '';
    if(this.near.role!=null)return '按 E 和'+cast[this.near.role]+'互動';
    const [who,a,b]=this.near.lines??lines[this.near.type];
    return this.chat?who+'：「'+(this.near.visits%2?a:b)+'」':'按 E 和'+who+'聊聊';
  }
}

