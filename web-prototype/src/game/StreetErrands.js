// Street errands on a real-street district: somewhere in the lanes a stranger
// has a small job (keys left behind, a lunch box for a husband, a parcel for the
// post office window). One is on offer at a time; when it is done or missed the
// next one turns up somewhere else, so there is always something to pick up
// between orders. Pure logic here; TaiwanSandboxSystem runs each errand through
// its quest machinery (beacon, accept dialog, clock, route) as a repeatable quest.

// to: the street the errand goes to. secs: the clock.
export const ERRANDS = [
  {
    key: 'keys', avatar: '👵', npcName: '樓上的阿嬤', npcTitle: '把鑰匙忘在家裡的孫子在等', cargo: '一串鑰匙',
    say: (to, secs) => `少年仔！我孫子又沒帶鑰匙，人卡在${to}那邊進不了門。這串幫我送過去，${secs} 秒內到，阿嬤包紅包給你。`,
    win: '我孫子打來說拿到了，謝謝你喔少年仔！', fail: '唉唷，他已經去找鎖匠了啦。'
  },
  {
    key: 'bento', avatar: '👩‍🍳', npcName: '便當店老闆娘', npcTitle: '外送小弟請假，便當還熱著', cargo: '排骨便當五個',
    say: (to, secs) => `帥哥等一下！我家外送今天請假，${to}的公司訂了五個排骨便當，${secs} 秒內送到，趁熱！`,
    win: '客人說還燙手，下次再找你！', fail: '便當涼掉了，客人說下次不訂了……'
  },
  {
    key: 'parcel', avatar: '🧑‍💼', npcName: '趕著開會的上班族', npcTitle: '包裹今天一定要寄出去', cargo: '要寄的包裹',
    say: (to, secs) => `不好意思！我馬上要開會，這個包裹今天一定要到${to}的櫃台，他們 ${secs} 秒後收件就截止了，拜託你！`,
    win: '趕上了！你救了我這個月的業績。', fail: '櫃台說已經截止，只能明天了。'
  },
  {
    key: 'medicine', avatar: '👨‍⚕️', npcName: '藥局藥師', npcTitle: '阿伯的藥忘了拿', cargo: '一袋藥',
    say: (to, secs) => `剛剛那位阿伯的藥忘在櫃台，他住${to}，等一下就要吃了。${secs} 秒內幫我送到好嗎？`,
    win: '阿伯說有準時吃到藥，謝謝你。', fail: '阿伯自己走回來拿了，下次再麻煩你。'
  },
  {
    key: 'flowers', avatar: '💐', npcName: '花店店員', npcTitle: '求婚的花束快來不及', cargo: '九十九朵玫瑰',
    say: (to, secs) => `這束花是人家求婚要用的！新郎在${to}等，${secs} 秒內一定要到，路上不要壓到花！`,
    win: '她說我願意了！新郎說要請你喝喜酒。', fail: '新郎只好先跪了，花晚點才到……'
  },
  {
    key: 'phone', avatar: '🧑‍🎓', npcName: '補習班學生', npcTitle: '同學的手機掉在教室', cargo: '一支手機',
    say: (to, secs) => `大哥！我同學手機掉在教室，他在${to}等公車，車 ${secs} 秒後就來了，可以幫我拿給他嗎？`,
    win: '同學上車前拿到了，他說謝謝大哥！', fail: '公車開走了，我明天再拿給他好了。'
  },
  {
    key: 'laundry', avatar: '🧺', npcName: '洗衣店老闆', npcTitle: '客人晚上要穿的西裝', cargo: '燙好的西裝',
    say: (to, secs) => `這套西裝客人晚上喜宴要穿，他在${to}等著換。${secs} 秒內送到，不要摺到！`,
    win: '客人穿上去剛剛好，說要多給你小費。', fail: '客人等不及，穿著襯衫就去了。'
  },
  {
    key: 'soup', avatar: '🍲', npcName: '麵攤頭家', npcTitle: '老主顧的湯麵', cargo: '外帶湯麵兩碗',
    say: (to, secs) => `老主顧在${to}加班，叫了兩碗湯麵。麵泡久會爛，${secs} 秒內到，湯不要灑！`,
    win: '他說麵還 Q 的，讚啦！', fail: '麵都糊了，我再煮一碗給他吧。'
  }
];

// Seconds for an errand of `meters` by street: time to pull away, then about 18 km/h door to door.
export function errandClock(meters) {
  return Math.max(45, Math.round(25 + meters / 5));
}

// Pay grows with the ride, in round fifties.
export function errandPay(meters) {
  return Math.max(300, Math.round((250 + meters * 1.6) / 50) * 50);
}

function mix(n, salt) {
  let h = Math.imul(n + 1, 2654435761) ^ Math.imul(salt + 7, 1597334677);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// The n-th errand of the session. spots: [{ x, z, name }] on the kerbs; from: where
// the rider is now. The giver waits out of the rider's sight but within a short ride;
// the errand goes to another spot a few hundred metres away. `routeLength(a, b)`
// gives the street distance (optional). Returns { kind, giver, target, meters,
// timeLimit, reward } or null when the district has too few spots.
export function pickErrand(spots, from, n, routeLength = null) {
  if (!spots || spots.length < 3) return null;
  const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const pick = (list, salt) => list[Math.floor(mix(n, salt) * list.length)];
  const near = spots.filter(s => d(s, from) >= 90 && d(s, from) <= 380);
  const giver = pick(near.length ? near : spots.filter(s => d(s, from) >= 40).length ? spots.filter(s => d(s, from) >= 40) : spots, 1);
  const far = spots.filter(s => s !== giver && d(s, giver) >= 200 && d(s, giver) <= 620 && s.name !== giver.name);
  const others = spots.filter(s => s !== giver);
  const target = pick(far.length ? far : [others.reduce((a, b) => (d(b, giver) > d(a, giver) ? b : a))], 2);
  const meters = Math.round(routeLength?.(giver, target) || d(giver, target) * 1.35);
  const kind = ERRANDS[(n * 3 + Math.floor(mix(n, 3) * 2)) % ERRANDS.length];
  return { kind, giver, target, meters, timeLimit: errandClock(meters), reward: errandPay(meters) };
}

// The quest fields for an errand, as TaiwanSandboxSystem's quests carry them.
export function errandQuestFields(e) {
  const to = e.target.name || '前面那條街';
  return {
    avatar: e.kind.avatar, npcName: e.kind.npcName, npcTitle: e.kind.npcTitle, cargo: e.kind.cargo,
    dialogue: e.kind.say(to, e.timeLimit), voice: e.kind.npcName, winLine: e.kind.win, failLine: e.kind.fail,
    targetName: to, timeLimit: e.timeLimit, rewardMoney: e.reward, rewardText: `現金 $${e.reward}`
  };
}
