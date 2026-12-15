// StreetChatter.js - passers-by mutter one line of everyday small talk when the
// rider is crawling past or walking next to them. Subtitle only, long cooldown.

export const CHATTER_SPEAKER = '路人';

export const CHATTER = {
  any: [
    '等一下要不要順便買雞排？我請。',
    '欸，發票對了沒？上一期我差一號。',
    '垃圾車幾點來？我聽到音樂就要衝了。',
    '今天便當店排到巷口，我直接放棄。',
    '我阿嬤說這間青草茶喝了不會中暑。',
    '手搖飲又漲五塊，我的小確幸快沒了。',
    '那個外送員騎好快，飲料不會灑嗎？',
    '停車格都被占走，繞三圈了啦。',
    '你有帶環保杯嗎？折五塊欸。',
    '颱風假到底放不放，市長快點講。',
    '巷口那隻橘貓又胖了，大家都在餵。',
    '晚上夜市見？我想吃地瓜球。',
    '我媽叫我回家拜拜，要先去買水果。',
    '機車行老闆說我的輪胎該換了。',
    '樓下又在辦桌，今天不用煮了。',
    '這條路挖了又補、補了又挖。'
  ],
  rain: [
    '又下雨，我的鞋子從早濕到現在。',
    '便利商店的傘又賣光了。',
    '雨衣穿了也是濕，沒穿也是濕。',
    '下雨天叫外送，真的辛苦他們了。',
    '先在騎樓站一下，等雨小一點再走。'
  ],
  night: [
    '這麼晚了還這麼多人，是都不用睡喔。',
    '宵夜吃鹹酥雞還是滷味？你決定。',
    '末班車快沒了，走快一點。',
    '半夜的招牌比白天還亮。'
  ],
  county: {
    TAIPEI: ['房租又漲，我乾脆搬去更遠的地方通勤。', '假日哪裡都是人，連河堤都要排隊。'],
    HSINCHU: ['風大到我的安全帽差點飛走。', '園區下班那段路，機車比車還多。'],
    TAICHUNG: ['太陽這麼好，等一下去買太陽餅。', '台中的路這麼寬，為什麼還是塞？'],
    TAINAN: ['早餐吃牛肉湯，才算有醒來。', '這杯已經半糖了，還是好甜。'],
    KAOHSIUNG: ['熱到柏油路都在冒煙。', '晚點去港邊吹風，比較涼。'],
    KEELUNG: ['基隆今天沒下雨？快去買樂透。', '廟口人那麼多，我只想吃一碗就走。'],
    YILAN: ['回家要記得帶蔥油餅給我爸。', '泡完溫泉再回去，剛剛好。'],
    HUALIEN: ['今天海的顏色特別藍。', '火車票又秒殺，回家比搶演唱會還難。']
  }
};

export function chatterPool({ county, rain, night } = {}) {
  return [
    ...CHATTER.any,
    ...(CHATTER.county[county] || []),
    ...(rain ? CHATTER.rain : []),
    ...(night ? CHATTER.night : [])
  ];
}

export class StreetChatter {
  constructor({ say, rand = Math.random, cooldown = 32, reach = 4.5, maxSpeedKmh = 14 } = {}) {
    this.say = say;
    this.rand = rand;
    this.cooldown = cooldown;
    this.reach = reach;
    this.maxSpeedKmh = maxSpeedKmh;
    this.wait = 12;      // quiet for the first seconds of a ride
    this.recent = [];
  }

  // state: { pos, speedKmh, people: [{x, z}], busy, county, rain, night }
  // busy: another subtitle, a phone call, a chase or a menu owns the player's attention.
  update(dt, state) {
    this.wait = Math.max(0, this.wait - dt);
    if (this.wait > 0 || state.busy || state.speedKmh > this.maxSpeedKmh) return null;
    const r2 = this.reach * this.reach;
    const near = state.people.some(p => (p.x - state.pos.x) ** 2 + (p.z - state.pos.z) ** 2 < r2);
    if (!near) return null;
    const pool = chatterPool(state).filter(line => !this.recent.includes(line));
    const line = pool[Math.floor(this.rand() * pool.length) % pool.length];
    this.recent.push(line);
    if (this.recent.length > 8) this.recent.shift();
    this.wait = this.cooldown;
    this.say?.(CHATTER_SPEAKER, line, 3.2);
    return line;
  }
}
