export const trips=[
  ['冰攤的失物',90,'下車找阿春嬤問線索，幫退休照相師找回遺失物。'],
  ['追焦小黃',120,'停在路旁，轉向車道，等黃色計程車進入取景框，按 P 拍張明信片。'],
  ['雙鐵接力',180,'在信義路搭一次捷運和一次台鐵快車，順序不限。建議在世貿廣場轉乘。']
];

export function direction(p,q,heading,scale) {
  const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)*scale;
  const angle=Math.atan2(dx,dz)-heading;
  const dir=Math.cos(angle)<-0.75?'後方':Math.cos(angle)>0.85?'前方':Math.sin(angle)>0?'左側':'右側';
  return d<1?'就在身旁':dir+' '+Math.round(d)+' m';
}

export class SideTrips {
  constructor(wallet){this.wallet=wallet;this.reset();}
  reset(){this.id=-1;this.stage=0;}
  reward(id){return trips[id][1]/(this.wallet.sideStamps&(1<<id)?2:1);}
  start(id,avenue) {
    if(this.id!==-1||!trips[id]||(id===2&&!avenue))return false;
    this.id=id;this.stage=0;return true;
  }
  advance(event) {
    if(this.id===0) {
      if(this.stage===0&&event==='clue'){this.stage=1;return 0;}
      if(this.stage!==1||event!=='film')return 0;
    } else if(this.id===1) {
      if(event!=='taxi')return 0;
    } else if(this.id===2) {
      if(event==='捷運')this.stage|=1;
      if(event==='台鐵快車')this.stage|=2;
      if(this.stage!==3)return 0;
    } else return 0;
    const pay=this.reward(this.id);
    this.wallet.cash+=pay;
    this.wallet.sideStamps|=1<<this.id;
    this.reset();this.wallet.save();
    return pay;
  }
}
