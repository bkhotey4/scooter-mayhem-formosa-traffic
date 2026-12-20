// Only the local riding wallet is involved. Practice does not spend or award anything.
export const fee=50, goal=6, throws=5;
export function inMarketRange(spot,p,scale,speed) {
  return !!spot && Math.abs(speed)<3 && Math.hypot(spot.x-p.x,spot.z-p.z)*scale<=34;
}

export class RingRound {
  constructor(wallet) {
    this.wallet=wallet;
    this.active=false;
    this.score=0;
  }
  start(practice) {
    if(this.active || (!practice && this.wallet.cash<fee))return false;
    this.practice=practice;
    if(!practice) {
      this.wallet.cash-=fee;
      this.wallet.save();
    }
    this.active=true;
    this.left=throws;
    this.score=0;
    this.hits=new Set();
    this.phase=0;
    return true;
  }
  advance(dt,tier) {
    if(this.active && !this.flight)this.phase=(this.phase+dt*(0.45+0.07*tier))%1;
  }
  get drift() { return Math.abs(4*this.phase-2)-1; }
  toss(target) {
    if(!this.active || this.flight || this.hits.has(target))return false;
    const error=this.drift/target.zone;
    this.flight={target,error,hit:Math.abs(error)<=1};
    this.left--;
    return true;
  }
  land() {
    if(!this.flight)return;
    const {target,hit}=this.flight;
    this.flight=null;
    if(hit) {
      this.hits.add(target);
      this.score+=target.value;
    }
    if(!this.left) {
      this.active=false;
      if(!this.practice) {
        this.wallet.best=Math.max(this.wallet.best,this.score);
        if(this.score>=goal)this.wallet.luckyCat=true;
        this.wallet.save();
      }
    }
    this.phase=0;
    return hit;
  }
}
