import * as T from 'three';
import { metres, nearest } from './Geo.js';
import { Commuters } from './Commuters.js';
import { box, paint, part, rod } from '../models/StreetArt.js';
import { bakePlain } from '../models/SidewalkModels.js';

export const capacity=240;
const talks=[
  ['上班族','剛打完卡，終於可以吃飯了！','你送外賣喔？前面那條巷子比較快。'],
  ['花店店員','下班帶了一束桔梗，要送我媽。','巷口的阿春嬤知道好多老故事。'],
  ['跑者','等一下要去河濱跑步。','今天跑五公里，回家再吃鹽酥雞。'],
  ['攝影同好','下過雨拍倒影，記得把鏡頭放低。','我在等藍調時刻，拍一張街燈。'],
  ['採買的街坊','剛搶到最後一盒蛋塔！','買太多了，兩隻手都快不夠用。'],
  ['值班店長','趕著去交班，借過一下。','要不要來杯大冰拿？']
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const wrap=(n,d)=>((n%d)+d)%d;
const number=(a,b)=>Math.abs(Math.round(a*8192)+Math.round(b*5767))%2147483646+1;
function sequence(seed) {
  return ()=>((seed=seed*16807%2147483647)/2147483647);
}
function person(rand) {
  const style=Math.floor(rand()*6);
  return {style,lines:talks[style],type:style%3,role:null,visits:0,
    phase:rand()*6.28,cadence:4.5+rand()*1.15,width:.85+rand()*.32,height:.9+rand()*.17,
    trousers:Math.floor(rand()*6),tint:Math.floor(rand()*16),rain:rand()<.135,rank:rand(),
    active:true,half:.28,radius:.27,walk:true};
}
function axis(road,scale) {
  const len=dist(road.a,road.b)*scale,dx=(road.b.x-road.a.x)*scale/len,dz=(road.b.z-road.a.z)*scale/len;
  const at=(u,v)=>({x:road.a.x+(dx*u-dz*v)/scale,z:road.a.z+(dz*u+dx*v)/scale});
  return {len,at,dx,dz,yaw:Math.atan2(dx,dz)};
}

// A full wave clears before motors get green. One group returns in the next
// cycle, so nobody teleports back to the first kerb when the signal changes.
export function phaseAt(time) {
  const t=wrap(time,36);
  return {t,stop:t<20,amber:t>=33,seconds:Math.ceil((t<20?20:36)-t),reverse:Math.floor(time/36)%2!==0};
}
function lampPost(){
  const g=new T.Group(),pole=paint(0x45525b),shell=paint(0x182933);
  rod(g,[0,0,0],[0,5.41,0],.077,pole);
  rod(g,[0,5.37,0],[4.28,5.37,0],.065,pole);
  rod(g,[0,4.37,0],[1.95,5.37,0],.044,pole);
  box(g,1.89,.694,.38,shell,3.38,5.02,0,.074);
  box(g,.42,.76,.29,shell,0,2.37,0,.034);
  for(let j=0;j<5;j++)box(g,.196,.12,.196,paint(j%2?0xfab738:0x273034),0,.29+j*.12,0);
  const lights=[];
  for(let j=0;j<3;j++){
    const x=3.96-j*.58;
    box(g,.528,.063,.32,shell,x,5.29,-.312);
    lights.push(part(g,new T.CircleGeometry(.205,20),new T.MeshBasicMaterial(),x,5.02,.202));
  }
  for(let j=0;j<2;j++)lights.push(part(g,new T.CircleGeometry(.124,12),new T.MeshBasicMaterial(),0,2.535-j*.339,.155));
  // The poles extend inwards. Mount lenses on the approach side.
  for(const light of lights){light.position.z*=-1;light.rotation.y=Math.PI;}
  bakePlain(g);
  return {g,lights};
}
function lightState(post,phase) {
  const index=phase.stop?0:phase.amber?1:2;
  post.lights.forEach((l,j)=>{
    const on=j===index||j===(phase.stop&&phase.seconds>4?4:3);
    l.material.color.setHex(on?[0xff3826,0xffb928,0x43ff90,0xff412f,0x42ffc0][j]:0x35404a);
  });
}

// Fixed street coordinates survive the floating-origin rebuild. Sample each
// strip before placing walkers to exclude walls, junctions and narrow gaps.
export function pavement(roads,p,blocked,stops=[],trees=[]) {
  const scale=metres(p),people=[],crossings=[];
  const close=roads.filter(r=>nearest([r],p,242/scale));
  const obstacles=trees.filter(t=>dist(t,p)*scale<245);
  for(const road of close) {
    if(road.width<5)continue;
    const {len,at,dx,dz,yaw}=axis(road,scale);
    if(len<16)continue;
    const h=road.width/2;
    const seed=number(road.a.x+road.b.z,road.b.x-road.a.z);
    const rand=sequence(seed);
    const along=((p.x-road.a.x)*dx+(p.z-road.a.z)*dz)*scale;
    if(road.crossing&&Math.abs(along-road.crossing)<240) {
      const c=road.crossing,anchor=at(c,0);
      const cross={...anchor,road,yaw,dx,dz,h,offset:road.wave,ends:[at(c,h+.52),at(c,-h-.52)]};
      crossings.push(cross);
      for(let i=0;i<24;i++){
        const a=person(rand),side=i%2?1:-1,row=Math.floor(i/6);
        const stripe=side*(.34+Math.floor(i%6/2)*.67);
        const span=h+.85+row*.87;
        const A=at(c+stripe,span*side),B=at(c+stripe,-span*side);
        if(blocked(A)||blocked(B))continue;
        people.push({...a,A,B,cross,delay:row*1.4+rand()*.45,duration:12.2+rand()*1.76,side,rain:false,rank:(i+.1)/24});
      }
    }
    const inner=road.width>=18?10:5;
    // Restrict pavement searches to roads and street furniture whose
    // bounding boxes touch this block. A long avenue can contain 100+ roads.
    const margin=(h+4.8)/scale;
    const left=Math.min(road.a.x,road.b.x)-margin,right=Math.max(road.a.x,road.b.x)+margin;
    const top=Math.min(road.a.z,road.b.z)-margin,bottom=Math.max(road.a.z,road.b.z)+margin;
    const other=close.filter(r=>{
      const span=(r.width/2+.4)/scale;
      return r!==road&&Math.max(r.a.x,r.b.x)+span>=left&&Math.min(r.a.x,r.b.x)-span<=right&&
        Math.max(r.a.z,r.b.z)+span>=top&&Math.min(r.a.z,r.b.z)-span<=bottom;
    });
    const localTrees=obstacles.filter(q=>q.x>=left&&q.x<=right&&q.z>=top&&q.z<=bottom);
    for(const side of road.oneway?[road.oneway]:[-1,1]) {
      const clear=q=>!blocked(q)&&!nearest(other,q,26/scale,{scale,margin:.38})&&
        !localTrees.some(o=>dist(q,o)*scale<.46)&&!stops.some(o=>dist(q,o)*scale<1.65);
      const lanes=road.width>=10?[1.56,2.56,3.72]:[1.06];
      for(const lane of lanes) {
        const d=side*(h+lane);
        const begin=inner+Math.max(0,Math.floor((along-216-inner)/96))*96;
        const end=Math.min(len-inner,inner+Math.ceil((along+216-inner)/96)*96);
        let start=null;
        for(let u=begin;u<=end+1.5;u+=1.5){
          if(u<=end&&(u===inner||(u-inner)%96!==0)&&clear(at(u,d))){start??=u;continue;}
          if(start===null)continue;
          const last=u-1.5,run=last-start;
          if(run>=3) {
            const path=at(start,d);
            const speed=1.04+lane*.099;
            const rng=sequence(number(path.x*1000,path.z*1000));
            const gap=lane>3?6.6:road.width>=18?4.6:road.width>=10?6.2:8.4;
            for(let s=1+rng();s<run-.5;s+=gap*(.8+rng()*.4)){
              const a=person(rng),idle=lane>3||rng()<.09;
              const q=at(start+s,d);
              if(!clear(q))continue;
              people.push({...a,...q,path,dx,dz,run,yaw,idle,s,side,
                speed:idle?0:speed,dir:lane>2?-side:side,rest:0});
              if(!idle&&lane===1.56&&run>11&&rng()<.31){
                // A companion shares the walking path and pace, with a
                // separate stride phase and a small lateral separation.
                const beside=at(start+s,d-.72*side);
                if(clear(beside)){
                  const leader=people.at(-1);
                  people.push({...leader,...person(rng),...beside,path:at(start,d-.72*side),
                    rank:leader.rank,rain:false});
                }
              }
              if(idle&&s+1.31<run&&rng()<.62&&clear(at(start+s+1.05,d))) {
                people.at(-1).turn=.94;
                people.push({...person(rng),...at(start+s+1.05,d),side,yaw,idle,turn:-.94,rain:false});
              }
            }
          }
          start=null;
        }
      }
    }
  }
  // Pairs meeting near the exit leave the middle of the stairway open.
  for(const stop of stops) {
    if(dist(stop,p)*scale>226)continue;
    const rand=sequence(number(stop.x,stop.z));
    for(const side of [-1,1])for(let i=0;i<7;i++){
      const q={x:stop.x+side*(2.06+(i%4)*1.23+rand()*.37)/scale,z:stop.z+(Math.floor(i/4)*1.26-.61+rand()*.24)/scale};
      if(blocked(q))continue;
      people.push({...person(rand),...q,idle:true,station:true,side,yaw:0,turn:(rand()-.5)*1.63,rain:false});
    }
  }
  return {people,crossings};
}

export class FootTraffic {
  constructor(scene) {
    this.root=new T.Group();scene.add(this.root);
    this.graphics=new Commuters(this.root,capacity);
    this.forward=new T.Vector3();this.posts=[];this.time=0;this.density=1;this.wet=true;
    this.people=[];this.crossings=[];this.visible=[];this.onRoad=[];
  }
  rebuild(roads,p,wall,stations,trees) {
    const scale=metres(p);
    const exits=stations.map(s=>({x:s.x,z:s.z+6.42/scale}));
    Object.assign(this,pavement(roads,p,wall,exits,trees));
    this.focus=null;this.wall=wall;
  }
  update(dt,p,scale,locals,cart,speaker,heading) {
    this.time+=dt;
    let used=0;
    this.hint='';
    let best=42;
    for(const c of this.crossings){
      c.phase=this.closedCourse?phaseAt(28):phaseAt(this.time+c.offset);
      const x=(c.x-p.x)*scale,z=(c.z-p.z)*scale;
      const range=Math.hypot(x,z),gap=Math.abs(x*c.dx+z*c.dz);
      if(range>130)continue;
      if(gap<best&&x*Math.sin(heading)+z*Math.cos(heading)>0&&Math.abs(x*c.dz-z*c.dx)<c.h+.6) {
        this.hint=(c.phase.stop?'行人通行，請停讓':c.phase.amber?'黃燈，請減速':'車道綠燈')+' · '+c.phase.seconds+' 秒';
        best=gap;
      }
      for(const [j,q] of c.ends.entries()){
        if(!this.posts[used]) {
          const post=lampPost();this.root.add(post.g);this.posts.push(post);
        }
        const post=this.posts[used++];
        post.g.visible=true;
        post.g.position.set((q.x-p.x)*scale,0,(q.z-p.z)*scale);
        post.g.rotation.y=c.yaw+(j?Math.PI:0);
        lightState(post,c.phase);
      }
    }
    for(let i=used;i<this.posts.length;i++)this.posts[i].g.visible=false;
    const list=this.visible;list.length=0;this.onRoad.length=0;
    if(!this.focus||dist(p,this.focus)*scale>21){
      this.focus={...p};
      this.local=this.people.filter(a=>dist(a.cross||a,p)*scale<136+(a.run||0));
    }
    for(const a of this.local){
      if(a.rank>=this.density)continue;
      if(a.cross) {
        const {t,reverse}=a.cross.phase;
        const u=T.MathUtils.clamp((t-a.delay)/a.duration,0,1);
        const f=reverse?1-u:u;
        a.x=a.A.x+(a.B.x-a.A.x)*f;a.z=a.A.z+(a.B.z-a.A.z)*f;
        a.moving=u>0&&u<1;
        a.heading=a.cross.yaw+(reverse?-1:1)*a.side*Math.PI/2+(u===1?Math.PI:0);
      } else if(!a.idle) {
        if(a===speaker)a.rest+=dt;
        const u=wrap(a.s+(this.time-a.rest)*a.speed*a.dir,a.run*2);
        const d=Math.min(u,2*a.run-u),dir=a.dir*(u<a.run?1:-1);
        // Keep right so groups pass one another instead of walking through each other.
        const offset=dir*.235;
        a.x=a.path.x+(a.dx*d-a.dz*offset)/scale;
        a.z=a.path.z+(a.dz*d+a.dx*offset)/scale;
        a.moving=true;a.heading=a.yaw+(dir>0?0:Math.PI);
      } else {
        a.moving=false;a.heading=a.yaw-a.side*Math.PI/2+(a.turn||0)+.14*Math.sin(a.phase+this.time);
      }
      const x=(a.x-p.x)*scale,z=(a.z-p.z)*scale;
      a.range=x*x+z*z;
      if(a.range>112*112)continue;
      if(!a.cross) {
        // Only sidestep on the pavement. Keep pedestrian crossings and
        // their collision timing intact when bystanders turn to watch.
        if(this.runner&&dist(a,this.runner)*scale<4.4){
          a.heading=Math.atan2(this.runner.x-a.x,this.runner.z-a.z);a.moving=false;
        }
        if(cart&&dist(a,cart)*scale<1.58)continue;
        if(this.wall(a))continue;
        if(locals.some(b=>b.active&&dist(a,b)*scale<.77))continue;
        if(a.range<.48)continue;
        if(a===speaker){a.heading=Math.atan2(-x,-z);a.moving=false;}
      }
      list.push(a);
    }
    list.sort((a,b)=>a.range-b.range);
    const limit=Math.round(capacity*this.density);
    // Keep the crossing and close pairs intact even on a busy platform.
    this.near=null;
    let usedPeople=0;
    for(const a of list){
      if(usedPeople>=limit)break;
      if(!a.cross&&a.range<1600) {
        let overlap=false;
        const min=a.rain&&this.wet ? .83 : .57;
        for(let i=usedPeople-1;i>=0;i--){
          const b=list[i];
          if(a.range-b.range>2*Math.sqrt(a.range))break;
          if(dist(a,b)*scale<min){overlap=true;break;}
        }
        if(overlap)continue;
      }
      if(a.cross&&a.moving)this.onRoad.push(a);
      if(!a.cross&&!this.near&&a.range<3.1*3.1)this.near=a;
      list[usedPeople++]=a;
    }
    list.length=usedPeople;
  }
  draw(camera,p,scale) {
    const dir=camera.getWorldDirection(this.forward);
    const halfAngle=Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect)+.13;
    const threshold=Math.cos(halfAngle)*Math.hypot(dir.x,dir.z);
    this.graphics.begin();
    for(const a of this.visible) {
      if(!a.cross&&this.clearZone&&dist(a,this.clearZone)*scale<2.95)continue;
      if(this.guest&&a!==this.guest&&dist(a,this.guest)*scale<1.8)continue;
      const x=(a.x-p.x)*scale,z=(a.z-p.z)*scale;
      const dx=x-camera.position.x,dz=z-camera.position.z;
      if(dx*dir.x+dz*dir.z+1.1<threshold*Math.hypot(dx,dz))continue;
      let step=0;
      if(!a.cross&&this.runner){
        const d=dist(a,this.runner)*scale;
        if(d<3.6)step=Math.sign(a.z-this.runner.z)*Math.min(.84,(3.6-d)*.37);
      }
      this.graphics.draw(a,x,z+step,this.time,this.wet);
    }
    this.graphics.end();
  }
  limitSpeed(actor,scale) {
    let speed=actor.cruise;
    for(const c of this.crossings) {
      if(!c.phase?.stop||actor.road!==c.road)continue;
      const gap=((c.x-actor.x)*c.dx+(c.z-actor.z)*c.dz)*scale*actor.dir;
      if(gap>2.55)speed=Math.min(speed,Math.max(0,(gap-3.37-actor.half)*1.55));
    }
    return speed;
  }
}
