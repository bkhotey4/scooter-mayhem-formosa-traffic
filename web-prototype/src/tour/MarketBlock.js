// Metres, x to screen right, north is -z. This scene has its own clock.
// Only committed outcomes go into the shared wallet.
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const stops={
  sunny:{x:-1.35,z:3.55,name:'小晴'},
  pal:{x:3.15,z:2.65,name:'阿哲和豆花'},
  coach:{x:-4.25,z:-3.95,name:'拳館阿龍'},
  till:{x:4.3,z:-4.05,name:'店員阿美'},
  tea:{x:7.1,z:-5.55,name:'冷藏櫃'},
  exit:{x:0,z:8.4,name:'夜市入口'}
};
export const carts=[{x:-.85,z:-10.4},{x:1.1,z:-17.8}];
export const inShop=p=>p.x>3.05&&p.z<-.45&&p.z>-6.66;
export function allowed(x,z) {
  if(x< -5.3||x>8.37||z>9||z< -26.2)return false;
  if(x>5.3&&(z>1.3||z< -6.05))return false;
  if(x< -2.63&&z< -4.15&&z> -6.85)return false;
  if(x>3&&x<5.67&&z< -4.35&&z> -6.85)return false;
  if(x>=5.67&&z< -5.79)return false;
  return !carts.some(c=>Math.abs(c.x-x)<1.35&&Math.abs(c.z-z)<1.01);
}
function move(p,x,z){
  if(allowed(p.x+x,p.z))p.x+=x;
  if(allowed(p.x,p.z+z))p.z+=z;
}
export const route=[[-.5,-1.4],[1.9,-5.7],[2.45,-10.9],[-2.32,-14],[-2.32,-19],[1,-22],[.6,-26.2]];
const point=([x,z])=>({x,z});
const good=n=>Number.isSafeInteger(n)&&n>=0?n:0;
export function restoreBlock(raw){
  return {
    result:['returned','sold'].includes(raw?.result)?raw.result:'',
    
    wins:good(raw?.wins),losses:good(raw?.losses),
    debt:raw?.debt===true,
    best:Number.isFinite(raw?.best)&&raw.best>0&&raw.best<=30?raw.best:0
  };
}
export function standing(s){
  return (s.result==='returned'?2:s.result==='sold'?-2:0)+(s.wins?1:0)-(s.debt?1:0);
}
export function blockHint(s){
  return s.result==='sold'?'你收了封口費的事，我都知道了。到廟口把這件事說清楚再談吧。':
    s.result==='returned'?'上次在廟口，多虧你把相機包找回來！底片裡有阿春嬤第一天擺攤的照片。':'';
}
// Pursuers walk around the same obstacles as the player. Re-plan only on
// half-metre cell changes, using a short bounded flood fill on this block.
export function directions(p,t){
  const key=(x,z)=>(z+52)*29+x+11;
  const x=Math.round(p.x*2),z=Math.round(p.z*2),start=key(x,z);
  const seen=new Set([start]),queue=[{x,z,path:[]}];
  let best=queue[0],gap=Infinity;
  for(let i=0;i<queue.length;i++){
    const here=queue[i],d=Math.hypot(here.x/2-t.x,here.z/2-t.z);
    if(d<gap){gap=d;best=here;}
    if(gap<.38)break;
    for(const [dx,dz] of [[0,-1],[0,1],[1,0],[-1,0]]){
      const x=here.x+dx,z=here.z+dz,id=key(x,z);
      if(seen.has(id)||!allowed(x/2,z/2))continue;
      seen.add(id);queue.push({x,z,path:[...here.path,{x:x/2,z:z/2}]});
    }
  }
  return best.path;
}
function follow(a,b,speed,dt){
  if(!a.dest||distance(a.dest,b)>.72||!a.path.length){
    a.path=directions(a,b);a.dest={x:b.x,z:b.z};
  }
  if(a.path.length&&distance(a,a.path[0])<.19)a.path.shift();
  const next=a.path[0]||b,d=distance(a,next);
  a.heading=Math.atan2(next.x-a.x,next.z-a.z);
  const k=Math.min(1,dt*speed/Math.max(.001,d));
  move(a,(next.x-a.x)*k,(next.z-a.z)*k);
}

