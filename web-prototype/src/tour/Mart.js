// A foot patrol follows the pavement route behind the player. Progress
// measures displacement from the door so circling in place never wins.
export class FootPatrol {
  constructor(){
    this.x=-1.65;this.z=1.95;this.trail=[{x:0,z:0}];this.elapsed=0;
    this.hold=0;this.outcome='';this.remaining=45;this.yaw=0;
  }
  tick(dt,q){
    if(this.outcome)return;
    this.elapsed+=dt;
    this.remaining=Math.max(0,45-Math.hypot(q.x,q.z));
    if(gap(q,this.trail.at(-1))>.35)this.trail.push({...q});
    const target=this.trail[0],dist=gap(this,target);
    if(this.elapsed>2.5){
      if(dist>.001){
        this.yaw=Math.atan2(target.x-this.x,target.z-this.z);
        const d=Math.min(dist,4.43*dt);
        this.x+=Math.sin(this.yaw)*d;this.z+=Math.cos(this.yaw)*d;
      }
      if(this.trail.length>1&&gap(this,target)<.08)this.trail.shift();
      this.hold=gap(this,q)<1.6?this.hold+dt:0;
    }
    if(this.hold>=.9||this.elapsed>=23)this.outcome='caught';
    else if(!this.remaining&&gap(this,q)>6)this.outcome='escaped';
  }
}

