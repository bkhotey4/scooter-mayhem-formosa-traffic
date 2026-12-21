export const courses=[
  {name:'信義衝刺',limit:23,spacing:65,lanes:[4,7,3,7,4,8,3,5],prize:150},
  {name:'101 極速盃',limit:43,spacing:74,lanes:[5,8,3,8,3,5,2,8,2,6,3,8,5,2,5],prize:320}
];

export function restoreRecords(raw) {
  return courses.map((c,i)=>Number.isFinite(raw?.[i])&&raw[i]>0&&raw[i]<=c.limit?raw[i]:0);
}

export class Sprint {
  constructor(index,city=0) {
    this.course=courses[index];
    this.lanes=this.course.lanes.map((z,i)=>city&&i?2+((z-2+city+i*(city%4))%7):z);
    this.x=0;this.z=4;this.v=0;this.lateral=0;this.time=0;this.next=0;
    this.hits=0;this.boost=0;this.penalty=0;this.split=0;this.finished=false;this.won=false;
  }
  get left(){return Math.max(0,this.course.limit-this.time-this.penalty);}
  get length(){return this.course.lanes.length*this.course.spacing;}
  get goal(){return (this.next+1)*this.course.spacing;}
  step(dt,keys) {
    if(this.finished||dt<=0)return;
    // Small fixed upper bound for steering and gate checks on slow devices.
    while(dt>0&&!this.finished) {
      const h=Math.min(dt,1/90,this.left);
      dt-=h;
      this.time+=h;
      const go=keys.w||keys.arrowup,brake=keys.s||keys.arrowdown||keys[' '];
      const turn=Number(!!(keys.d||keys.arrowright))-Number(!!(keys.a||keys.arrowleft));
      this.v=Math.max(0,Math.min(this.boost>0?35:28,this.v+(brake?-25:go?12:-5)*h));
      this.boost=Math.max(0,this.boost-h);
      this.lateral+=(turn*7.8-this.lateral)*Math.min(1,h*10);
      this.z=Math.max(0.8,Math.min(10,this.z+this.lateral*h));
      this.x+=this.v*h;
      if(this.x>=this.goal) {
        const hit=Math.abs(this.z-this.lanes[this.next])<=2.35;
        if(hit){this.hits++;this.boost=1.35;}
        else this.penalty+=1.5;
        this.lastHit=hit;this.next++;this.split=this.time+this.penalty;
        if(this.next===this.course.lanes.length){
          this.finished=true;this.won=this.split<=this.course.limit;
        }
      }
      if(this.left<=1e-8)this.finished=true;
    }
  }
}

export function settleSprint(wallet,index,race,records=wallet.records) {
  if(!race.finished||!race.won||race.paid||race.course!==courses[index])return 0;
  race.paid=true;
  const prior=records[index];
  const reward=(prior?40:race.course.prize)+5*race.hits;
  records[index]=prior?Math.min(prior,race.split):race.split;
  wallet.cash+=reward;wallet.save();
  return reward;
}