// Opponent winds up, commits, then leaves a window for a counter.
// The player can step outside reach, block, or parry at the last moment.
export class Spar {
  constructor(wins=0){
    this.pro=wins>0;this.hp=5;this.foe=this.pro?6:4;this.max=this.foe;
    this.clock=35;this.wind=0;this.rest=.8;this.stun=0;
    this.block=0;this.cool=0;this.flash=0;this.attack=0;this.swing=0;
    this.player={x:-.58,z:0};this.rival={x:.58,z:0};this.result='';
  }
  step(dt,k){
    if(this.result)return;
    this.clock=Math.max(0,this.clock-dt);
    for(const key of ['cool','flash','rest','stun','attack','swing'])this[key]=Math.max(0,this[key]-dt);
    this.block=k.block&&!this.attack?this.block+dt:0;
    const a=this.player,b=this.rival;
    const pace=dt*(this.block?1.3:2.8);
    a.x=clamp(a.x+(k.x||0)*pace,-2.1,2.1);
    a.z=clamp(a.z+(k.z||0)*pace,-1.55,1.55);
    const d=distance(a,b);
    if(d<.75){
      const angle=Math.atan2(b.z-a.z,b.x-a.x);
      a.x=b.x-.75*Math.cos(angle);a.z=b.z-.75*Math.sin(angle);
    }else if(d>1.02&&!this.wind&&!this.stun){
      const step=Math.min(d-.99,dt*(this.pro?2.25:1.85));
      b.x+=(a.x-b.x)/d*step;b.z+=(a.z-b.z)/d*step;
    }
    let event='';
    if(!this.rest&&!this.stun&&!this.wind&&distance(a,b)<1.32)this.wind=this.pro?.53:.76;
    if(this.wind){
      this.wind=Math.max(0,this.wind-dt);
      if(!this.wind){
        this.rest=this.pro?.77:1.08;this.swing=.3;
        if(distance(a,b)>1.42){this.stun=.6;event='dodge';}
        else if(this.block&&this.block<.36){this.stun=1;event='parry';}
        else if(this.block)event='block';
        else{this.hp=Math.max(0,this.hp-1);this.flash=.3;event='hurt';}
      }
    }
    if(this.hp&&k.hit&&!this.cool&&!this.block&&!this.flash){
      this.cool=.56;this.attack=.3;
      if(distance(a,b)>1.38)event='miss';
      else if(this.wind)event='guard';
      else {
        this.foe=Math.max(0,this.foe-(this.stun?2:1));
        event=this.stun?'counter':'hit';this.stun=0;
      }
    }
    if(!this.foe)this.result='win';
    else if(!this.hp||!this.clock)this.result='loss';
    return event;
  }
}
export class MarketBlock {
  constructor(wallet){
    this.wallet=wallet;this.data=wallet.block;this.p={x:0,z:4.85,heading:Math.PI};
    this.phase='walk';this.runner=point(route[0]);this.guide=false;
    this.energy=1;this.boost=0;this.clock=0;this.carry=false;
    this.pal={...stops.pal};this.guard={x:4.8,z:-7.4};this.odo=0;
  }
  get price(){return this.data.result==='returned'?10:20;}
  get target(){
    switch(this.phase){
      case 'run':return this.runner;
      case 'return':return stops.sunny;
      case 'escape':return stops.exit;
      default:return this.carry?stops.till:null;
    }
  }
  get busy(){return this.phase!=='walk'||this.carry;}
  commit(change){
    this.wallet.cash+=change;this.wallet.save();return change;
  }
  act(action){
    const s=this.data,w=this.wallet;
    switch(action){
      case 'friend':
        if(this.busy||w.story.angry&4)return false;
        this.guide=!this.guide;return true;
      case 'run':
        if(this.busy||s.result==='sold'||w.story.angry&8)return false;
        this.practice=s.result==='returned';
        this.p={x:0,z:3.9,heading:Math.PI};
        this.runner=point(route[0]);this.index=1;this.clock=0;
        this.energy=1;this.phase='run';return true;
      case 'stop':
        if(this.phase!=='run'||distance(this.p,this.runner)>1.95)return false;
        this.phase=this.practice?'finish':'deal';return true;
      case 'record':
        if(this.phase!=='finish')return false;
        this.phase='walk';
        if(this.clock>0&&(!s.best||this.clock<s.best)){s.best=this.clock;this.commit(0);}
        return true;
      case 'take':
        if(this.phase!=='deal')return false;
        this.phase='return';return true;
      case 'sell':
        if(this.phase!=='deal')return false;
        s.result='sold';this.phase='walk';this.commit(300);return true;
      case 'apologise':
        if(this.busy||s.result!=='sold'||w.cash<300)return false;
        s.result='';this.commit(-300);return true;
      case 'deliver':
        if(this.phase!=='return'||distance(this.p,stops.sunny)>2)return false;
        this.phase='walk';s.result='returned';s.best=this.clock;
        w.story.met|=8;
        this.commit(180);return true;
      case 'pick':
        if(this.busy||s.debt||!inShop(this.p)||distance(this.p,stops.tea)>2)return false;
        this.carry=true;return true;
      case 'put':
        if(!this.carry)return false;
        this.carry=false;return true;
      case 'buy':
        if(!this.carry||w.cash<this.price||distance(this.p,stops.till)>2)return false;
        this.carry=false;this.boost=55;this.energy=1;this.commit(-this.price);return true;
      case 'repay':
        if(this.busy||!s.debt||w.cash<40||distance(this.p,stops.till)>2)return false;
        s.debt=false;this.commit(-40);return true;
      case 'box':
        if(this.busy)return false;
        this.phase='box';this.fight=new Spar(s.wins);return true;
      case 'result':
        if(this.phase!=='box'||!this.fight.result)return false;
        this.phase='walk';
        if(this.fight.result==='win'){s.wins++;this.commit(s.wins===1?160:50);}
        else{s.losses++;this.commit(0);}
        return true;
    }
    return false;
  }
  step(dt,k={}){
    if(this.phase==='box')return this.fight.step(dt,k);
    if(this.phase==='deal'||this.phase==='finish')return;
    const p=this.p,s=this.data,prev={x:p.x,z:p.z},before=inShop(p);
    this.boost=Math.max(0,this.boost-dt);
    const m=Math.hypot(k.x||0,k.z||0);
    const fast=m&&k.sprint&&this.energy>.005;
    if(fast)this.energy=Math.max(0,this.energy-dt*(this.boost?.085:.19));
    else if(!k.sprint||!m)this.energy=Math.min(1,this.energy+dt*.27);
    if(m){
      const step=(fast?6.45:3.35)*dt/Math.max(1,m);
      p.heading=Math.atan2(k.x,k.z);
      move(p,k.x*step,k.z*step);
    }
    this.speed=dt>0?distance(p,prev)/dt:0;this.odo+=distance(p,prev);
    if(this.guide&&distance(this.pal,p)>1.9)follow(this.pal,p,5.6,dt);
    if(!this.guide&&distance(this.pal,stops.pal)>.5)follow(this.pal,stops.pal,3.2,dt);
    if(this.carry&&!inShop(p)){
      s.debt=true;this.carry=false;this.phase='escape';this.guard={x:4.4,z:-3.9};
      this.clock=0;this.commit(0);return 'alarm';
    }
    if(this.phase==='escape'){
      this.clock+=dt;
      if(this.clock>.4)follow(this.guard,p,4.7,dt);
      if(distance(p,this.guard)<1.18||this.clock>=10){
        this.phase='walk';s.debt=false;
        this.fine=Math.min(this.wallet.cash,40);this.commit(-this.fine);return 'caught';
      }
      if(distance(p,stops.exit)<1.9){
        this.phase='walk';this.boost=55;this.energy=1;return 'escaped';
      }
    }
    if(this.phase==='run'){
      this.clock+=dt;
      const b=this.runner,t=point(route[this.index]),d=distance(b,t);
      const v=dt*(this.guide&&this.clock>1.1?2.65:4.58);
      b.heading=Math.atan2(t.x-b.x,t.z-b.z);
      if(d<=v){
        Object.assign(b,t);
        if(++this.index===route.length){this.phase='walk';return 'lost';}
      }else{b.x+=(t.x-b.x)*v/d;b.z+=(t.z-b.z)*v/d;}
    }
    if(!before&&inShop(p))return 'door';
  }
}
