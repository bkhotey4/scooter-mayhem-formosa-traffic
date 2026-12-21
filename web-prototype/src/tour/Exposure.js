// Local east/south metres on the fictional Xinyi avenue. Street positions
// stay in the same reference frame through map rebuilds and scooter changes.
export const booth={x:1057,z:-13.45},aunt={x:1080,z:-14.5},lift={x:1111,z:-13.8};
export const palette=['#ff9874','#5bffdb','#ffe180'];
export const titles=['珊瑚紅','翡翠綠','琥珀金'];
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function restoreAlbum(a) {
  const covers=Number.isInteger(a?.covers)?a.covers&3:0;
  const last=a?.last===2&&(covers&2)?2:covers&1?1:covers&2;
  const best=Number.isInteger(a?.best)&&a.best>0&&a.best<=300?a.best:0;
  const image=typeof a?.image==='string'&&a.image.length<85000&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(a.image)?a.image:'';
  return {covers,last,best,image};
}
// A burst expands, trails, then relaunches. Same phase drives both the
// rendered particles and shutter timing. Missing a colour never blocks play.
export function burst(index,clock) {
  const phase=(clock+[0,1.08,2.16][index])%3.24;
  return {phase,lit:phase>=.27&&phase<=1.84};
}
export function exposure(index,clock,error) {
  const {phase,lit}=burst(index,clock);
  if(!lit||!Number.isFinite(error)||error<0||error>1)return 0;
  return Math.round(100-35*error-30*Math.abs(phase-1));
}

export class Exposure {
  constructor(){
    this.stage='meet';this.runner={x:1070,z:-13.2};
    this.assist=false;this.clock=0;this.shots=[];this.grace=1.4;
  }
  get target(){
    return this.stage==='meet'?booth:this.stage==='run'?this.runner:this.stage==='miss'?aunt:lift;
  }
  begin(){
    if(this.stage!=='meet')return;
    this.stage='run';
  }
  call(p) {
    if(this.stage!=='run'||this.assist||gap(p,aunt)>12||this.runner.x>1096)return false;
    this.assist=true;return true;
  }
  advance(dt) {
    if(this.stage!=='run')return;
    this.grace-=dt;
    if(this.grace>0)return;
    const r=this.runner;
    r.x=Math.min(this.assist?1097:1110,r.x+dt*3.38);
    r.z=-13.35+Math.sin((r.x-1065)*.4)*.54;
    if(r.x>=1110)this.stage='miss';
  }
  recover(p,mounted) {
    if(mounted||!['run','miss'].includes(this.stage)||gap(p,this.target)>3.35)return false;
    this.stage='lift';return true;
  }
  snap(index,error){
    if(this.stage!=='deck'||index!==this.shots.length||index>2)return 0;
    const score=exposure(index,this.clock,error);
    if(score)this.shots.push(score);
    if(this.shots.length===3)this.stage='edit';
    return score;
  }
  get score(){return this.shots.reduce((a,b)=>a+b,0);}
  publish(wallet,choice,image) {
    if(this.stage!=='edit'||![1,2].includes(choice))return 0;
    this.stage='done';
    const a=wallet.album,first=!(a.covers&choice);
    const pay=(first?(choice===1?190:350):60)+Math.round(this.score/3);
    a.covers|=choice;a.last=choice;a.best=Math.max(a.best,this.score);a.image=image;
    wallet.cash+=pay;wallet.save();return pay;
  }
}