// Indoor coordinates are metres, with -z toward the back wall.
// Each destination is on the walkable side of its fixture.
export const points={
  till:{x:-3.33,z:-.82},egg:{x:-.45,z:-2.4},coffee:{x:3.23,z:-2.4},
  rice:{x:-2.58,z:1.93},special:{x:2.68,z:1.93},door:{x:0,z:3.65}
};
export const stock=['egg','rice','coffee','special'];
export const labels={till:'櫃檯',egg:'茶葉蛋',rice:'鮪魚飯糰',coffee:'冰咖啡',door:'出口'};
export const price={egg:12,rice:28,coffee:35,special:45};
export const effect={egg:'下次外送加 $20',rice:'接下來兩單各加 $20',coffee:'街上快跑提速 90 秒',special:'收藏本地特產章'};
export const fixtures=[[-4.94,-1.84,-3.25,-1.59],[-4.42,-.91,.03,1.06],[.91,4.42,.03,1.06]];
const limit=(n,a,b)=>Math.min(b,Math.max(a,n));
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function walkable(x,z){
  return Math.abs(x)<=4.97&&z>=-2.87&&z<=3.83&&
    !fixtures.some(([l,r,t,b])=>x>l-.26&&x<r+.26&&z>t-.26&&z<b+.26);
}
// Exact axis-aligned intersections keep the diagonal tap-to-walk routes
// outside the shelf corners, including a start right next to the fixture.
function clear(a,b){
  for(const [l,r,t,d] of fixtures){
    let near=0,far=1;
    for(const [x,dx,lo,hi] of [[a.x,b.x-a.x,l-.26,r+.26],[a.z,b.z-a.z,t-.26,d+.26]]){
      if(!dx){if(x<=lo||x>=hi)far=-1;continue;}
      const u=(lo-x)/dx,v=(hi-x)/dx;
      near=Math.max(near,Math.min(u,v));far=Math.min(far,Math.max(u,v));
    }
    if(near<far)return false;
  }
  return true;
}
const corners=fixtures.flatMap(([l,r,t,b])=>[l-.32,r+.32].flatMap(x=>[t-.32,b+.32].map(z=>({x,z})))).filter(p=>walkable(p.x,p.z));
export function route(a,b){
  if(!b||!walkable(b.x,b.z))return [];
  if(clear(a,b))return [b];
  const nodes=[a,b,...corners],done=new Set(),dist=nodes.map(()=>Infinity),prev=[];
  dist[0]=0;
  while(done.size<nodes.length){
    let k=-1;
    for(let i=0;i<nodes.length;i++)if(!done.has(i)&&dist[i]<(dist[k]??Infinity))k=i;
    if(k<0)return [];
    if(k===1){
      const path=[];
      for(let i=1;i!==0;i=prev[i])path.unshift(nodes[i]);
      return path;
    }
    done.add(k);
    nodes.forEach((n,i)=>{
      const d=gap(nodes[k],n)+dist[k];
      if(!done.has(i)&&d<dist[i]&&clear(nodes[k],n)){dist[i]=d;prev[i]=k;}
    });
  }
  return [];
}
export function doorFor(city){
  if(!city)return null;
  // Leave an unobstructed opening between the roadside trees.
  let x=42,best=-1;
  for(let i=32;i<=55;i++){
    let d=8;
    for(const t of city.data.trees)if(city.z(t)>12)d=Math.min(d,Math.abs(city.x(t)-i));
    const score=d-Math.abs(i-42)*.05;
    if(score>best){x=i;best=score;}
  }
  return city.at(x,14.1);
}
export function restoreMart(m){
  const safe=(value,max)=>Number.isSafeInteger(value)&&value>0&&value<=max?value:0;
  return {stamps:safe(m?.stamps,(1<<22)-1),debt:safe(m?.debt,120),shifts:safe(m?.shifts,1e6),
    best:safe(m?.best,1e5),returns:safe(m?.returns,1e6),meals:safe(m?.meals,9),coffee:Number.isFinite(m?.coffee)?limit(m.coffee,0,180):0};
}
export function stampCount(m){return m.stamps.toString(2).split('1').length-1;}
export function settleMart(w,escaped){
  if(!w.mart.debt||escaped)return 0;
  const cost=Math.min(w.cash,w.mart.debt+50);
  w.mart.debt=0;w.cash-=cost;w.save();return cost;
}
export class Mart {
  constructor(wallet,city){
    this.wallet=wallet;this.city=city;this.p={x:0,z:2.78};this.yaw=Math.PI;
    this.bag=[];this.path=[];this.goal='';this.shift=null;
    this.names={...labels,special:city.snack};
  }
  get total(){return this.bag.reduce((n,k)=>n+price[k],0);}
  near(){
    let key='',best=1.24;
    for(const [k,q] of Object.entries(points))if(gap(this.p,q)<best){key=k;best=gap(this.p,q);}
    return key;
  }
  aim(key){
    this.path=route(this.p,points[key]);this.goal=this.path.length?key:'';
  }
  step(dt,x,z,running){
    if(x||z){this.goal='';this.path=[];}
    const auto=this.path[0],p=this.p;
    if(auto){x=auto.x-p.x;z=auto.z-p.z;}
    const d=Math.hypot(x,z),step=Math.min(auto?d:Infinity,(auto||running?4.55:3.05)*dt);
    if(d>0){
      this.yaw=Math.atan2(x,z);
      const nx=p.x+x/d*step,nz=p.z+z/d*step;
      if(auto&&walkable(nx,nz)){p.x=nx;p.z=nz;}
      else {
        if(walkable(nx,p.z))p.x=nx;
        if(walkable(p.x,nz))p.z=nz;
      }
    }
    if(auto&&gap(p,auto)<.001){
      this.path.shift();
      if(!this.path.length){const key=this.goal;this.goal='';return key;}
    }
    return '';
  }
  pick(k){
    if(!stock.includes(k))return false;
    if(this.bag.includes(k)){this.bag.splice(this.bag.indexOf(k),1);return false;}
    this.bag.push(k);return true;
  }
  buy(){
    const w=this.wallet,m=w.mart,total=this.total;
    if(!total||this.shift||m.debt||total>w.cash)return null;
    const has=k=>this.bag.includes(k),bit=1<<this.city.id;
    const fresh=has('special')&&!(m.stamps&bit);
    if(fresh)m.stamps|=bit;
    const count=stampCount(m),bonus=fresh?(count===22?1500:count%4===0?120:0):0;
    if(has('coffee'))m.coffee=Math.min(180,m.coffee+90);
    m.meals=Math.min(9,m.meals+Number(has('egg'))+2*Number(has('rice')));
    w.cash+=bonus-total;this.bag=[];w.save();
    return {total,fresh,count,bonus};
  }
  payDebt(){
    const w=this.wallet;
    if(!w.mart.debt||w.cash<w.mart.debt||this.shift)return false;
    w.cash-=w.mart.debt;w.mart.debt=0;w.save();return true;
  }
  leaveUnpaid(){
    const w=this.wallet;
    if(this.shift||w.mart.debt||!this.total||w.story.report!==null)return false;
    w.mart.debt=this.total;this.bag=[];w.save();return true;
  }
  begin(){
    if(this.shift||this.bag.length)return false;
    const list=stock.slice();
    for(let i=3;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];
    }
    const [a,b,c,d]=list;
    this.shift={time:48,n:0,list:[[a],[b,c],[d,a,c]],errors:0,paid:0};
    return true;
  }
  serve(){
    const s=this.shift,w=this.wallet;
    if(!s||s.time<=0)return null;
    const want=s.list[s.n];
    if(this.bag.length!==want.length||!want.every(k=>this.bag.includes(k))){
      s.time=Math.max(0,s.time-2);s.errors++;return null;
    }
    const complete=++s.n===3;
    const pay=25+(complete?35+Math.ceil(s.time)+(!s.errors?20:0):0);
    w.cash+=pay;s.paid+=pay;this.bag=[];
    if(complete){
      w.mart.shifts++;w.mart.best=Math.max(w.mart.best,s.paid);this.shift=null;
    }
    w.save();
    return {complete,pay,paid:s.paid,orders:complete?s.list:null};
  }
  stop(){this.shift=null;this.bag=[];this.path=[];this.goal='';}
}

// Each shopping list has a different length. The receipt always identifies
// one customer, even when two of them bought the same snack.
export class LostWallet {
  constructor(orders,names,owner=Math.floor(Math.random()*3)){
    this.orders=orders.map(list=>list.map(k=>names[k]).join('、'));
    this.owner=owner;this.receipt=this.orders[owner];this.asked=new Set();
    this.excluded=new Set();this.errors=0;this.done=false;
  }
  ask(i){
    if(this.done||this.excluded.has(i)||!this.orders[i])return;
    this.asked.add(i);
    if(i!==this.owner)this.excluded.add(i);
    return this.orders[i];
  }
  handOver(i,wallet){
    if(this.done||this.excluded.has(i)||!this.orders[i])return;
    if(i!==this.owner){this.errors++;this.excluded.add(i);return 0;}
    this.done=true;
    const pay=90+Number(this.asked.has(i))*30-25*this.errors;
    wallet.fares.people|=1<<i;
    wallet.mart.returns++;wallet.cash+=pay;wallet.save();
    return pay;
  }
}
