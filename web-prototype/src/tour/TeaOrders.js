export const teas=['紅茶','冬瓜茶','鮮奶茶'];
export const toppings=['珍珠','仙草','粉粿'];
export const orders=[
  {id:1,tea:2,extra:0,sugar:50,pay:85,line:'整理老照片忙到嘴饞啦。能借阿春的攤子幫我做一杯嗎？',memory:'你幫我調好的相機，今天拍出來張張都清楚！',thanks:'就是這個味道！以前洗照片，暗房門口總放著這一杯。'},
  {id:2,tea:0,extra:1,sugar:30,pay:100,line:'遛完豆花，換我口渴啦。牠只喝水，茶是我的喔！',memory:'你才剛走，豆花又在等你喊牠的名字。',thanks:'仙草好滑！下次我帶豆花去冰攤幫你招客人。'},
  {id:3,tea:1,extra:2,sugar:70,pay:115,line:'今天要拍夜市開燈的瞬間，離不開腳架。拜託你啦。',memory:'上回一起散步那條巷子，今天又有漂亮的倒影了。',thanks:'粉粿透光的樣子好漂亮，我先拍一張再喝！'},
  {id:0,tea:2,extra:2,sugar:30,pay:140,line:'別人都有，換我點一杯啦！做好直接拿給我就好。',memory:'你上回幫我配的那碗冰，添福伯還想再吃呢。',thanks:'手路不錯喔！以後在街坊跑腿，我幫你多湊十塊。'}
];

export function restoreTea(raw) {
  const valid=v=>Number.isInteger(v)&&v>=0&&v<=15?v:0;
  return {done:valid(raw?.done),read:valid(raw?.read),perfect:valid(raw?.perfect)&valid(raw?.done)};
}
export function remembers(wallet,id) {
  return id===3?wallet.story.date===2||wallet.story.date===3:!!(wallet.story.stamps&(1<<id));
}
// The meter reverses at its ends so a missed pour never forces a restart.
export function sweetness(ms) {
  const phase=(Math.max(0,ms)/2000)%2;
  return Math.round(100*(1-Math.abs(1-phase)));
}

export class TeaOrders {
  constructor(wallet) {this.wallet=wallet;this.cancel();}
  cancel(){this.active=null;this.ready=false;this.bonus=0;}
  locked(i) {
    const w=this.wallet,o=orders[i];
    if(!o||!Number.isInteger(i))return '查無訂單';
    if(w.tea.done&(1<<i))return '已送達';
    if(w.story.report!==null)return '先按 E 處理糾紛';
    if(w.story.angry&1)return '先找阿春嬤和好';
    if(w.story.angry&(1<<o.id))return '先找客人道歉';
    if(i===3&&(w.tea.done&7)!==7)return '送完其他三杯後解鎖';
    if(i>0&&i<3&&!(w.tea.done&(1<<(i-1)))&&!remembers(w,o.id)&&!(i===2&&(w.sideStamps&2)))
      return i===1?'先幫添福伯送茶，或陪豆花玩':'先幫阿哲送茶，或完成小黃街拍';
    return '';
  }
  unread() {
    return orders.reduce((bits,_,i)=>this.locked(i)?bits:bits|(1<<i),0)&~this.wallet.tea.read;
  }
  read(i) {
    if(!(this.unread()&(1<<i)))return;
    this.wallet.tea.read|=1<<i;this.wallet.save();
  }
  accept(i) {
    if(this.active!==null||this.locked(i))return false;
    this.read(i);this.active=i;return true;
  }
  get order(){return orders[this.active];}
  get target(){return this.order?(this.ready?this.order.id:0):null;}
  mix(tea,extra,sugar) {
    const o=this.order;
    if(!o||this.ready||this.locked(this.active))return false;
    if(tea!==o.tea||extra!==o.extra||!Number.isFinite(sugar)||Math.abs(sugar-o.sugar)>10)return false;
    this.bonus=Math.abs(sugar-o.sugar)<=3?25:0;
    this.ready=true;
    return true;
  }
  deliver(id) {
    const o=this.order,w=this.wallet;
    if(!o||!this.ready||o.id!==id||this.locked(this.active))return 0;
    const pay=o.pay+this.bonus;
    w.cash+=pay;w.tea.done|=1<<this.active;
    if(this.bonus)w.tea.perfect|=1<<this.active;
    w.story.met|=1<<id;
    this.cancel();w.save();
    return pay;
  }
}
