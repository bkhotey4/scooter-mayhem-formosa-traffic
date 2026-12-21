import { checkGate } from './NightCrew.js';
// Distance along the closed course, with lateral offsets in metres.
export const length=1810,deadline=76;
export const forks=[
  {at:335,left:'信義快線',right:'通化夜市',fast:-1},
  {at:1020,left:'松山燈街',right:'市府快線',fast:1}
];
export const racers=[
  {name:'小晴',pace:29.6,delay:1.6,side:-1,line:-4.5},
  {name:'阿哲',pace:27.2,delay:1.9,side:1,line:4.4},
  {name:'阿凱',pace:25.7,delay:1.8,side:1,line:1.5}
];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function centre(x){
  return 15*Math.sin(x/93)-10*Math.sin(x/51)+13*Math.sin(x/172);
}
export function forkAt(x){
  return forks.find(f=>x>=f.at&&x<f.at+310);
}
export function branch(x,side){
  const f=forkAt(x);
  if(!f)return 0;
  const u=clamp(Math.min(x-f.at,f.at+310-x)/90,0,1);
  return side*13*u*u*(3-2*u);
}
export function track(x,side){return centre(x)+branch(x,side);}
export const heading=(x,side)=>Math.atan2(2,track(x+1,side)-track(x-1,side));
const blockedLane=(x,z)=>z===0?(x%2?4:-4):0;
const strips=[
  [70,0],[158,-4],[244,4],[306,-3],
  [435,3],[512,-3],[597,3],
  [711,-4],[805,0],[892,4],[963,-3],
  [1128,-3],[1209,3],[1291,-3],
  [1410,4],[1494,0],[1572,-4],[1650,0],[1740,3]
];
export function courseItems(){
  const list=[];
  for(const [x,lane] of strips){
    const fork=forkAt(x);
    for(const side of fork?[-1,1]:[0]){
      const fast=fork&&fork.fast===side;
      const z=side===1?-lane:lane;
      list.push({x,z,side,type:'pad',fast,bonus:!!fork&&!fast});
      if(x>100&&x<1700){
        list.push({x:x+9,z:blockedLane(x,z),side,type:'barrier'});
        if(fast)list.push({x:x+9,z:z<0?4:-4,side,type:'barrier'});
      }
    }
  }
  // Keep both branches in distance order so a barrier cannot delay the opposite pad.
  return list.sort((a,b)=>a.x-b.x);
}
export function restoreCountdown(raw){
  const best=raw?.best;
  return {best:Number.isFinite(best)&&best>=length/43&&best<=deadline?best:0,
    stars:Number.isInteger(raw?.stars)&&raw.stars>=0&&raw.stars<=7?raw.stars:0,
    wins:Number.isSafeInteger(raw?.wins)&&raw.wins>0?raw.wins:0};
}
export function finishRun(wallet,run){
  if(run.duel||!run.done||run.result)return run.result;
  const log=wallet.countdown,win=run.distance>=length;
  const stars=win?1+(run.rank===1?2:0)+(run.hits>=6?4:0):0;
  const fresh=stars&~log.stars,record=win&&(!log.best||run.time<log.best);
  const reward=win?60+run.coins+run.hits*5+(run.rank===1?50:0)+
    (fresh&1?180:0)+(fresh&2?180:0)+(fresh&4?120:0):0;
  if(win){
    log.stars|=stars;log.wins++;
    if(record)log.best=run.time;
    wallet.cash+=reward;wallet.save();
  }
  return run.result={win,reward,stars,record};
}
export class CountdownRun {
  constructor(duel=null,supper=false){
    this.duel=duel;this.checked=0;this.gates=0;this.lastPad=-1;this.missedRoute=false;
    this.from=duel?.from??0;this.to=duel?.to??length;this.limit=duel?.limit??deadline;
    this.time=0;this.distance=this.from;this.lane=0;this.speed=0;this.side=0;this.steer=0;
    this.hits=0;this.coins=0;this.streak=0;this.energy=42;this.burst=0;
    this.route=[];this.done=false;this.items=courseItems();this.index=0;
    if(duel&&supper)this.energy+=20;
    while(this.items[this.index]?.x<this.from)this.index++;
    this.rank=duel?2:4;this.drag=0;this.wake=false;this.flash=0;
    this.others=[];
    racers.forEach((r,i)=>{
      if(duel&&i!==duel.rival)return;
      const side=duel?.side??r.side;
      this.others.push({...r,id:i,side,pace:duel?.pace??r.pace,distance:this.from+4,lane:r.line,next:0,
        gates:this.items.filter(e=>e.x>=this.from&&e.type==='pad'&&(!e.side||e.side===side))});
    });
  }
  step(dt,keys,cue=()=>{}){
    while(dt>1e-8&&!this.done){
      const tick=Math.min(1/60,dt,this.limit-this.time);
      this.move(tick,keys,cue);
      dt-=tick;
    }
  }
  move(dt,k,cue){
    this.time+=dt;
    const turn=Number(!!(k.d||k.arrowright))-Number(!!(k.a||k.arrowleft));
    const gas=k.w||k.arrowup,slow=k.s||k.arrowdown;
    this.burst=Math.max(0,this.burst-dt);this.flash=Math.max(0,this.flash-dt);
    this.drag=Math.max(0,this.drag-dt);
    if(k[' ']&&this.energy>=50&&!this.burst&&this.speed>4&&!slow){
      this.energy-=50;this.burst=2.4;cue('boost');
    }
    const limit=this.burst?43:this.drag?18:28;
    const power=slow?-25:gas||this.burst?(this.burst?18:10):-5;
    this.speed=clamp(this.speed+power*dt,0,Math.max(limit,this.speed-dt*8));
    this.steer+=(turn-this.steer)*(1-Math.exp(-dt*(this.duel?.id===2?5.5:11)));
    this.lane=clamp(this.lane+this.steer*dt*Math.min(10,this.speed*.8),-5.65,5.65);
    const prev=this.distance;
    this.distance=Math.min(this.to,prev+this.speed*dt);
    for(const f of forks){
      if(prev<f.at&&this.distance>=f.at){
        this.side=this.lane<0?-1:1;
        this.route.push(this.side<0?f.left:f.right);
        if(this.duel?.id===0&&this.side<0)this.missedRoute=true;
        cue(this.side===f.fast?'express':'market');
      }
      if(prev<f.at+310&&this.distance>=f.at+310)this.side=0;
    }
    while(this.index<this.items.length&&this.items[this.index].x<=this.distance){
      const e=this.items[this.index++];
      if(e.side!==this.side)continue;
      const off=Math.abs(this.lane-e.z);
      if(e.type==='pad'){
        if(off<=1.65){
          this.lastPad=e.x;
          this.hits++;this.streak++;
          this.energy=Math.min(100,this.energy+25+Math.min(this.streak,4)*4);
          if(e.bonus)this.coins+=45;
          if(e.fast)this.burst=Math.max(this.burst,1.38);
          cue(e.bonus?'coin':e.fast?'expressPad':'pad');
        }else this.streak=0;
      }else if(off<1.55){
        this.speed*=.48;this.drag=1.24;this.burst=0;this.flash=.42;
        this.streak=0;cue('hit');
      }
    }
    if(this.duel)checkGate(this,cue);
    this.rank=1;this.wake=false;
    for(const [i,r] of this.others.entries()){
      const age=this.time;
      r.distance=this.from+4+i*2+r.pace*(age-r.delay*(1-Math.exp(-age/r.delay)))+2*Math.sin(age*.7+i);
      // Aim through the opening beside each barrier, then fan out to pass.
      let gate=r.gates[r.next];
      if(gate&&r.distance>gate.x+12)gate=r.gates[++r.next];
      const gap=r.distance-this.distance;
      const offset=branch(r.distance,r.side)-branch(this.distance,this.side);
      let target=r.line+.82*Math.sin(age*.87+i);
      if(gate&&gate.x-r.distance<26&&gate.x>100&&gate.x<1700){
        if(gate.fast||Math.abs(target-blockedLane(gate.x,gate.z))<2)target=gate.z;
      }
      const beside=this.lane-offset;
      if(Math.abs(gap)<4.5&&Math.abs(target-beside)<1.55){
        const pass=Math.abs(beside)>4?-Math.sign(beside):r.lane<beside?-1:1;
        target=beside+pass*1.6;
      }
      r.lane=clamp(r.lane+clamp(target-r.lane,-10*dt,10*dt),-5.65,5.65);
      if(gap>0)this.rank++;
      if(gap>2&&gap<14&&Math.abs(r.lane-beside)<1.9)this.wake=true;
    }
    if(this.wake)this.energy=Math.min(100,this.energy+dt*11);
    this.done||=this.missedRoute||this.distance>=this.to||this.time>=this.limit;
  }
}
