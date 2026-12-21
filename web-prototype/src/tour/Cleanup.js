// Game categories, independent of real municipal collection rules.
export const bins=['一般垃圾','資源回收','廚餘'];
const items=[
  ['用過的衛生紙','tissue'],['髒抹布','cloth'],['破掉的陶碗','bowl'],['用過的口罩','mask'],
  ['空鋁罐','can'],['乾淨紙箱','box'],['空寶特瓶','bottle'],['舊報紙','paper'],
  ['剩白飯','rice'],['香蕉皮','banana'],['剩麵條','noodle'],['剩青菜','leaf']
];
export function restoreCleanup(raw){
  return Array.from({length:22},(_,i)=>Number.isInteger(raw?.[i])&&raw[i]>=0&&raw[i]<=8?raw[i]:0);
}

export class SortRun {
  constructor(id,random=Math.random){
    this.id=id;this.remaining=20;this.index=0;this.correct=0;this.streak=0;
    this.best=0;this.done=false;
    const deck=items.map(([name,icon],i)=>({name,icon,bin:Math.floor(i/4)}));
    // Include every bin even on a short run.
    const shuffle=a=>{
      for(let i=a.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];
      }
      return a;
    };
    const first=bins.map((_,i)=>shuffle(deck.slice(4*i,4*i+4))[0]);
    this.hand=shuffle([...first,...shuffle(deck.filter(card=>!first.includes(card))).slice(0,5)]);
  }
  update(dt){
    if(this.done)return;
    this.remaining=Math.max(0,this.remaining-dt);
    if(!this.remaining)this.done=true;
  }
  choose(bin){
    if(this.done||!Number.isInteger(bin)||!bins[bin])return null;
    const item=this.hand[this.index++],hit=item.bin===bin;
    if(hit){this.correct++;this.best=Math.max(this.best,++this.streak);}
    else {this.streak=0;this.update(2);}
    if(this.index===this.hand.length)this.done=true;
    return {item,hit};
  }
  settle(wallet){
    if(!this.done||this.result)return this.result;
    const previous=wallet.cleanup[this.id],win=this.correct>=6;
    const first=win&&previous<6,perfect=this.correct===8&&previous<8;
    const amount=win?40+this.best*5+(first?100:0)+(perfect?60:0):0;
    wallet.cleanup[this.id]=Math.max(previous,this.correct);
    wallet.cash+=amount;
    wallet.save();
    return this.result={amount,first,perfect,win};
  }
}

export class CollectionRide {
  constructor(city,p,yaw){
    this.city=city;
    const x=city.x(p),[lo,hi]=city.ends;
    let dir=Math.sin(yaw)<0?-1:1;
    if(x+dir*290>hi||x+dir*290<lo)dir=-dir;
    this.dir=dir;this.z=dir*8.55;
    const start=Math.max(lo+16,Math.min(hi-16,x));
    // Keep layovers off cross streets and pedestrian crossings.
    const hazards=city.data.roads.filter(r=>!r.link&&Math.abs(city.z(r.a))<.1&&Math.abs(city.z(r.b))<.1)
      .flatMap(r=>[city.x(r.a),city.x(r.b),city.x(r.a)+(r.crossing||0)]);
    this.stops=[36,129,241].map(offset=>{
      let at=start+dir*offset;
      for(let i=0;i<36&&hazards.some(h=>Math.abs(h-at)<10);i++)at+=dir;
      return at;
    });
    this.index=0;this.wait=0;this.finished=false;
    this.x=start+dir*8.5;this.clock=0;
  }
  get target(){return this.city.at(this.x,this.z);}
  distance(p){return Math.hypot(this.city.x(p)-this.x,this.city.z(p)-this.z);}
  ready(p,speed){return !this.finished&&this.wait>0&&Math.abs(speed)<5&&this.distance(p)<=12;}
  blocks(p,next){
    if(this.finished)return false;
    const metric=q=>Math.max(Math.abs(this.city.x(q)-this.x)/4.25,Math.abs(this.city.z(q)-this.z)/1.68);
    return metric(next)<1&&metric(next)<metric(p);
  }
  update(dt,p,limit=6.5){
    if(this.finished)return;
    this.clock+=dt;
    if(this.wait>0){
      this.wait=Math.max(0,this.wait-dt);
      if(!this.wait&&++this.index===3)this.finished=true;
      return;
    }
    const ahead=(this.city.x(p)-this.x)*this.dir;
    if(ahead>=0&&ahead<5&&Math.abs(this.city.z(p)-this.z)<1.75)return;
    const distance=Math.abs(this.stops[this.index]-this.x);
    const delta=Math.min(distance,dt*Math.min(limit,1.8+distance*.42));
    this.x+=this.dir*delta;
    if(delta>=distance)this.wait=[25,18,20][this.index];
  }
}
