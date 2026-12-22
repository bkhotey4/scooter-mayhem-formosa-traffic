// All distances in the trip simulation are local metres along a district's main road.
export const passengers=[
  {name:'林姨',color:0xcd546e,hat:0xffd4a7,goal:'趕上末班車',title:'末班車前的約定',
    hello:'老伴在等我，能不能送我去搭末班車？我自己有帶安全帽。',
    hurry:'還有一點時間，前面就要靠邊囉。',oops:'別急，平安到家比較重要。',good:'這樣剛剛好，說不定還趕得上。',
    next:'老伴剛打來，說他還在前面等我。可以直接送我去找他嗎？',ending:'看到了，他還站在那兒揮手呢！'},
  {name:'護理師小芸',color:0x209f99,hat:0xecf7eb,goal:'舒適度維持 85 以上',title:'大夜班的早餐',
    hello:'剛下大夜班，頭有點暈。可以慢慢騎嗎？早餐店還沒打烊。',
    hurry:'胃有點不舒服，慢慢停就好。',oops:'唔，拜託別再急煞了。',good:'風涼涼的，總算有下班的感覺了。',
    next:'同事還沒下班，我多買了一份早餐。能順道送到她的診所附近嗎？',ending:'她拿到熱豆漿了！今晚有人顧她的胃了。'},
  {name:'運將阿成',color:0x355481,hat:0xf6ba30,goal:'穩騎 25～50 km/h',title:'交班前一程',
    hello:'車子進廠，今仔日換我坐後座。載我去拿備用鑰匙，讓我看看你的油門有多穩！',
    hurry:'前面靠右就好，油門收一下。',oops:'放鬆一點，油門別一拜啦！',good:'這個速度有夠順，你常跑這一帶喔？',
    next:'鑰匙到手！我的車還在前面那間車行，你要不要再載我一段？',ending:'交班剛剛好。以後路上遇到我，記得打聲招呼！'}
];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function restoreFares(raw){
  const num=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:0;
  return {people:num(raw?.people,7),count:num(raw?.count,1e7),cities:num(raw?.cities,4194303),
    photos:passengers.map((_,i)=>{
      const src=raw?.photos?.[i];
      return typeof src==='string'&&src.length<230000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(src)?src:'';
    }),
    stars:passengers.map((_,i)=>num(raw?.stars?.[i],3)),long:num(raw?.long,7)};
}
export function fareRoute(city,stations){
  const stop=(i,z)=>({x:city.x(stations[i]),z,name:stations[i].name});
  // The shelter sits between the first and second cross streets, before
  // the station. Keep its canopy clear of trees and the marked crossing.
  let x=-27,best=-1;
  for(let n=-39;n<=-16;n++){
    const space=city.data.trees.reduce((d,t)=>city.z(t)>12?Math.min(d,Math.abs(city.x(t)-n)):d,8);
    const score=space-.06*Math.abs(n+27);
    if(score>best){best=score;x=n;}
  }
  return [{x,z:14.15,name:'夜班候車亭'},stop(1,7.3),stop(2,7.3)];
}
export class NightFare {
  constructor(id,cityId,route){
    this.id=id;this.cityId=cityId;this.route=route;this.person=passengers[id];
    this.comfort=100;this.elapsed=0;this.impacts=0;this.steady=0;this.cooldown=0;
    this.leg=1;this.stage='riding';this.hold=0;this.receipt=null;
    this.prepare();
  }
  get target(){return this.route[this.leg];}
  prepare(){
    const d=this.target.x-this.route[this.leg-1].x;
    this.limit=Math.ceil(d/9.5+17);this.need=clamp(Math.floor(d/45),4,12);
    this.range=d;this.elapsed=this.hold=this.steady=0;
    this.message='';this.noted=false;this.near=false;this.until=0;this.fast=false;
  }
  get remaining(){return Math.max(0,Math.ceil(this.limit-this.elapsed));}
  keepPhoto(url,speed){
    if(this.stage!=='riding'||!url)return false;
    this.snapshot=url;
    this.bonusShot=speed>=25&&speed<=50&&this.comfort>=75;
    return true;
  }
  get goalMet(){
    return this.id===0?this.elapsed<=this.limit:this.id===1?this.comfort>=85:this.steady>=this.need;
  }
  say(text){this.message=text;this.until=this.elapsed+2.8;}
  advance(dt,{x,z,kph,impact=false,braking=false}){
    if(this.stage!=='riding'||dt<=0)return;
    const speed=Math.abs(kph);
    this.elapsed+=dt;this.cooldown=Math.max(0,this.cooldown-dt);
    this.range=Math.hypot(x-this.target.x,z-this.target.z);
    const penalty=impact?18:braking&&speed>45?7:0;
    if(penalty&&this.cooldown<=0){
      this.comfort=Math.max(0,this.comfort-penalty);
      if(impact)this.impacts++;
      this.say(this.person.oops);this.cooldown=1.6;
    }
    if(speed>65){
      this.comfort=Math.max(0,this.comfort-dt*(speed-65)*.11);
      if(!this.fast)this.say('風太大了，放慢一點！');
      this.fast=true;
    }else if(speed<56)this.fast=false;
    if(kph>=25&&kph<=50&&!impact){
      this.steady=Math.min(this.need,this.steady+dt);
      if(this.steady>2&&!this.noted){this.noted=true;this.say(this.person.good);}
    }
    if(this.range<39&&!this.near){this.near=true;this.say(this.person.hurry);}
    if(this.elapsed>=this.until)this.message='';
    this.hold=this.range<=8&&speed<4?this.hold+dt:0;
    if(this.comfort<=0)this.stage='refused';
    else if(this.hold>=.8)this.stage='arrived';
    return this.stage;
  }
  extend(){
    if(this.stage!=='arrived'||this.leg!==1)return false;
    this.firstGoal=this.goalMet;this.leg=2;this.stage='riding';this.prepare();return true;
  }
  settle(w){
    if(this.receipt)return this.receipt;
    if(this.stage!=='arrived')return null;
    const data=w.fares,bit=1<<this.id,cityBit=1<<this.cityId;
    const personal=this.goalMet&&this.firstGoal!==false;
    const stars=1+Number(personal)+Number(this.comfort>=75&&!this.impacts);
    const first=!(data.cities&cityBit),extra=this.leg===2;
    const reunion=!!(data.people&bit);
    const photo=this.bonusShot?60:0;
    const pay=(extra?220:75)+stars*20+(first?50:0)+(reunion?25:0)+photo;
    if(this.snapshot)data.photos[this.id]=this.snapshot;
    data.count++;data.cities|=cityBit;
    data.stars[this.id]=Math.max(data.stars[this.id],stars);
    if(extra)data.long|=bit;
    w.cash+=pay;this.stage='paid';
    this.receipt={pay,stars,personal,first,extra,reunion,photo};w.save();
    return this.receipt;
  }
}
