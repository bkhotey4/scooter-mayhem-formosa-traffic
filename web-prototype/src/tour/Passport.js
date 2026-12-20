import {regions} from './Regions.js';
import {restoreRecords} from './Sprint.js';

export const games=[
  {name:'夜市射氣球',goal:12,seconds:20,rule:'點彩色氣球或按 1–9。金色得 2 分，黑色扣 2 分。'},
  {name:'碼頭釣魚',goal:5,seconds:26,rule:'魚游到金線下，點畫面或按空白鍵下鉤。金魚得 2 分。'},
  {name:'點心翻翻樂',goal:6,seconds:40,rule:'找出 6 對相同點心。點牌，或按方向鍵選牌、空白鍵翻開。'}
];
export function restorePassport(raw) {
  return {
    times:regions.map(r=>restoreRecords(raw?.times?.[r.id])),
    scores:regions.map(r=>{
      const score=raw?.scores?.[r.id];
      return Number.isInteger(score)&&score>=0&&score<10000?score:0;
    })
  };
}
export function stampCount(tour) {
  return regions.filter(r=>tour.scores[r.id]>=games[r.game].goal).length;
}
export function award(wallet,round) {
  if(round.paid||round.left>0)return null;
  const {region,game,score}=round,book=wallet.tour;
  round.paid=true;
  const best=book.scores[region.id];
  const won=score>=game.goal,fresh=won&&best<game.goal;
  book.scores[region.id]=Math.max(best,score);
  const n=stampCount(book);
  const bonus=fresh?({5:250,10:500,15:750,22:1500}[n]||0):0;
  const pay=(won?(fresh?120:25):0)+bonus;
  wallet.cash+=pay;wallet.save();
  return {won,fresh,pay,bonus,n,best:book.scores[region.id]};
}

export class BoothRound {
  constructor(region,rand=Math.random) {
    this.region=region;this.game=games[region.game];this.rand=rand;
    this.time=0;this.score=0;this.combo=0;this.note='';this.until=0;
    this.targets=Array.from({length:9},(_,i)=>({type:(i+region.id)%5,ready:0}));
    this.deck=Array.from({length:12},(_,i)=>i%6);
    for(let i=11;i>0;i--){
      const j=Math.floor(rand()*(i+1));
      [this.deck[i],this.deck[j]]=[this.deck[j],this.deck[i]];
    }
    this.pair=[];this.matched=new Set();this.flipBack=0;this.cursor=0;
    this.fish=[0,1,2,3].map(i=>({i,phase:i*.28+.17,speed:(i%2?-1:1)*(.2+.033*i+.005*(region.id%4)),ready:0}));
    this.line=0;this.castUntil=0;
  }
  get left(){return this.score===6&&this.region.game===2?0:Math.max(0,this.game.seconds-this.time);}
  fishX(f){return ((f.phase+f.speed*this.time)%1+1)%1*800-80;}
  tick(dt) {
    if(!this.left)return;
    this.time+=dt;
    if(this.flipBack&&this.time>=this.flipBack){this.flipBack=0;this.pair=[];}
    if(this.region.game===0){
      const wave=Math.floor(this.time/1.35);
      if(wave!==this.wave){
        this.wave=wave;
        for(const t of this.targets)t.type=Math.floor(this.rand()*4);
        this.targets[(wave*5+this.region.id)%9].type=4;
        this.targets[(wave*5+this.region.id+3)%9].type=5;
      }
    }
  }
  mark(points,text){
    this.score=Math.max(0,this.score+points);
    this.combo=points>0?this.combo+1:0;
    this.note=text;this.until=this.time+.52;
    return points;
  }
  hit(i) {
    if(!this.left||!Number.isInteger(i))return;
    if(this.region.game===0) {
      const t=this.targets[i];
      if(!t||t.ready>this.time)return;
      const n=t.type===5?-2:t.type===4?2:1;
      t.ready=this.time+.68;
      return this.mark(n,n<0?'黑球 −2':n===2?'金球 +2':'+1');
    }
    if(this.region.game===1){
      if(this.time<this.castUntil)return;
      this.castUntil=this.time+.62;this.line=320;
      const f=this.fish.find(f=>f.ready<=this.time&&Math.abs(this.fishX(f)-320)<=51);
      if(!f)return this.mark(0,'差一點！');
      f.ready=this.time+1.2;this.line=98+f.i*65;
      return this.mark(f.i===3?2:1,f.i===3?'金魚 +2':'上鉤 +1');
    }
    if(i<0||i>=12||this.flipBack||this.matched.has(i)||this.pair.includes(i))return;
    this.cursor=i;this.pair.push(i);
    if(this.pair.length!==2)return;
    const [a,b]=this.pair;
    if(this.deck[a]===this.deck[b]){
      this.matched.add(a);this.matched.add(b);this.pair=[];
      return this.mark(1,'配對 +1');
    }
    this.flipBack=this.time+.68;return this.mark(0,'再試一次');
  }
}
