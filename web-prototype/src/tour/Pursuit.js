import {settleMart} from './Mart.js';
// All chase coordinates are local metres relative to the start. Following
// the ridden path lets a patrol take actual street corners after a tile swap.
export const contracts=[
  {title:'巷口試車',goal:120,limit:34,pace:11.6,gap:30,prize:180},
  {title:'霓虹快遞',goal:240,limit:42,pace:14.2,gap:39,prize:300},
  {title:'午夜追風',goal:380,limit:54,pace:16.6,gap:48,prize:520}
];
const incident={title:'街坊報案',goal:90,limit:32,pace:12.6,gap:32};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export class Pursuit {
  constructor(level,heading,lead=21){
    this.level=level;this.job=level===-2?{...incident,title:'超商警報'}:level===-1?incident:contracts[level];
    if(!this.job)throw Error('Unknown pursuit');
    this.distance=0;this.time=0;this.evade=0;this.hold=0;this.heat=1;
    this.charge=100;this.dash=0;this.boosts=0;
    this.gap=lead;this.outcome='';this.result=null;
    this.car={x:-Math.sin(heading)*lead,z:-Math.cos(heading)*lead,heading,speed:0,along:-lead};
    this.path=[{...this.car,s:-lead},{x:0,z:0,s:0}];
    this.last={x:0,z:0};this.cooling=false;
  }
  boost(speed){
    if(this.outcome||this.charge<100||this.dash>0||speed<2)return false;
    this.charge=0;this.dash=2.7;this.boosts++;
    return true;
  }
  step(dt,pos,speed,covered=false,blocked=false){
    if(this.outcome||dt<=0)return;
    const j=this.job,c=this.car,trail=this.path,travel=length(pos,this.last);
    // A discontinuous move (e.g. a map change) can never count as an escape.
    if(travel>3+dt*45){this.outcome='left';return;}
    this.time+=dt;
    this.distance+=travel;
    this.last={x:pos.x,z:pos.z};
    this.charge=Math.min(100,this.charge+travel*100/96);
    this.dash=Math.max(0,this.dash-dt);
    this.heat=1+Number(this.distance>=j.goal*.38)+Number(this.distance>=j.goal*.8);
    if(this.distance-trail.at(-1).s>=.55)trail.push({...this.last,s:this.distance});
    const target=j.pace+(this.heat-1)*.77+clamp((this.gap-30)*.095,0,4.5);
    // The cruiser brakes on bends, preserving the rider's advantage in alleys.
    const edge=trail[Math.min(6,trail.length-1)];
    const turn=Math.abs(angle(Math.atan2(edge.x-c.x,edge.z-c.z)-c.heading));
    const pace=blocked?0:target*(1-.52*clamp(turn,0,1));
    c.speed+=clamp(pace-c.speed,-dt*14,dt*6);
    if(!blocked)c.along=Math.min(this.distance-4.5,c.along+c.speed*dt);
    while(trail.length>2&&trail[1].s<=c.along)trail.shift();
    const [a,b]=trail,u=clamp((c.along-a.s)/(b.s-a.s),0,1);
    c.x=a.x+(b.x-a.x)*u;c.z=a.z+(b.z-a.z)*u;
    c.heading+=angle(Math.atan2(b.x-a.x,b.z-a.z)-c.heading)*Math.min(1,dt*9);
    this.gap=length(c,pos);
    this.hold=this.gap<8&&Math.abs(speed)<5.5?this.hold+dt:Math.max(0,this.hold-2*dt);
    this.cooling=this.distance>=j.goal&&(this.gap>=j.gap||covered&&this.gap>=15);
    this.evade=clamp(this.evade+dt*(this.cooling?1:-1.45),0,3);
    if(this.hold>=2.4)this.outcome='caught';
    else if(this.evade>=3&&this.time<=j.limit)this.outcome='escaped';
    else if(this.time>=j.limit)this.outcome='timeout';
  }
}
export function settlePursuit(wallet,run){
  if(!run.outcome||run.result)return run.result;
  const win=run.outcome==='escaped',i=run.level,log=wallet.pool;
  let amount=0,first=false,record=false;
  if(i===-2){
    if(!wallet.mart?.debt)return;
    amount=-settleMart(wallet,win);
    return run.result={win,amount,first,record};
  }else if(i===-1){
    if(wallet.story.report===null)return;
    // Running does not grant friendship, erase anger or pay a racing prize.
    wallet.story.report=null;
    if(!win)amount=-Math.min(50,wallet.cash);
  }else if(i>log.times.length||wallet.story.report!==null)return;
  else if(win){
    first=!log.times[i];record=first||run.time<log.times[i];
    if(record)log.times[i]=run.time;
    amount=first?run.job.prize:Math.floor(run.job.prize/4);
    if(log.times.length===contracts.length)log.owned.bike_cruiser=true;
  }
  wallet.cash+=amount;
  run.result={win,amount,first,record};wallet.save();
  return run.result;
}
