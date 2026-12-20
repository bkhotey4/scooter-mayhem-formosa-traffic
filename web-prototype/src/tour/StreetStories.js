// A small, versioned part of the riding wallet. Saving rewards and story
// progress in the same write prevents a reload from paying them twice.
export const cast=['阿春嬤','添福伯','阿哲和豆花','小晴'];
export const titles=['冰攤的老闆娘','退休照相師','遛狗的鄰居','街拍攝影師 · 27 歲'];
export const hands=['石頭','剪刀','布'];
export const ingredients=['花生','紅豆','粉圓','芋圓'];
export const tasks=['幫忙配剉冰','調整老相機','陪豆花玩','約小晴散步'];
export function restoreStory(raw={}) {
  const flags=n=>Number.isInteger(n)&&n>=0&&n<=15?n:0;
  return {
    stamps:flags(raw?.stamps)&7, met:flags(raw?.met), played:flags(raw?.played),
    angry:flags(raw?.angry), photo:raw?.photo===true,
    date:[1,2,3,4].includes(raw?.date)?raw.date:0,
    report:[0,1,2,3].includes(raw?.report)?raw.report:null
  };
}
export function duel(mine,theirs) {
  if(!hands[mine]||!hands[theirs])throw new RangeError('Unknown hand');
  return mine===theirs?0:(mine+1)%3===theirs?1:-1;
}
export function friendLevel(story,id) {
  const bit=1<<id;
  if(story.angry&bit)return -1;
  return Number(!!(story.met&bit))+Number(!!(story.played&bit))+
    Number(id===3?story.date>=2:!!(story.stamps&bit));
}
export const canInvite=s=>!(s.angry&8)&&s.report===null&&s.date===0&&friendLevel(s,3)>=2;

export class StreetStories {
  constructor(wallet) { this.wallet=wallet;this.data=wallet.story; }
  act(id,action) {
    if(!Number.isInteger(id)||id<0||id>=cast.length)return false;
    const s=this.data,bit=1<<id;
    if(s.report!==null)return false;
    if(action==='shove'||(action==='insult'&&s.angry&bit)) {
      s.report=id;s.angry|=bit;s.met&=~bit;s.played&=~bit;
      if(id===3)s.date=4;
    } else if(action==='insult') {
      s.angry|=bit;
      if(id===3)s.date=4;
    } else if(action==='sorry')s.angry&=~bit;
    else if(s.angry&bit)return false;
    else if(action==='chat')s.met|=bit;
    else if(action==='play')s.played|=bit;
    else if(action==='stamp'&&id<3)s.stamps|=bit;
    else if(action==='photo'&&s.stamps===7&&!s.photo&&!(s.angry&7)) {
      s.photo=true;this.wallet.cash+=60;
    } else if(action==='invite'&&id===3&&canInvite(s))s.date=1;
    else if(action==='walk'&&id===3&&s.date===1)s.date=2;
    else if(action==='stay'&&id===3&&s.date===2)s.date=3;
    else if(action==='friends'&&id===3)s.date=4;
    else return false;
    this.wallet.save();
    return true;
  }
  settle(apology) {
    const s=this.data;
    if(s.report===null)return 0;
    const charge=Math.min(this.wallet.cash,apology?20:50);
    this.wallet.cash-=charge;
    if(apology)s.angry&=~(1<<s.report);
    s.report=null;this.wallet.save();
    return charge;
  }
}
