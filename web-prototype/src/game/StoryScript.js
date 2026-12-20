// All story text in one place: prologue, Ming's calls, the three NPC quests
// and the rival courier crew. Every line is a function of the county's place
// names (storyPlaces in CountyPlaces.js), so a ride in Hualien never talks
// about Ximending.
//
// Story arc: the player arrives in town to ride deliveries for cousin Ming.
// Ming's shop is the hub; Xiaomei's betel nut goes to Ming's mechanic, and
// Ah-Qiang leads the rival crew that keeps stealing the player's orders,
// so beating him in the race ends the arc.
//
// Where things are in the shared city (north is -z):
//   Ming's shop   (-5.5, -104)  main road just south of crossN
//   Xiaomei       (-6.8, 15)    main road at crossC
//   Ah-Qiang      (6.5, 110)    main road at crossS
//   tea drop      (0, 130)      main road past crossS
//   race finish   (0, -212)     the northGate roundabout
// Act 2 (after the race is won):
//   A-Guo-shi     (6.2, -100)   across the road from Ming's shop
//   old master    (-65, 115)    oldStreet at crossS
//   Xiao-Hei      (50, 5.5)     crossC, east of the main road
// Act 3 (after the crew quest): an out-of-town crew boss at the north gate
//   A-Bao         (-6.5, -190)  north end of the main road
//   race finish   (0, 205)      south end of the main road, past crossS
//   temple fair   (-117, -115)  riverside at crossN

export const PROLOGUE = p => ({
  banner: '🛵 表哥的勁戰就在你面前，鑰匙已經插好了！按 [F] 騎上車！',
  toast: '🔑 表哥阿明把車鑰匙和 $500 零用錢留給你了！按 [F] 騎上面前的機車！',
  phone: `表弟！終於到${p.city}了喔！車停你旁邊，鑰匙插著，直接騎走！`,
  phoneVoice: '車就在旁邊，直接騎上去出發！',
  ignitionToast: `🔥 引擎發動！轟隆～${p.city}街頭任你跑！`,
  ignitionLine: `以後在${p.city}，表哥罩你！先去把第一單送掉，賺的都是你的！`,
  lockedToast: `🔒 初來乍到${p.city}！先走路去找表哥阿明 [E] 拿車鑰匙，別急著搶車！`,
  // Only used by the old walk-to-Ming opening, kept for players with that flow.
  keyDialogue: `「欸！表弟！你終於到${p.city}了喔！這台改好的勁戰鑰匙給你，還有這 $500 零用錢拿去買大冰奶跟結冰水！去把停在前面的機車騎過來，我們準備幹大事！」`,
  keyTitle: `阿明改裝車行（${p.town}店）`
});

// On a real-street district the runs point other ways and take longer than on
// the original avenue, so the script asks instead of assuming:
// `way(p, id, '南')` is the compass word for that quest's run (p.heading is
// filled in by TaiwanSandboxSystem.useRealStreets, else the avenue's own),
// `secs(p, id, 60)` the seconds on its clock there.
export const way = (p, id, std) => p.heading?.[id] || std;
export const secs = (p, id, n) => Math.round(n * (p.timeScale?.[id] || 1));
// The compass word for riding from a to b. North is -z, east is +x.
export function compassWord(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? '東' : '西') : (dz > 0 ? '南' : '北');
}

// Quest text by quest id. Positions and payouts stay in TaiwanSandboxSystem.
export const QUEST_SCRIPT = {
  ming_tea: p => ({
    npcName: '表哥阿明',
    npcTitle: `阿明改裝車行（${p.town}店）`,
    cargo: '特級高山茶葉',
    dialogue: `「來啦！我們家發財車在${p.roads.crossN}被三寶卡死，這箱特級高山茶葉客人在等。送到${p.roads.main}跟${p.roads.crossS}路口，${secs(p, 'ming_tea', 65)} 秒內到，小費 $1200 全給你！」`,
    voice: `茶葉幫我送過去，${secs(p, 'ming_tea', 65)} 秒內到！`,
    win: '讚啦！客人說茶還是溫的。表弟，你有天分喔！',
    fail: '沒差啦，茶葉我先顧著，回車行再拿一次就好。',
    target: `${p.roads.main} / ${p.roads.crossS}路口`
  }),
  xiaomei_betelnut: p => ({
    npcName: '檳榔西施小美',
    npcTitle: `${p.town}雙子星檳榔攤`,
    cargo: '兩盒幼齒雙子星',
    dialogue: `「你就是阿明的表弟喔？幫我送兩盒幼齒雙子星去阿明車行給阿國師，他修車修到現在還沒吃。路上檢舉魔人很多，不要被拍到喔～小費算你雙倍啦！」`,
    voice: '幫我送去阿明車行給阿國師喔！',
    win: '阿國師說你比他徒弟還快！以後檳榔攤的單都給你跑～',
    fail: '哎唷，阿國師都快睡著了啦。再來找我，我重新包一份給你～',
    target: '阿明車行・阿國師'
  }),
  strong_race: p => ({
    npcName: `${p.pass}過彎王阿強`,
    npcTitle: '搶單車隊老大',
    cargo: '單挑賭注：大腸包小腸',
    dialogue: `「你就是最近一直跟我們車隊搶單的菜鳥？來，從這裡沿${p.roads.main}一路衝過兩個路口，誰先到${p.roads.northGate}誰就是這條街的老大。${secs(p, 'strong_race', 50)} 秒內沒到就算你輸，輸的請吃大腸包小腸！」`,
    voice: `誰先到${p.roads.northGate}誰是老大！`,
    win: '……好啦，算你厲害。以後在這條街，我們車隊讓你三分。',
    fail: '哈！菜就多練啦！想雪恥隨時回來找我。',
    target: p.roads.northGate
  }),
  // Act 2: Ming's mechanic, heard about since Xiaomei's quest, finally asks
  // for something himself; then Ah-Qiang has to ask the player for help.
  guoshi_wolf: p => ({
    npcName: '黑手阿國師',
    npcTitle: `阿明改裝車行（${p.town}店）首席師傅`,
    cargo: '老野狼的化油器',
    dialogue: `「你就是那個跑贏阿強的？手很穩嘛。我在整理一台三十年的老野狼，化油器要給${p.roads.oldStreet}的老師傅調，他快拉鐵門了。${secs(p, 'guoshi_wolf', 70)} 秒內送到${p.roads.oldStreet}跟${p.roads.crossS}路口，不要摔到，那顆比你還老。」`,
    voice: '化油器送去給老師傅，不要摔到！',
    win: '老師傅說調好了，還問你要不要當他徒弟。等野狼發得動，第一個給你試。',
    fail: '鐵門拉下來了啦。沒關係，回來找我，等他開門再送一次。',
    target: `${p.roads.oldStreet} / ${p.roads.crossS}路口`
  }),
  crew_convoy: p => ({
    npcName: '阿強車隊・小黑',
    npcTitle: '搶單車隊外送員',
    cargo: '廟會的三十個便當',
    dialogue: `「欸……你是那個贏我們老大的。我剛在${p.roads.crossC}犁田，車發不動，後面這三十個便當是${p.roads.riverside}廟會要的。老大說，如果是你，可以拜託。${secs(p, 'crew_convoy', 80)} 秒內到${p.roads.riverside}跟${p.roads.crossN}路口，拜託了！」`,
    voice: '便當拜託你了！',
    win: '老大說他欠你一次。車隊群組已經把你加進去了，不要已讀不回喔。',
    fail: '便當涼了……廟方說可以再等一下，回來找我重送。',
    target: `${p.roads.riverside} / ${p.roads.crossN}路口`
  }),
  // Act 3: an out-of-town crew boss turns up. Ah-Qiang, already beaten, sends
  // the player to answer for the town. The race runs south, the other way.
  leopard_race: p => ({
    npcName: '海線閃電阿豹',
    npcTitle: '外地車隊老大',
    cargo: '賭注：整個' + p.town + '的面子',
    dialogue: `「聽說${p.town}最快的是一個送珍奶的？笑死。來，從${p.roads.northGate}沿${p.roads.main}一路往${way(p, 'leopard_race', '南')}，衝過${p.roads.crossS}，${secs(p, 'leopard_race', 60)} 秒。你贏了，我的車隊從此不踏進${p.town}一步。」`,
    voice: `往${way(p, 'leopard_race', '南')}衝到底，敢不敢！`,
    win: `……你們${p.town}的外送員是怎樣。好，願賭服輸，我們走。`,
    fail: '就這樣？難怪這裡沒人敢出來。想再試，我還在這。',
    target: `${p.roads.main}${way(p, 'leopard_race', '南')}端（過${p.roads.crossS}）`
  })
};

// Ming's phone calls. `objective` is shown under the HUD until the quest is
// done; a chapter with `goal` instead points at a spot rather than a quest.
export const STORY_CALLS = {
  ch1_tea: p => ({
    objective: '回阿明改裝車行接急件',
    call: [
      '表弟！第一單送得不錯喔！',
      `我車行在${p.town}，有一箱特級茶葉急著送，車子被卡住了，回來幫我一下！`
    ]
  }),
  ch2_xiaomei: p => ({
    objective: '去雙子星檳榔攤找小美',
    call: [
      '茶葉準時送到，客人超滿意！',
      `${p.roads.crossC}那邊檳榔攤的小美在找可靠的外送員，她的貨剛好要送來我車行，去幫她一下啦。`
    ]
  }),
  ch3_race: p => ({
    objective: `去${p.roads.crossS}找阿強單挑`,
    call: [
      `欸，最近一直跟你搶單的，就是${p.pass}過彎王阿強的車隊啦。`,
      `他在${p.roads.crossS}那邊放話要跟你單挑。別給表哥漏氣啊！`
    ]
  }),
  ch4_finale: p => ({
    objective: '',
    call: [
      `你贏了阿強？！整個${p.town}都在傳！`,
      `表弟，你現在就是${p.town}車神！這 $1000 是表哥請你的！`
    ]
  }),
  ch5_ring: p => ({
    objective: `去${p.ring}參加外環挑戰`,
    call: [
      `表弟，連外地來的阿豹都輸你，${p.town}已經沒人追得上你了。`,
      // A real district has its own lap of the neighbourhood instead of the outer ring road.
      p.real && p.district
        ? `${p.district}有一圈計時賽，繞著大馬路跑一圈，起點在${p.ring}，去把紀錄刷下來，讓全${p.city}都知道你！`
        : `${p.region}外環有一圈計時賽，起點在${p.ring}，去把紀錄刷下來，讓全${p.city}都知道你！`
    ]
  }),
  act2_guoshi: p => ({
    objective: '去車行對面找阿國師',
    call: [
      '表弟，你贏了阿強之後，阿國師一直說想見你。',
      `他在車行對面整理一台老野狼，有東西要你跑一趟${p.roads.oldStreet}。他很少開口拜託人喔。`
    ]
  }),
  act2_convoy: p => ({
    objective: `去${p.roads.crossC}幫阿強車隊的小黑`,
    call: [
      '化油器的事阿國師很滿意，一直誇你。欸等等，有插撥……',
      { who: `${p.pass}過彎王阿強`, text: `喂，是我。我的人小黑在${p.roads.crossC}摔車，身上有一張大單。……這次算我拜託你。` }
    ]
  }),
  act3_leopard: p => ({
    objective: `去${p.roads.northGate}會會外地車隊的阿豹`,
    caller: `${p.pass}過彎王阿強`,
    call: [
      { who: `${p.pass}過彎王阿強`, text: `喂，出事了。海線有個叫阿豹的帶車隊來${p.roads.northGate}嗆聲，說${p.town}沒有人會騎車。` },
      { who: `${p.pass}過彎王阿強`, text: '我輸過你，沒資格代表這條街。這次換你出面。……不准輸。' }
    ]
  }),
  // Ending: the ring lap is done. Ah-Qiang grabs the phone, so a line can
  // name its own speaker ({ who, text }) instead of Ming.
  ch6_legend: p => ({
    objective: '',
    call: [
      `外環跑完了？！全${p.city}的外送群組都在傳你的影片！`,
      { who: `${p.pass}過彎王阿強`, text: '喂，電話借我講一下。今天在檢查點喊到燒聲的都是我的人。下次，我自己下去跟你並排跑。' },
      `聽到沒？從今天起你就是${p.region}車神。車行招牌要換成你的照片了，這 $2000 是簽名費！`
    ]
  })
};

// The rival courier on 搶單 orders is one of Ah-Qiang's crew.
export const RIVAL_SPEAKER = '阿強車隊外送員';
export const RIVAL_LINES = {
  early: ['這單是我們車隊的啦！', '菜鳥也想搶單喔？', '紅燈我都不用等的啦！'],
  late: ['我快到了喔～掰掰！', '客人已經在門口等我了！', '下次早點起床再來搶啦！'],
  lost: '🏁 被阿強車隊搶先送達！客人取消了你的單'
};

// How Ah-Qiang's crew talks on 搶單 orders as the story moves: enemies, then
// sore losers once their boss is beaten, then friends after the crew quest.
export function rivalStage({ raceDone = false, convoyDone = false } = {}) {
  return convoyDone ? 'allied' : raceDone ? 'beaten' : 'rival';
}
export const RIVAL_TALK = {
  rival: { early: RIVAL_LINES.early, late: RIVAL_LINES.late },
  beaten: {
    early: ['老大輸你不代表我也輸你！', '這次換我幫車隊討回來！', '不要以為贏過阿強就了不起！'],
    late: ['可惡，你怎麼還跟得上！', '客人在門口了，這單我的！', '至少讓我贏一單啦！']
  },
  allied: {
    early: ['欸老大的朋友！這單比一下，輸的請飲料！', '群組說今天誰搶贏你有獎金耶！', '友誼賽啦，不要太認真喔～'],
    late: ['我快到了喔，飲料我要大杯的！', '差一點點而已，衝啊！', '老大在群組看直播，不要讓我漏氣！']
  }
};

// The crew has faces: each 搶單 order is against one named member, who has a
// few lines of their own on top of the crew's shared ones, and remembers the
// score against the player (GameMode.rivalTally, saved with the story).
export const CREW_RIVALS = [
  {
    id: 'hei', name: '阿強車隊・小黑',
    rival: { early: ['我是小黑，記住這個名字，等一下你會輸給它！'], late: ['我抄小巷的，你追不到啦！'] },
    beaten: { early: ['老大的仇我小黑來報！'], late: ['拜託讓我贏一次，我回去才有臉見老大！'] },
    allied: { early: ['便當的恩情歸恩情，搶單歸搶單喔！'], late: ['我車修好了，這次不會再犁田！'] },
    won: ['……又輸。我是不是該換輪胎了。', '好啦你厲害，我回去練。'],
    lost: ['贏了！我小黑終於贏一次了！我要截圖！', '哈哈，今天換我請自己喝飲料！']
  },
  {
    id: 'fei', name: '阿強車隊・阿肥',
    rival: { early: ['阿肥我車重，下坡沒人贏得了我！'], late: ['客人點的是雞排，我聞到味道了，快到了！'] },
    beaten: { early: ['我不像老大那麼好講話喔！'], late: ['等一下，我喘一下……不對，我是騎車的！'] },
    allied: { early: ['輸的請雞排，大塊的那種！'], late: ['我已經在想雞排要不要加辣了！'] },
    won: ['算了，輸了也是要吃宵夜。', '你騎那麼快，都沒在吃飯齁。'],
    lost: ['贏了！雞排我自己買，但面子是你給的！', '看到沒，體重就是慣性啦！']
  },
  {
    id: 'glasses', name: '阿強車隊・眼鏡仔',
    rival: { early: ['我算過了，這條路線我比你快 4.2 秒。'], late: ['依照目前車速，你追上我的機率低於一成。'] },
    beaten: { early: ['老大輸在沒做功課，我有。'], late: ['誤差值比我預期的大……'] },
    allied: { early: ['我更新了你的數據，這次模型很準。'], late: ['等等，你這段比上次快，我要重算！'] },
    won: ['模型要重新訓練了。', '數據不會說謊，是我變數放太少。'],
    lost: ['符合預測。……其實我也有點意外。', '這場的資料我要存起來，很珍貴。']
  },
  {
    id: 'lajiao', name: '阿強車隊・小辣椒',
    rival: { early: ['阿強是我表哥，但我比他快，你最好小心！'], late: ['欸前面的，後照鏡看一下，是我！'] },
    beaten: { early: ['我哥輸你，我可沒有！'], late: ['不准放水，我要贏就要贏真的！'] },
    allied: { early: ['我哥說你是自己人，自己人更要比！'], late: ['輸了不要跟我哥講喔！'] },
    won: ['可惡！下次我換我哥那台來！', '好啦，你真的有兩下子。'],
    lost: ['耶！回去跟我哥講，他一定氣死！', '看吧，車隊最快的其實是我。']
  }
];
export function crewRival(rng = Math.random) {
  return pick(CREW_RIVALS, rng);
}
// A taunt during the order: the member's own line about half the time.
export function crewTaunt(member, stage, when, rng = Math.random) {
  const shared = (RIVAL_TALK[stage] || RIVAL_TALK.rival)[when];
  const own = member?.[stage]?.[when] || [];
  return own.length && rng() < 0.5 ? pick(own, rng) : pick(shared, rng);
}
// What the member says once the order is settled. `tally` is the score after
// it ({ won, lost } from the player's side); round numbers get a remark.
export function crewResultLine(member, playerWon, tally = { won: 0, lost: 0 }, rng = Math.random) {
  if (!member) return null;
  const short = member.name.split('・').pop();
  let text;
  if (playerWon && tally.won > 0 && tally.won % 5 === 0) text = `第 ${tally.won} 次輸你了……我${short}記在帳上，總有一天討回來。`;
  else if (!playerWon && tally.lost > 0 && tally.lost % 3 === 0) text = `第 ${tally.lost} 次贏你！現在是 ${tally.lost} 比 ${tally.won}，記清楚喔！`;
  else text = pick(playerWon ? member.won : member.lost, rng);
  return { who: member.name, text };
}

// The crew keeps Ah-Qiang's promise from the ending: once the crew quest is
// done they stand at the ring checkpoints and cheer (subtitles only).
export const RING_CHEERS = p => ({
  start: { who: `${p.pass}過彎王阿強`, text: '車隊都在檢查點等你了。衝，不要丟我們的臉！' },
  checkpoints: [
    '第一站到！你比我們老大上次還快！',
    '便當那次謝啦！加油加油！',
    '一半了！群組在開賭盤，我押你破紀錄！',
    '後面沒車，放心催下去！',
    '最後一站！老大在終點等你！'
  ],
  crew: '阿強車隊',
  record: { who: `${p.pass}過彎王阿強`, text: '……比我的紀錄還快。好啦，今天宵夜我請全隊。' },
  finish: { who: `${p.pass}過彎王阿強`, text: '跑完了喔？不錯啦。下次我跟你並排跑。' }
});
export function ringCheer(p, kind, index = 0, record = false, total = 0) {
  const c = RING_CHEERS(p);
  if (kind === 'start') return c.start;
  if (kind === 'finish') return record ? c.record : c.finish;
  // Laps differ in length (five checkpoints on the outer ring, four on a real
  // district): the first, halfway and last lines keep their places and the
  // others fill in between, so "last stop" is always the last stop.
  const [first, fillA, half, fillB, last] = c.checkpoints;
  const n = Math.max(1, total || c.checkpoints.length), mid = Math.ceil(n / 2);
  const fill = [fillA, fillB];
  let text;
  if (index >= n && n > 1) text = last;
  else if (index <= 1) text = first;
  else if (index === mid) text = half;
  else text = fill[(index - 2 - (index > mid ? 1 : 0)) % fill.length];
  return text ? { who: c.crew, text } : null;
}

export function pick(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length) % list.length];
}

// Police traffic radio between songs.
// Extra bulletins once the story has got that far: the town talks about the player.
export const RADIO_STORY_ALERTS = p => ({
  raceDone: [
    `警廣插播：${p.roads.main}昨晚有兩台機車競速，其中一台據說是新來的外送員，請勿模仿！`,
    `聽眾點播：${p.town}的車行阿明，點一首歌送給他「跑贏過彎王的表弟」。`
  ],
  leopardDone: [
    `警廣插播：昨晚有外地車隊從${p.roads.northGate}整隊離開${p.city}，據說是賭輸了。`,
    `聽眾點播：${p.pass}過彎王阿強點歌給「我們${p.town}的代表」，他說不要唸出他的名字。`
  ],
  convoyDone: [
    `警廣路況：${p.roads.riverside}廟會圓滿結束，主辦單位特別感謝「臨時幫忙的外送員」。`,
    `聽眾留言：${p.pass}過彎王的車隊最近都乖乖停紅燈，是不是發生什麼事了？`
  ]
});
export function radioAlerts(p, { raceDone = false, convoyDone = false, leopardDone = false } = {}) {
  const extra = RADIO_STORY_ALERTS(p);
  return [...RADIO_ALERTS(p), ...(raceDone ? extra.raceDone : []), ...(convoyDone ? extra.convoyDone : []), ...(leopardDone ? extra.leopardDone : [])];
}

export const RADIO_ALERTS = p => [
  `警廣即時路況：${p.roads.main}疑似有改裝排氣管炸街，警察巡邏中！`,
  `警廣插播：${p.city}車站前車多擁擠，請駕駛人減速慢行！`,
  `警廣路況：${p.roads.finance}前測速照相機運作中，請勿超速！`,
  `警廣插播：${p.town}一帶有三寶逆向，請用路人特別注意！`,
  `警廣路況：${p.roads.northGate}車流量大，外送騎士請勿鑽車縫！`,
  `警廣插播：${p.roads.oldStreet}有民眾併排買飲料，後方回堵，請改道！`,
  `警廣路況：${p.roads.market}入夜後人潮湧現，機車請勿騎進攤位區！`,
  `警廣提醒：${p.roads.crossC}路口科技執法上線，未依兩段式左轉一律開單！`,
  `警廣插播：${p.river}堤防有阿伯放風箏，線很長，騎士請留意！`,
  `警廣路況：${p.roads.crossS}有工程鋼板，下雨天很滑，請減速！`,
  `警廣插播：${p.city}氣象站提醒，午後雷陣雨機率高，外送員雨衣帶著！`,
  `警廣路況：${p.roads.crossN}發現一隻黑狗追機車，請不要加速，牠只是想玩！`
];

// Taxi fares: destination names, and passenger lines that name the real
// (randomly picked) destination instead of a fixed one.
export const TAXI_DESTINATIONS = p => [`${p.city}車站`, `${p.town}商圈`, p.roads.oldStreet, p.roads.finance];
// Each has a boarding line, something said halfway, and their own goodbye for
// an on-time and a late arrival. A hailing spot gets a new one after each fare.
export const TAXI_PASSENGERS = [
  { name: '趕高鐵上班族', line: dest => `「司機！麻煩衝去${dest}，我趕高鐵，快快快！」`,
    mid: '「對對對我在路上了，會議先幫我拖五分鐘！」', win: '趕上了！收據不用，零錢也不用找！', fail: '高鐵開走了啦……我要怎麼跟老闆講。' },
  { name: '逛街大包小包阿姨', line: dest => `「少年仔！送我去${dest}，開穩一點喔，袋子裡都是碗盤！」`,
    mid: '「你幾歲？有沒有女朋友？我女兒在銀行上班喔。」', win: '碗盤都沒破，讚啦！這包橘子給你吃。', fail: '開這麼久，我的冰淇淋都融了啦！' },
  { name: '求姻緣熱血文青', line: dest => `「請問有跳錶嗎？去${dest}，我第一次約會不能遲到！」`,
    mid: '「司機大哥，你覺得第一次見面送花會不會太多？」', win: '準時到！如果成功，喜帖一定寄給你！', fail: '她說她先回家了……沒關係，是我不夠快。' },
  { name: '拖行李箱的背包客', line: dest => `「Hello～去${dest}，可以嗎？我有 Google 地圖！」`,
    mid: '「哇，這裡機車好多！好像在打電動！」', win: '太刺激了！五顆星！謝謝～', fail: '嗯……地圖說走路比較快耶。' },
  { name: '剛下班的護理師', line: dest => `「去${dest}，麻煩了。我剛連上十二小時，到了叫我。」`,
    mid: '「……（已經睡著了）」', win: '到了喔？開得真穩，我睡得很好，謝謝。', fail: '我是不是睡過頭了……算了，辛苦了。' },
  { name: '抱著神像的廟公', line: dest => `「少年仔，載我跟媽祖去${dest}，吉時快到了，不能誤！」`,
    mid: '「媽祖說前面那個路口要小心，慢一點。」', win: '吉時剛好！媽祖有保庇，這個平安符給你掛車上。', fail: '吉時過了啦……只好再擲筊問下一個時辰。' },
  { name: '直播中的網紅', line: dest => `「哈囉大家！我現在搭小黃去${dest}，司機大哥跟大家打個招呼！」`,
    mid: '「聊天室說你開車很像在玩賽車遊戲，刷一排六六六！」', win: '觀眾都說讚！我幫你剪成精華，記得按讚訂閱！', fail: '直播都斷線了還沒到……這段我會剪掉。' },
  { name: '提著便當的阿公', line: dest => `「運將，去${dest}，我孫子在等我送便當。」`,
    mid: '「我以前也開過計程車啦，那時候起跳才二十塊。」', win: '便當還熱的，我孫子有口福了。少年仔，你有前途。', fail: '孫子都午休完了……下次阿公自己騎車啦。' },
  { name: '喝茫的上班族', line: dest => `「去……去${dest}……不對，還是${dest}好了……」`,
    mid: '「我跟你說，我們經理啊……算了，不講了。」', win: '到了？這麼快？你人真好，不用找了……', fail: '嗯？天亮了嗎？' },
  { name: '趕考的高中生', line: dest => `「拜託去${dest}！我准考證忘在家，剩不到一小時！」`,
    mid: '「床前明月光……不對，是哪一課啊完蛋了。」', win: '趕上了！考上我回來請你喝飲料！', fail: '第一節來不及了……我先去考第二節！' }
];

// What an NPC says when you pass by after their quest is done (subtitle only).
export const AFTER_CHATTER = {
  ming_tea: p => [
    '表弟！車子騎起來還順嗎？有怪聲就牽回來給阿國師看。',
    `今天${p.town}單很多喔，衝一波！`,
    '油錢自己記得留，不要全拿去買大冰奶啦。'
  ],
  xiaomei_betelnut: () => [
    '又是你喔～今天也要平安回家喔！',
    '阿國師說你上次送得超快，他現在都指定你～',
    '最近檢舉魔人很多，紅燈記得停一下啦～'
  ],
  leopard_race: p => [
    `${p.town}的滷肉飯不錯，我是順路來吃的，不是來找你。`,
    '我的人都乖乖待在海線，放心。',
    '你那台車到底改了什麼？……算了，不要講，我自己看。'
  ],
  guoshi_wolf: p => [
    '野狼還差一條鏈條，快好了。',
    '車有怪聲就牽過來，不要自己亂拆。',
    `你那個過彎，有${p.pass}的味道了。`
  ],
  crew_convoy: () => [
    '我的車修好了，下次換我幫你。',
    '老大最近都在講你，講到我們耳朵長繭。',
    '群組的貼圖你要回啦！'
  ],
  strong_race: p => [
    '哼，下次我一定贏回來。',
    `我們車隊最近都在${p.roads.market}一帶跑，你不要再來搶了啦！`,
    '大腸包小腸我請過了，別到處說喔。'
  ]
};

// What the same people say once the story has moved on. Newest news first:
// the next time the player rides past, the NPC talks about what just happened.
export const LATER_CHATTER = {
  ming_tea: p => ({
    raceDone: ['贏了阿強之後，車行的生意好到阿國師在抱怨。', '隔壁攤都在問你是不是我親表弟。當然是啊！'],
    shopOpen: ['小美的冬瓜檸檬你喝了沒？我一天三杯，阿國師說我會糖尿病。'],
    convoyDone: ['你去幫阿強車隊送便當？不錯嘛，做人留一線。', '小黑昨天牽車來修，還帶飲料來，說是謝你的。'],
    leopardDone: [`阿豹那天走的時候臉超臭，整個${p.town}都在笑。`, '現在連阿強都來車行泡茶了，你說誇不誇張。']
  }),
  xiaomei_betelnut: p => ({
    raceDone: ['聽說你贏了阿強？他昨天經過我這邊都不講話耶～', '現在客人都問我認不認識那個很快的外送員～'],
    shopOpen: ['今天賣了八十杯！我以前一天檳榔都沒賣這麼多～', '阿強車隊現在都來我這買飲料，還會排隊耶～', '你的終身半價我有記在牆上喔，不要客氣～'],
    convoyDone: ['阿強車隊的人最近變好客氣，還會說謝謝，好不習慣～', '廟會那天的便當是你送的喔？難怪沒有遲到～'],
    leopardDone: [`外地那群走了以後，${p.roads.crossC}安靜多了，謝謝你喔～`, '阿強說要請你吃飯，叫我一起去，你說我要不要去～']
  }),
  strong_race: p => ({
    convoyDone: ['便當那次……算我欠你的。再戰照樣不會放水喔。', '小黑說你騎得比他穩。我說廢話，他贏過我耶。'],
    leopardDone: [`阿豹車隊撤了，他自己還常來。${p.town}這條街是我們的。……好啦，你的。`, '下次外地的再來，我跟你一起上。']
  }),
  guoshi_wolf: () => ({
    convoyDone: ['阿強的人最近都牽車來我這修，你介紹的喔？', '野狼發得動了，等你有空來試。'],
    leopardDone: ['阿豹那台車我看過，改得亂七八糟，難怪輸你。', '野狼給你留著，鑰匙在阿明那。']
  }),
  crew_convoy: () => ({
    leopardDone: ['你跑贏阿豹那天，我們整隊在路邊看，喊到沒聲音。', '老大說以後車隊的貼紙也給你一張。']
  })
};

// Pause-menu line once every chapter has played: the next thing still open,
// so "main story done" never reads as "nothing left to do".
export function endgameHint(p, { arcStep = 0, localOpen = false } = {}) {
  if (arcStep <= 0) return '小美有事想拜託你，去攤子找她';
  if (arcStep < XIAOMEI_ARC_STEPS) return `小美的開店計畫還差 ${XIAOMEI_ARC_STEPS - arcStep} 趟`;
  const local = localOpen && countySpecial(p);
  if (local) return `${local.npcName}有一趟${p.city}的在地急件`;
  return '找阿強、阿豹再戰，或幫「小美的店」跑外送';
}

// The lines an NPC cycles through when passed, for where the story stands.
export function afterChatLines(questId, places, { raceDone = false, convoyDone = false, leopardDone = false, shopOpen = false } = {}) {
  const base = AFTER_CHATTER[questId]?.(places) || [];
  const later = LATER_CHATTER[questId]?.(places) || {};
  return [
    ...(shopOpen ? later.shopOpen || [] : []),
    ...(leopardDone ? later.leopardDone || [] : []),
    ...(convoyDone ? later.convoyDone || [] : []),
    ...(raceDone ? later.raceDone || [] : []),
    ...base
  ];
}

// Customer reviews by cargo and star tier; one is picked at random so a
// run of the same cargo doesn't repeat the same line.
export const CUSTOMER_REVIEWS = {
  5: {
    boba: ['天啊！珍奶一滴都沒灑！吸管直接插好太神啦！五星推爆！', '珍珠還熱熱Q Q的，封膜平到可以照鏡子，五星！', '這杯比我自己去買還完美，外送員是不是有練過？'],
    eggs: ['神級避震！十顆紅殼土雞蛋完好如初！今晚可以加菜了！', '蛋盒打開一顆都沒裂，你是騎氣墊船來的嗎？', '阿嬤說這個外送員可以嫁了，五星！'],
    shaved_ice: ['挫冰山完全沒塌！一口吃下去透心涼！外送車神無誤！', '煉乳還在山頂上，這速度太狂了！', '冰都沒化，我懷疑你車上有冷凍庫。'],
    fried_chicken: ['大雞排燙到拿不住！外皮酥脆卡滋卡滋！神速送達！', '咬下去還在噴汁，這一定是剛起鍋的！', '胡椒粉都沒受潮，專業！五星！'],
    beef_noodles: ['紅燒湯頭滾燙濃郁、麵條彈牙，五星吹捧！', '湯一滴沒灑，牛肉塊還在冒煙，太感動了。', '比在店裡吃還燙口，外送界的天花板！'],
    sweet_potato_balls: ['地瓜球圓滾滾一顆都沒壓扁！外酥內Q，五星好評！', '十二顆都還是球形，這是物理學奇蹟。', '還熱熱的，梅子粉一撒，完美！']
  },
  4: {
    boba: ['稍微有點晃出來，但珍珠還是很Q啦，給過！', '封膜有點凸，不過味道沒跑掉，謝謝！'],
    eggs: ['破了一兩顆，還好大部分都健在，騎士辛苦了～', '有一顆裂了，晚上拿來煎荷包蛋剛好。'],
    shaved_ice: ['融化了一點變成八寶甜湯，不過甜度剛剛好！', '冰山有點矮了一截，還是很消暑啦。'],
    fried_chicken: ['溫度稍微降了一點，但還是蠻香的，下次再騎快點！', '外皮沒那麼脆了，不過肉還是很嫩。'],
    beef_noodles: ['稍微灑了一點在塑膠袋底，但牛肉很大塊，吃得很過癮！', '湯有點少了，麵還是很好吃。'],
    sweet_potato_balls: ['壓扁了兩三顆，不過還是很酥脆，很香！', '有幾顆變成地瓜餅，味道還是對的。']
  },
  1: {
    boba: ['封膜直接爆開噴滿袋！整杯珍奶只剩半杯！差評！', '袋子裡都是奶茶，我是要用吸管吸袋子嗎？'],
    eggs: ['整袋蛋液蛋花湯！給一星退錢！', '十顆蛋剩兩顆，你是騎過工地嗎？'],
    shaved_ice: ['挫冰融成洗碗水！你是騎去環島順便送的嗎？！', '送來的是八寶甜湯，不是挫冰！'],
    fried_chicken: ['雞排冷掉外皮像泡水抹布！完全不酥脆了啦！', '雞排跟我的心一樣冷。一星。'],
    beef_noodles: ['湯全灑光了只剩一團發脹的麵糰！一星退錢！', '這是牛肉乾拌麵吧？湯呢？'],
    sweet_potato_balls: ['整包被壓成地瓜泥餅乾！根本不是地瓜球了！大差評！', '地瓜球變地瓜磚，我要客訴！']
  },
  fallback: { 5: '活著送到就是五星好評！太神啦！', 4: '送得很快，路況辛苦了！四星好評！', 1: '路上都在狂飆超速，東西都撞爛了！一星負評！' }
};

// A full cup with a battered seal: the review is about the lid, not about spilling.
export const BATTERED_SEAL_REVIEWS = [
  '封膜有點凸，不過味道沒跑掉，謝謝！',
  '一滴都沒少，可是封膜皺成這樣，路上是摔過車嗎？',
  '茶是滿的啦，但封膜凹一個洞，我插吸管都會怕。'
];

// Four-star reviews for cargo that arrived whole but late: they name what really cost the star.
export const SOFT_NOODLE_REVIEWS = [
  '湯都沒灑，讚啦，只是麵泡到有點軟了。',
  '一滴湯都沒少，可是麵已經吸飽湯變胖了，下次騎快一點。',
  '牛肉很嫩、湯也滿，就是麵糊掉了有點可惜。'
];
export const SOFT_BALL_REVIEWS = [
  '顆顆都圓滾滾的，可惜放太久不脆了。',
  '一顆都沒扁，但是皮軟掉了，地瓜球要趁熱啦。',
  '沒壓到很厲害，只是送到已經不酥了，下次快一點。'
];
const REASON_REVIEWS = { seal: BATTERED_SEAL_REVIEWS, noodles: SOFT_NOODLE_REVIEWS, crisp: SOFT_BALL_REVIEWS };

export function customerReview(cargoId, stars, rng = Math.random, why = null) {
  if (REASON_REVIEWS[why]) return pick(REASON_REVIEWS[why], rng);
  const tier = stars >= 5 ? 5 : stars >= 3 ? 4 : 1;
  const lines = CUSTOMER_REVIEWS[tier][cargoId];
  return lines ? pick(lines, rng) : CUSTOMER_REVIEWS.fallback[tier];
}

// Taxi fare endings, picked at random.
export const TAXI_LINES = {
  win: ['讚啦！開得有夠快，五星好評給你！', '運將你以前是開賽車的吧？', '準時到了！零錢不用找了！'],
  fail: ['厚！開這麼慢，下次不坐你的車了啦！', '我用走的都比較快啦！', '遲到了啦，車資給你基本的就好。']
};

// Ming's one-off texts about how the shift is going. Each plays once per
// session, as a subtitle when the next ride starts (never over a dialog).
// Finishing every county's own quest: Ming's red envelope.
export const LOCALS_ALL_REWARD = 3000;
// Ming's one-off for how many county quests are done (of `total`), else null.
export function localsReaction(done, total) {
  if (total > 0 && done >= total) return 'locals_all';
  if (total >= 2 && done >= Math.ceil(total / 2)) return 'locals_half';
  return null;
}
export const MING_REACTIONS = p => ({
  rival_win: '剛剛那單從阿強車隊手上搶回來？幹得好！',
  rival_win_after: '阿強車隊又被你搶一單，他們快哭了啦。',
  rival_win_allied: '阿強車隊現在是用搶單在跟你打招呼啦，贏了記得請他們飲料。',
  rival_lost: '被阿強車隊搶走喔？他們都抄小巷，下次你也鑽一下！',
  rival_lost_allied: '輸給阿強車隊一單？沒關係啦，現在是自己人，下次贏回來就好。',
  five_star_3: '連三單五星！平台都在問這個外送員是誰了。',
  one_star: '客人給一星？貨要顧好啦，過彎跟壓坑都慢一點。',
  cargo_fail: '貨壞了沒差啦，表哥以前也摔過，再接一單！',
  orders_10: `十單了！今天油錢穩了，收工來${p.town}車行吃宵夜。`,
  orders_25: `二十五單？！${p.town}的阿伯阿姨都認得你的車了。`,
  // The counties' own quests: halfway round the island, then all of them.
  favor_first: '聽說你開始幫街坊跑腿了？很好。在這裡混，人情比小費值錢。',
  favor_twice: `阿嬤的孫子、伴郎、廟公、里長……${p.town}每個人的後續你都跟到了。你不是外送員，你是這條街的連續劇。`,
  favor_all: `${p.town}的街坊你都幫過一輪了。以後你車拋錨在路邊，會有十個人出來幫你推。`,
  locals_half: '四個縣市的在地人都認識你了？表哥我活到現在也才認識兩個。繼續跑，把全台跑完！',
  locals_all: `八個縣市的在地任務全跑完了！我在車行牆上掛了一張全台地圖，每個縣市都插了你的旗。這 $${LOCALS_ALL_REWARD} 是表哥包的紅包。`,
  // Xiaomei's side story: Ming is the last to know.
  xiaomei_arc_open: { who: '小美（LINE）', text: '聽說你贏了阿強～有空來攤子找我一下，有件事想拜託你。先不要跟阿明說喔。' },
  xiaomei_arc_2: '欸表弟，小美最近神神秘秘的，還跑去看店面？你是不是知道什麼。……算了，你不講我也不問。',
  xiaomei_arc_3: `小美開店了都沒跟我講！開幕花籃我已經叫了。你幫她保密到現在，很夠意思。以後車行的飲料都叫她的。`,
  // First time the weather turns during a session.
  rain: '下雨了！雨衣在車廂裡。煞車提早按，斑馬線跟水溝蓋不要壓。',
  typhoon: `颱風天還在跑？！注意招牌跟路樹，真的不行就回${p.town}車行躲一下。`,
  night: '半夜單價比較高，但是酒駕的也多，綠燈也要多看一眼再過。',
  // Before the story race, Ah-Qiang himself calls after a 搶單 order: the
  // player hears the rival before Ming names him.
  qiang_taunt_win: { who: '陌生來電', text: `喂，你就是阿明的表弟？我的人說單被你搶了。${p.town}這條街是誰的，你很快就會知道。` },
  qiang_taunt_lost: { who: '陌生來電', text: `哈，聽說你的單被我的人送走了？在${p.town}跑外送，先打聽一下過彎王是誰啦。` }
});

// Ming's text when a saved story is picked up again in a new session.
export const RESUME_LINE = objective => (objective
  ? `表弟，回來啦！上次講到哪……對，${objective}。`
  : '表弟，回來啦！今天也衝一波！');

// Ah-Qiang's call that follows Ming's text about a 搶單 order (pre-race only).
export function tauntFor(reaction, raceDone) {
  if (raceDone) return null;
  return { rival_win: 'qiang_taunt_win', rival_lost: 'qiang_taunt_lost' }[reaction] || null;
}

// Which one-off weather text fits a TimeWeatherSystem mode.
export function weatherReaction(mode) {
  if (!mode) return null;
  if (mode.typhoon) return 'typhoon';
  if (mode.rain) return 'rain';
  if (mode.night) return 'night';
  return null;
}

// Which reaction (if any) an order result or a failed order earns.
export function reactionFor(event, s) {
  if (event === 'order') {
    if (s.orderType === 'rival') return s.allied ? 'rival_win_allied' : s.raceDone ? 'rival_win_after' : 'rival_win';
    if (s.fiveStarRun >= 3) return 'five_star_3';
    if (s.stars <= 1) return 'one_star';
    if (s.ordersDone >= 25) return 'orders_25';
    if (s.ordersDone >= 10) return 'orders_10';
    return null;
  }
  if (event === 'fail') return s.reason !== RIVAL_LINES.lost ? 'cargo_fail' : s.allied ? 'rival_lost_allied' : 'rival_lost';
  return null;
}

// Ah-Qiang never stays beaten: after the story race he offers rematches,
// each one with a shorter clock (see rematchClock).
export const REMATCH_REWARD = 800;
export function rematchClock(round) {
  return Math.max(34, 50 - round * 4);
}
// Where Ah-Qiang is during the race. He rides the clock: he leaves his corner,
// holds the northbound lane and reaches the finish exactly as time runs out,
// so being ahead of him on the road means being ahead of the clock.
export function racePacerPos(start, target, frac) {
  const t = Math.min(1, Math.max(0, frac));
  // He keeps to the right of his direction: +x going north, -x going south.
  const lane = target.x + (target.z < start.z ? 3 : -3);
  const merge = Math.min(1, t / 0.06); // pulls out of his corner in the first few seconds
  return { x: start.x + (lane - start.x) * merge, z: start.z + (target.z - start.z) * t };
}

export const REMATCH = (p, round) => {
  const secs = Math.round(rematchClock(round) * (p.timeScale?.strong_race || 1));
  const wins = ['……又輸了？我回去調一下化油器。', '你到底是人還是機車？', '好啦好啦，你是老大，我服了。下次再來！'];
  return {
    dialogue: round === 1
      ? `「上次是我讓你的啦！再一場，這次 ${secs} 秒內衝到${p.roads.northGate}，敢不敢？」`
      : `「第 ${round + 1} 場了，我整個車隊都在看。${secs} 秒內到${p.roads.northGate}，輸的人洗全隊的車！」`,
    voice: `再一場！${secs} 秒！`,
    win: wins[Math.min(round - 1, wins.length - 1)],
    fail: '哈！終於贏你一次！今天宵夜你請！',
    rewardText: `現金 $${REMATCH_REWARD} ＋ 阿強車隊的面子`,
    timeLimit: rematchClock(round)
  };
};

// A-Bao keeps his word (his crew stays away) but comes back alone for
// rematches down the same southbound road, each on a shorter clock. He goes
// from sore loser to a rival who respects the town.
export const LEOPARD_REMATCH_REWARD = 1200;
export function leopardClock(round) {
  return Math.max(44, 60 - round * 4);
}
export const LEOPARD_REMATCH = (p, round) => {
  const secs = Math.round(leopardClock(round) * (p.timeScale?.leopard_race || 1));
  const south = way(p, 'leopard_race', '南');
  const asks = [
    `「我說車隊不踏進${p.town}，沒說我自己不來。一個人，不算違約。再一場，一樣往${south}衝過${p.roads.crossS}，這次 ${secs} 秒。」`,
    `「我回海線練了一個禮拜，每天跑到輪胎冒煙。${secs} 秒，往${south}到底。這次我有帶便當，輸了請你。」`,
    `「老實講，我現在來${p.town}不是為了贏。是跟你跑過之後，別的地方都太無聊。${secs} 秒，來不來？」`,
    `「又是我。阿強說我比他還常來，叫我乾脆入隊。${secs} 秒，老路線，輸的請整條街喝飲料。」`
  ];
  const wins = [
    '……又輸。好，我記住這條路了，下次不一樣。',
    `便當拿去。${p.town}的路我越跑越熟，你等著。`,
    '哈，還是追不到。沒關係，我下禮拜還來。',
    '飲料我請。……欸，你們車隊還缺人嗎？我是問問而已。'
  ];
  const i = Math.min(round - 1, asks.length - 1);
  return {
    dialogue: asks[i],
    voice: `再一場！${secs} 秒，往${south}到底！`,
    win: wins[i],
    fail: `贏了！……等一下，這樣才贏你一場而已。再來！`,
    rewardText: `現金 $${LEOPARD_REMATCH_REWARD} ＋ 海線閃電的尊敬`,
    timeLimit: leopardClock(round)
  };
};

// Xiaomei's stand keeps sending small runs to Ming's shop after her quest.
export const XIAOMEI_RUN_REWARD = 500;
export const XIAOMEI_RUN = (p, round, shopOpen = false) => {
  // Once her shop is open the runs are her own drinks.
  const runs = shopOpen ? [
    { who: '阿國師', what: '兩杯冬瓜檸檬去冰', why: '他說喝了這個扳手都變輕' },
    { who: '表哥阿明', what: '一杯招牌冬瓜檸檬', why: '他說要掛在車行牆上當招牌，先讓他喝一杯' },
    { who: '車行學徒小胖', what: '三杯全糖冬瓜檸檬', why: '他現在是我的頭號常客' }
  ] : [
    { who: '阿國師', what: '兩瓶結冰保力達', why: '他說今天要修到半夜' },
    { who: '表哥阿明', what: '一袋鹹酥雞', why: '他忙到忘記吃晚餐' },
    { who: '車行學徒小胖', what: '三杯全糖綠茶', why: '他第一天上班，請他喝的' }
  ];
  const r = runs[(round - 1) % runs.length];
  return {
    dialogue: shopOpen
      ? `「「小美的店」外送～幫我把${r.what}送去阿明車行給${r.who}，${r.why}。${secs(p, 'xiaomei_betelnut', 60)} 秒內到喔，老闆娘親自拜託～」`
      : `「又要麻煩你了～幫我把${r.what}送去阿明車行給${r.who}，${r.why}。${secs(p, 'xiaomei_betelnut', 60)} 秒內到喔，小費照算～」`,
    voice: `${r.what}送去給${r.who}喔～`,
    win: `${r.who}說謝謝～你真的很可靠耶！`,
    fail: '沒關係啦，飲料我再重裝一份，等等再來～',
    rewardText: `現金 $${XIAOMEI_RUN_REWARD}`,
    cargo: r.what,
    target: `阿明車行・${r.who}`,
    timeLimit: 60
  };
};

// Xiaomei's own story, told through her stand once the street race is won:
// she wants out of the betel nut booth and into a drink shop of her own.
// Three runs, each to a different corner of town (`to` is a spot key that
// TaiwanSandboxSystem maps to a position). After the last one she owns the shop.
export const XIAOMEI_ARC_STEPS = 3;
export const XIAOMEI_ARC = (p, step) => [
  {
    to: 'market',
    cargo: '六杯冬瓜檸檬試喝',
    dialogue: `「跟你講一個秘密，不要跟阿明說喔。我不想站一輩子檳榔攤，我自己調了一款冬瓜檸檬，想開手搖店。幫我把這六杯試喝送去${p.roads.market}，給賣雞排的阿姨喝喝看，她嘴巴最刁。${secs(p, 'xiaomei_betelnut', 75)} 秒內到，冰塊融了就不準了～」`,
    voice: '試喝幫我送去給雞排阿姨，不要跟阿明說喔～',
    win: '阿姨說可以賣！還說要放在她攤子上寄賣～我、我真的可以耶！',
    fail: '冰塊都融了，味道會跑掉啦。回來找我，我重搖六杯～',
    target: `${p.roads.market} / ${p.roads.crossC}路口・雞排攤`,
    rewardText: '現金 $1200 ＋ 小美的秘密',
    rewardMoney: 1200,
    timeLimit: 75
  },
  {
    to: 'finance',
    cargo: '存了三年的押金信封',
    dialogue: `「${p.roads.finance}有一間小店面在招租！可是房東說今天連鎖店的人也要來看。這是我存了三年的押金，${secs(p, 'xiaomei_betelnut', 65)} 秒內幫我送到${p.roads.finance}跟${p.roads.crossN}路口交給房東，拜託拜託，我顧攤走不開～」`,
    voice: '押金幫我送給房東，拜託了～',
    win: '房東收了！他說連鎖店的人晚你兩分鐘到。店面是我的了～',
    fail: '房東說他再等我一下下……回來找我，再衝一次好不好～',
    target: `${p.roads.finance} / ${p.roads.crossN}路口・招租店面`,
    rewardText: '現金 $1500 ＋ 店面鑰匙有你一份功勞',
    rewardMoney: 1500,
    timeLimit: 65
  },
  {
    to: 'oldStreet',
    cargo: '「小美的店」開幕第一單三十杯',
    dialogue: `「今天開幕！第一張單就是三十杯，${p.roads.oldStreet}的老師傅訂的，他說要請整條街喝。${secs(p, 'xiaomei_betelnut', 70)} 秒內送到${p.roads.oldStreet}跟${p.roads.crossN}路口，這是「小美的店」的第一單，一定要你送～」`,
    voice: '開幕第一單，一定要你送～',
    win: '第一單五星！老師傅說整條街都要再訂。謝謝你，沒有你我還站在路邊～',
    fail: '老師傅說他不急，慢慢來。回來找我，我重搖一批～',
    target: `${p.roads.oldStreet} / ${p.roads.crossN}路口・老師傅`,
    rewardText: '現金 $2000 ＋ 「小美的店」終身半價',
    rewardMoney: 2000,
    timeLimit: 70
  }
][step] || null;

// Who Xiaomei is on her dialog and subtitles, before and after her shop opens.
export const xiaomeiIdentity = (p, shopOpen) => shopOpen
  ? { npcName: '手搖店老闆小美', npcTitle: `${p.town}「小美的店」` }
  : { npcName: '檳榔西施小美', npcTitle: `${p.town}雙子星檳榔攤` };

// Ming's riding tip for each county, said once the first time you ride there.
export const COUNTY_TIPS = {
  TAIPEI: '台北尖峰時間雷達常常亂飄，看不懂就看路牌啦。',
  HSINCHU: '新竹風很大，側風來的時候車身往風那邊壓一點。',
  TAICHUNG: '台中路上豪車多，不要亂按喇叭，惹不起。',
  TAINAN: '台南的飲料都全糖，杯子很重，過彎要慢一點才不會灑。',
  KAOHSIUNG: '高雄可以兩段式左轉，輕軌軌道很滑，壓過去不要煞車。',
  KEELUNG: '基隆又在下雨了，煞車距離要抓兩倍，標線很滑！',
  YILAN: '宜蘭路邊都是拍照的，過彎壓漂亮一點，說不定會上粉專。',
  HUALIEN: '花蓮路長車少，砂石車很多，跟它保持距離啦。'
};

// Lines said while a quest run is under way, so the ride isn't silent between
// the briefing and the finish: one about halfway, one near the end, and one
// if the clock is nearly out. `again` is the set for rematches / repeat runs.
export const RUN_CHATTER = {
  ming_tea: p => ({
    speaker: '表哥阿明（電話）',
    mid: `過${p.roads.crossC}了沒？客人已經站在樓下等了！`,
    near: `${p.roads.crossS}路口就在前面，茶葉箱不要摔到喔！`,
    hurry: '剩沒幾秒了！油門催下去啦表弟！'
  }),
  xiaomei_betelnut: () => ({
    speaker: '小美（LINE）',
    mid: '騎到哪了～阿國師一直在問他的檳榔。',
    near: '前面就是阿明車行了，招牌很大不會錯過～',
    hurry: '快一點啦～阿國師餓到在啃扳手了！',
    again: {
      mid: '袋子不要晃太大力喔～',
      near: '快到了齁？幫我跟車行的人說聲辛苦了～',
      hurry: '再不到我要被客訴了啦～'
    },
    arc: [
      { mid: '杯子要放平喔，那是我試了四十幾次才調出來的～', near: '看到雞排攤了嗎？阿姨很兇，但人很好～', hurry: '冰塊要融了啦～融了阿姨會說太淡！' },
      { mid: '信封有收好齁？那是我三年的檳榔錢耶～', near: '房東穿夾腳拖、拿一大串鑰匙的那個就是～', hurry: '快啦快啦，連鎖店的人已經在路上了！' },
      { mid: '三十杯很重齁？過彎慢一點，灑了我會哭～', near: '老師傅重聽，到了要喊大聲一點～', hurry: '開幕第一單不能遲到啦～' }
    ]
  }),
  guoshi_wolf: p => ({
    speaker: '黑手阿國師（電話）',
    mid: '過彎不要壓太低，化油器會漏油。',
    near: `看到${p.roads.oldStreet}的招牌了吧？老師傅重聽，叫他要大聲。`,
    hurry: '快啦快啦，鐵門要拉下來了！'
  }),
  crew_convoy: p => ({
    speaker: `${p.pass}過彎王阿強（電話）`,
    mid: '便當不要傾斜，滷蛋會滾出來。我是說真的。',
    near: `${p.roads.riverside}快到了。……謝啦。這句我只說一次。`,
    hurry: '快沒時間了！你不是贏過我嗎？拿出來啊！'
  }),
  leopard_race: p => ({
    mid: `才過${p.roads.crossN}而已，後照鏡裡看得到我吧？`,
    near: '怎麼可能……那台是送外送的車耶！',
    hurry: '時間要到了！回去多送幾年珍奶再來！',
    again: {
      mid: `${p.roads.crossC}這個路口我練過了，這次不會讓你！`,
      near: '又是這段……你最後這段到底怎麼騎的！',
      hurry: '時間快到了！這次便當是我的了！'
    }
  }),
  strong_race: p => ({
    mid: `過了${p.roads.crossC}又怎樣，後面還有${p.roads.crossN}！`,
    near: `可惡……${p.roads.northGate}就在前面了！`,
    hurry: '時間快到了！大腸包小腸我要加蒜喔！',
    again: {
      mid: '這次我換了新輪胎，你甩不掉我的！',
      near: '不可能……怎麼又被你拉開了！',
      hurry: '哈哈，快沒時間了，洗車的水桶我幫你準備好了！'
    }
  })
};

// Which line is due: progress is 0..1 of the way there, `said` the stages
// already spoken on this run. A late runner gets the hurry line instead of
// the halfway one, never both on top of each other.
export function runChatterStage(progress, secsLeft, said) {
  if (secsLeft <= 12 && progress < 0.8) return said.has('hurry') ? null : 'hurry';
  if (progress >= 0.75) return said.has('near') ? null : 'near';
  if (progress >= 0.45 && !said.has('mid') && !said.has('hurry')) return 'mid';
  return null;
}

export function runChatterLine(quest, places, stage) {
  // The county's own quest carries its lines with it.
  const c = quest.chatter || RUN_CHATTER[quest.id]?.(places);
  if (!c) return null;
  const set = quest.arcRun && c.arc?.[quest.arcStep || 0] ? c.arc[quest.arcStep || 0] : quest.rematchRound && c.again ? c.again : c;
  return set[stage] ? { speaker: c.speaker || quest.npcName, text: set[stage] } : null;
}

// Ming's route tip after a quest has been failed twice (and every second
// failure after that), so a stuck player gets something concrete to try.
export const QUEST_HINTS = {
  ming_tea: p => `表弟，一路直走${p.roads.main}就好，不用轉彎。氮氣留到最後一段再開。`,
  xiaomei_betelnut: p => `車行就在${p.roads.main}上、${p.roads.crossN}前面一點，直直往北騎，不要繞路。`,
  strong_race: p => `跟阿強比不要跟在車後面，走中間；氮氣留給${p.roads.crossN}之後那段直線。`,
  guoshi_wolf: p => `先沿${p.roads.main}往南衝到${p.roads.crossS}再右轉，比鑽小巷快。`,
  leopard_race: p => `往${way(p, 'leopard_race', '南')}那段${p.roads.crossC}路口車最多，提早切到沒車的車道；氮氣留給過${p.roads.crossS}的最後一段。`,
  crew_convoy: p => `從${p.roads.crossC}往西直走到底，到${p.roads.riverside}再右轉往北，那條路最寬。`
};
// The avenue's turn-by-turn tips do not hold on a real district.
export const REAL_HINTS = {
  race: '比賽不要跟在對手車後面；路口車多就提早換車道，氮氣留給最後一段直線。',
  run: '照地上的導航箭頭走大路，不要鑽小巷；氮氣留到最後一段直線再開。'
};
export function questHint(questId, places, fails, quest = null) {
  if (fails < 2 || fails % 2 || quest?.arcRun) return null;
  if (places.real) return QUEST_HINTS[questId] ? (quest?.race ? REAL_HINTS.race : REAL_HINTS.run) : null;
  return QUEST_HINTS[questId]?.(places) || null;
}

// The people behind the counters of the walk-in stores. Each has a name for
// the county, a few greetings, greetings for where the story stands and for
// the weather, a thank-you after a purchase and a line for an empty wallet.
// `clerk` is who the subtitle is from.
export const STORE_TALK = {
  seven_eleven: p => ({
    name: `7-11 ${p.town}門市`,
    clerk: '超商店員小安',
    greetings: ['「叮咚～歡迎光臨！今天想來點什麼補給？」', '「歡迎光臨～結冰水剛補貨，冰到會黏手喔。」', '「又是你！外送員是我們的 VIP，自己拿不用客氣。」'],
    raceDone: ['「欸你是不是贏阿強的那個？我大夜班都聽客人在講！」'],
    convoyDone: ['「阿強車隊的人剛剛來買咖啡，說要請你一杯，我先記帳喔。」'],
    leopardDone: [`「${p.town}最快的外送員來了！可以合照嗎？店長說要貼在門口。」`],
    shopOpen: ['「小美的店開幕了你知道嗎？我們店長很緊張，說飲料櫃要重排。」'],
    rain: ['「外面雨好大，輕便雨衣在門口，騎車小心喔。」'],
    night: ['「這麼晚還在跑單？辛苦了，關東煮剛換湯。」'],
    thanks: ['謝謝光臨～路上小心！', '發票要載具嗎？……啊你已經走了。', '集點貼紙幫你留著喔！'],
    broke: '沒關係啦，多跑兩單再來，我幫你留一瓶。',
    // Walk-in shop only: said while the player wanders the aisles, and at the door.
    idle: ['「泡麵第二件六折喔，外送員都囤那個。」', '「冷氣很涼齁？很多外送員進來躲太陽，我都裝沒看到。」', '「茶葉蛋剛滷好，整間店都是那個味道。」', '「要借廁所在最裡面，記得鎖門。」'],
    idleRain: ['「地板濕濕的走慢一點，我剛拖過又被踩濕了。」'],
    idleNight: ['「大夜班只有我一個，你來我比較不會想睡。」'],
    idleFamous: [`「剛剛有客人問那個很快的外送員是不是常來，我說是我們${p.town}門市的常客。」`],
    byeBought: ['「謝謝光臨～騎車小心！」', '「下次來集點可以換杯子喔，掰掰～」'],
    byeEmpty: ['「沒買也沒關係，吹冷氣免錢～」', '「慢走喔，下次新品到再來逛～」']
  }),
  yonghe_breakfast: p => ({
    name: `${p.town}豆漿大王`,
    clerk: '豆漿店阿姨',
    greetings: ['「早喔！今天要吃蛋餅、熱狗還是燒餅油條？」', '「帥哥內用還外帶？大冰奶今天特別濃喔！」', '「又來啦！老樣子齁？阿姨記得你。」'],
    raceDone: ['「聽說你騎車贏了阿強？阿姨蛋餅多送你一顆蛋！……下次啦。」'],
    convoyDone: ['「阿強那群囝仔最近變乖了，來吃早餐還會自己收盤子。」'],
    leopardDone: ['「外地來的那群走了喔？他們上次點二十份還嫌慢，走了好。」'],
    shopOpen: ['「小美開飲料店了捏！阿姨的大冰奶還是不會輸啦。」'],
    rain: ['「落雨天騎車卡慢欸！喝杯熱豆漿再走啦。」'],
    night: ['「阿姨這裡開到天亮，餓了隨時來。」'],
    thanks: ['慢慢騎喔！', '大冰奶喝了不要騎太遠，阿姨是說真的。', '吃飽才有力氣跑單啦！'],
    broke: '錢不夠喔？沒要緊，下次再來，阿姨不會跑。'
  }),
  betelnut_stand: (p, { shopOpen = false } = {}) => shopOpen ? ({
    name: `「小美的店」${p.town}本店`,
    clerk: '手搖店老闆小美',
    greetings: ['「歡迎光臨小美的店～你來當然是終身半價啦！……系統還沒改好，先照舊喔。」', '「舊攤子的東西我捨不得丟，檳榔跟紅牛照賣～」'],
    rain: ['「下雨天生意比較淡，剛好陪你聊天～」'],
    night: ['「晚上霓虹燈亮起來，我的招牌比以前還閃喔～」'],
    thanks: ['謝謝老主顧～', '騎慢一點喔，老闆娘會擔心～'],
    broke: '沒關係啦，先欠著，反正你跑不掉～'
  }) : ({
    name: `雙子星檳榔${p.town}旗艦攤`,
    clerk: '檳榔西施小美',
    greetings: ['「欸～又來捧場啦？今天算你便宜一點～」', '「今天要提神還是要消災？警察在追的話買這包～」'],
    raceDone: ['「贏了阿強還來跟我買紅牛，你是還想再贏幾次～」'],
    convoyDone: ['「阿強車隊現在都說你是自己人，檳榔錢他們搶著幫你出耶～」'],
    rain: ['「雨這麼大還跑單喔？攤子裡躲一下啦～」'],
    night: ['「晚上霓虹燈一開，整條路我最亮～」'],
    thanks: ['謝謝捧場～', '騎車不要邊吃喔～'],
    broke: '錢不夠喔？下次啦，我又不會跑掉～'
  }),
  ximen_wardrobe: p => ({
    name: `${p.town}潮流選物服飾店`,
    clerk: '服飾店店長阿 Ken',
    greetings: ['「欸！老闆！我們店新進了今年最頂的街頭行頭與神裝！快來試穿！」', '「外送員也要有型啦，客人看到帥的小費都多給。」'],
    raceDone: ['「贏阿強那天你穿哪一套？我要進同款，一定賣爆。」'],
    leopardDone: [`「現在${p.town}的小朋友都在學你穿，你是我們的活招牌。」`],
    rain: ['「下雨天別穿白的，會透。這是專業建議。」'],
    night: ['「晚上穿螢光的啦，帥又安全。」'],
    thanks: ['這套有帥！', '穿出去記得說是我們店的！'],
    broke: '試穿不用錢啦，放心穿。'
  }),
  night_market_games: p => ({
    name: `${p.roads.market.replace(/大道$/, '')}香腸十八仔＆氣球攤`,
    clerk: '香腸伯',
    greetings: ['「來喔來喔！十八啦賭香腸！擲贏香腸伯彩金三倍奉還，還有射氣球神射手挑戰！」', '「少年欸，今天手氣怎樣？骰子幫你擦亮了。」'],
    raceDone: ['「你賽車贏阿強，骰子不一定贏我喔，來！」'],
    convoyDone: ['「廟會那天的便當有我一份，謝啦。今天香腸算你便宜……沒有啦，一樣。」'],
    rain: ['「落雨天沒人客，陪阿伯擲兩把啦。」'],
    night: ['「夜市就是越晚越熱鬧，來，下好離手！」'],
    thanks: ['再來啊！', '贏了不要跑，輸了更不要跑！'],
    broke: '沒錢不要賭啦，阿伯是為你好。'
  })
};

// What the store shows when the player walks in: a line for the latest story
// news or the weather about half the time, otherwise one of the regulars.
export function storeTalk(storeId, places, flags = {}) {
  return STORE_TALK[storeId]?.(places, flags) || null;
}
export function storeGreeting(storeId, places, { raceDone = false, convoyDone = false, leopardDone = false, shopOpen = false, rain = false, night = false } = {}, rng = Math.random) {
  const t = storeTalk(storeId, places, { shopOpen });
  if (!t) return null;
  const news = (shopOpen && t.shopOpen) || (leopardDone && t.leopardDone) || (convoyDone && t.convoyDone) || (raceDone && t.raceDone) || [];
  const sky = (rain && t.rain) || (night && t.night) || [];
  const special = [...news, ...sky];
  return special.length && rng() < 0.55 ? pick(special, rng) : pick(t.greetings, rng);
}

// Lines for the walk-in shop's counter panel: `clerk：「…」`.
// kind: 'greet' on the way in, 'thanks' / 'broke' at the till,
// 'idle' while browsing, 'bye' at the door (bought or not).
export function shopLine(storeId, places, flags = {}, kind = 'greet', { bought = false } = {}, rng = Math.random) {
  const t = storeTalk(storeId, places, flags);
  if (!t) return null;
  const quote = s => (s.startsWith('「') ? s : `「${s}」`);
  let text = null;
  if (kind === 'greet') text = storeGreeting(storeId, places, flags, rng);
  else if (kind === 'thanks') text = pick(t.thanks, rng);
  else if (kind === 'broke') text = t.broke;
  else if (kind === 'idle') {
    const pool = [...(flags.rain ? t.idleRain || [] : []), ...(flags.night ? t.idleNight || [] : []), ...(flags.raceDone ? t.idleFamous || [] : []), ...(t.idle || [])];
    text = pool.length ? pick(pool, rng) : null;
  } else if (kind === 'bye') {
    const pool = (bought ? t.byeBought : t.byeEmpty) || [];
    text = pool.length ? pick(pool, rng) : null;
  }
  return text ? { who: t.clerk, text: quote(text), line: `${t.clerk}：${quote(text)}` } : null;
}

// --- One quest of its own per county ---
// The main story is the same in every county under local names; this one
// quest (id `county_special`) is different in each: a local person with a
// local errand. Every county has one; a county without an entry would have none.
// Same spot and route everywhere; `secs` is the clock on the original avenue.
export const COUNTY_SPECIAL_REWARD = 1600;
export const COUNTY_SPECIALS = {
  TAIPEI: p => ({
    avatar: '🎤',
    npcName: '紅包場歌后麗卿姐',
    npcTitle: `${p.town}紅包場・駐唱三十年`,
    cargo: '亮片禮服與一疊紅包袋',
    dialogue: `「少年欸，你是阿明的表弟齁？阿姨今晚在${p.roads.market}的舞台有一場，禮服卻忘在這裡。${secs(p, 'county_special', 75)} 秒內送到${p.roads.market}跟${p.roads.crossS}路口，亮片不要壓到，壓到就不閃了。」`,
    voice: '禮服幫阿姨送去舞台，亮片不要壓到！',
    win: '趕上了！阿姨今晚第一首歌點給你，〈愛拚才會贏〉。',
    fail: '主持人先幫我撐場了啦。回來找我，再送一次，阿姨等你。',
    target: `${p.roads.market} / ${p.roads.crossS}路口・紅包場舞台`,
    chatter: { speaker: '麗卿姐（電話）', mid: '到哪了？台下阿伯們已經在喊安可了，我都還沒唱！', near: '看到舞台的燈了吧？從後台進來！', hurry: '快啦快啦，前奏已經下了！' },
    after: ['昨天那場紅包收到手軟，你有功勞。', `${p.town}以前比現在還熱鬧，阿姨唱給你聽。`, '少年欸，騎車不要趕，歌可以等人，命不能。'],
    ming: '麗卿姐是我媽那一輩的偶像耶！她有沒有給你簽名？幫我要一張。'
  }),
  TAINAN: p => ({
    avatar: '🍲',
    npcName: '牛肉湯頭家阿財伯',
    npcTitle: `${p.town}溫體牛肉湯・凌晨四點開賣`,
    cargo: '現沖溫體牛肉湯六碗',
    dialogue: `「你就是阿明的表弟喔？牛肉湯是滾湯沖生肉，一沖下去就開始熟，過頭就柴掉。${secs(p, 'county_special', 75)} 秒內送到${p.roads.market}跟${p.roads.crossS}路口，客人是三十年的老主顧，嘴很刁。湯不能灑，肉不能老！」`,
    voice: '湯不能灑，肉不能老，緊去！',
    win: '客人說肉剛剛好，還是粉紅色的。少年欸，以後來我這吃免錢。',
    fail: '肉老掉了啦，那碗我自己吃。回來，我重沖一份給你送。',
    target: `${p.roads.market} / ${p.roads.crossS}路口・老主顧`,
    chatter: { speaker: '阿財伯（電話）', mid: '湯有蓋好嗎？過彎慢慢來，湯面要平。', near: '客人站在路口等了，穿藍白拖那個。', hurry: '緊啦！再慢肉就變牛肉乾了！' },
    after: ['透早四點來，我請你吃頭一碗。', `${p.city}人吃早餐是認真的，你慢慢就知道。`, '你那台車避震不錯，湯都沒灑。'],
    ming: '阿財伯的牛肉湯要排一個小時耶，他說你可以免費吃？！帶我去啦。'
  }),
  TAICHUNG: p => ({
    avatar: '🧋',
    npcName: '泡沫紅茶店二代小老闆阿哲',
    npcTitle: `${p.town}老字號泡沫紅茶店`,
    cargo: '一整桶現搖泡沫紅茶',
    dialogue: `「你是車行阿明的表弟對不對？我爸說泡沫紅茶的泡沫只能撐一分多鐘，消掉就只是紅茶。${p.roads.market}那邊的同學會訂了一整桶，${secs(p, 'county_special', 75)} 秒內送到${p.roads.market}跟${p.roads.crossS}路口，泡沫還在才算數！」`,
    voice: '泡沫消掉之前送到，拜託了！',
    win: '同學會的人說泡沫還很厚！我爸終於肯讓我接外送單了。',
    fail: '泡沫都消了……我爸說這樣不能出。回來，我重搖一桶。',
    target: `${p.roads.market} / ${p.roads.crossS}路口・同學會`,
    chatter: { speaker: '小老闆阿哲（電話）', mid: '桶子要直的！歪掉泡沫會從蓋子擠出來！', near: '看到穿制服合照的那群了嗎？就是他們！', hurry: '快啊，泡沫在消了，我爸在旁邊看錶！' },
    after: ['我爸說你可以掛名我們店的指定外送員。', `${p.city}人喝飲料很認真，甜度冰塊都有學問。`, '下次來，我搖一杯招牌的請你。'],
    ming: '泡沫紅茶你也送得到？那家老闆很龜毛耶。幫我帶一杯大杯的回來。'
  }),
  KAOHSIUNG: p => ({
    avatar: '⚓',
    npcName: '船務行老闆娘寶珠姐',
    npcTitle: `${p.town}船務行・專辦報關`,
    cargo: '一袋要蓋章的報關文件',
    dialogue: `「你就是阿明的表弟喔？來得正好。船再一下就要開，這袋報關文件沒蓋到章，整船的貨都不能走。${secs(p, 'county_special', 75)} 秒內送到${p.roads.market}跟${p.roads.crossS}路口給我先生，他拿章在那邊等。船不等人啦！」`,
    voice: '文件送去給我先生，船不等人！',
    win: '章蓋到了，船準時開。少年欸，你救了一整船的貨，晚上來吃海產！',
    fail: '這班趕不上了，改下一班。回來，文件我重新整理給你。',
    target: `${p.roads.market} / ${p.roads.crossS}路口・寶珠姐的先生`,
    chatter: { speaker: '寶珠姐（電話）', mid: '文件不要被風吹走！港邊風大，袋口抓緊！', near: '我先生穿花襯衫、手上拿印章那個，很好認。', hurry: '船在鳴笛了啦！油門催下去！' },
    after: ['那船貨平安出港了，多謝你。', `${p.city}的太陽大，騎車記得多喝水。`, '下次有急件還是找你，別人我不放心。'],
    ming: '寶珠姐請你吃海產？她請客都是整桌的耶。記得打包。'
  }),
  HSINCHU: p => ({
    avatar: '🍜',
    npcName: '米粉寮阿嬤',
    npcTitle: `${p.town}手工米粉・曬了五十年`,
    cargo: '一大綑剛收的手工米粉',
    dialogue: `「你是阿明的表弟齁？九降風今天特別大，米粉剛收下來最香，可是再吹一下就太乾會斷。${p.roads.market}的老店等著下鍋，${secs(p, 'county_special', 75)} 秒內送到${p.roads.market}跟${p.roads.crossS}路口。風大，車頭要抓穩喔！」`,
    voice: '米粉趁香送過去，風大要抓穩！',
    win: '老店說這批米粉炒起來一根都沒斷。阿嬤包一袋給你帶回去。',
    fail: '吹太久斷掉了啦。沒關係，回來，阿嬤再收一批給你。',
    target: `${p.roads.market} / ${p.roads.crossS}路口・炒米粉老店`,
    chatter: { speaker: '米粉寮阿嬤（電話）', mid: '風從旁邊來的時候，車身往風那邊靠一點！', near: '看到門口有大鍋在冒煙的那間就是！', hurry: '緊啦，鍋子都熱好了，就等米粉！' },
    after: ['米粉有帶回去吃嗎？要配貢丸湯才對味。', `${p.city}的風是我們的寶，沒有風曬不出好米粉。`, '少年人騎車，風大就慢一點，阿嬤會擔心。'],
    ming: '阿嬤的米粉你有拿到？！那個過年都要排隊訂耶。今晚車行炒米粉。'
  }),
  KEELUNG: p => ({
    avatar: '🦀',
    npcName: '漁市大姊頭阿滿',
    npcTitle: `${p.town}漁市・凌晨拍賣場`,
    cargo: '一箱剛拍到的活萬里蟹',
    dialogue: `「阿明的表弟？好，就你。這箱蟹剛從拍賣場標下來，還在吐泡泡，${p.roads.market}的攤子等著開賣。雨天路滑我知道，可是蟹離水撐不久，${secs(p, 'county_special', 75)} 秒內到${p.roads.market}跟${p.roads.crossS}路口。箱子不要倒，倒了牠們會打架！」`,
    voice: '活蟹送去攤子，箱子不要倒！',
    win: '攤子說每一隻都還會夾人。讚啦，晚上來，大姊請你吃蟹。',
    fail: '蟹都沒力了，只能煮粥。回來，我再去標一箱。',
    target: `${p.roads.market} / ${p.roads.crossS}路口・螃蟹攤`,
    chatter: { speaker: '阿滿姐（電話）', mid: '箱子有綁好嗎？標線很滑，不要在上面煞車！', near: '黃色招牌、門口排最長的那攤就是！', hurry: '快啦！蟹沒精神客人不買！' },
    after: ['那箱蟹一個小時就賣光了。', `${p.city}一年下兩百天雨，你騎久就會習慣。`, '凌晨來漁市，大姊帶你看拍賣。'],
    ming: '阿滿姐請你吃蟹？她在漁市講話最大聲耶。幫我問能不能算便宜。'
  }),
  YILAN: p => ({
    avatar: '🧅',
    npcName: '蔥農阿土伯',
    npcTitle: `${p.town}蔥農・三星蔥自產自銷`,
    cargo: '兩大把清晨現拔的蔥',
    dialogue: `「少年欸，你是阿明的表弟對吧？這蔥是天亮前拔的，蔥白這麼長一截。${p.roads.market}的蔥油餅攤今天生意太好，蔥用完了，客人排到馬路上。${secs(p, 'county_special', 75)} 秒內送到${p.roads.market}跟${p.roads.crossS}路口，蔥不能折到，折到就不脆了！」`,
    voice: '蔥送去餅攤，不能折到喔！',
    win: '餅攤說蔥一到，隊伍又多排一圈。來，這把蔥送你，回去煎蛋。',
    fail: '客人等不及散了啦。沒關係，回來，我再去田裡拔。',
    target: `${p.roads.market} / ${p.roads.crossS}路口・蔥油餅攤`,
    chatter: { speaker: '阿土伯（電話）', mid: '蔥尾巴露在外面沒關係，不要去勾到別人的車！', near: '聞到蔥油餅的味道了吧？就是那攤！', hurry: '快喔，客人在走了！' },
    after: ['那把蔥煎蛋有沒有香？', `${p.city}的水好，蔥才會甜。`, '下次來田裡，我教你怎麼拔才不會斷。'],
    ming: '阿土伯送你蔥？三星蔥很貴耶！明天早餐車行吃蔥蛋。'
  }),
  HUALIEN: p => ({
    avatar: '🍡',
    npcName: '麻糬店頭家娘阿美姨',
    npcTitle: `${p.town}手工麻糬・現做現賣`,
    cargo: '兩盒剛捏好的手工麻糬',
    dialogue: `「你就是阿明的表弟？太好了。這兩盒麻糬剛捏好，還是軟的，放久就硬了。${p.roads.market}有一團遊客的車要開了，說沒吃到不上車。${secs(p, 'county_special', 75)} 秒內送到${p.roads.market}跟${p.roads.crossS}路口，盒子要平放，不然會黏成一團！」`,
    voice: '麻糬趁軟送過去，盒子要平放！',
    win: '遊客說這是他們吃過最軟的麻糬，又加訂十盒。這盒花生的給你。',
    fail: '遊覽車開走了啦。沒關係，回來，下一團還要訂。',
    target: `${p.roads.market} / ${p.roads.crossS}路口・遊覽車`,
    chatter: { speaker: '阿美姨（電話）', mid: '路上砂石車多，跟它保持距離，不要搶！', near: '遊覽車停在路口，司機在按喇叭了！', hurry: '快一點，導遊已經在點名了！' },
    after: ['那盒花生的好吃嗎？下次給你紅豆的。', `${p.city}的路又長又直，但是不要騎太快喔。`, '有空帶你表哥來，阿姨請你們吃到飽。'],
    ming: '阿美姨的麻糬？我每次去都被念太久沒來。你幫我帶兩盒，一盒給阿國師。'
  })
};
export function countySpecial(p) {
  return COUNTY_SPECIALS[p?.id]?.(p) || null;
}

// --- The station and the viewing deck ---
// What the rider thinks at the top of the county's tower: one line per visit,
// the newest story news or the sky about half the time. `tower` is its name.
export const DECK_THOUGHTS = (p, tower) => ({
  base: [
    `從${tower}上面看，${p.roads.main}的車跟螞蟻一樣。`,
    `原來${p.town}這麼小，平常怎麼會塞成那樣。`,
    '表哥的車行……應該是那個鐵皮屋頂吧。'
  ],
  raceDone: [`那條就是跟阿強比過的${p.roads.main}，從上面看其實沒多長。`],
  convoyDone: ['下面那幾台並排的機車，是阿強車隊在巡街吧。'],
  leopardDone: [`${p.town}現在算是我的地盤了嗎？……想太多，下去送單。`],
  shopOpen: ['看到了，小美的店門口在排隊。'],
  rain: ['雨打在玻璃上，整座城市糊成一片。'],
  night: ['招牌一格一格亮起來，晚上比白天好看。']
});
export const DECK_SPEAKER = '（心裡的話）';
export function deckThought(p, tower, { raceDone = false, convoyDone = false, leopardDone = false, shopOpen = false, rain = false, night = false } = {}, rng = Math.random) {
  const t = DECK_THOUGHTS(p, tower);
  const news = (shopOpen && t.shopOpen) || (leopardDone && t.leopardDone) || (convoyDone && t.convoyDone) || (raceDone && t.raceDone) || [];
  const sky = (rain && t.rain) || (night && t.night) || [];
  const special = [...news, ...sky];
  return { who: DECK_SPEAKER, text: special.length && rng() < 0.55 ? pick(special, rng) : pick(t.base, rng) };
}

// The ticket clerk's line on the station board, for where the story stands.
export function stationGreeting(p, { raceDone = false, convoyDone = false, leopardDone = false } = {}) {
  if (leopardDone) return `站務員：「${p.town}的代表要出遠門喔？別的縣市也有很快的人，小心。」`;
  if (convoyDone) return '站務員：「阿強車隊剛剛整隊搭車去吃宵夜，你也要跟嗎？」';
  if (raceDone) return '站務員：「你就是贏阿強那個？月台上都在講。機車自己牽好喔。」';
  return '站務員：「機車可以上車，自己牽好。要去哪裡？」';
}

// A message when the train pulls into a county: the story's people are found
// in every county under its own names, so the newest friend the story has
// given the player says where to find them here. Once per county each.
export const ARRIVAL_LINES = p => ({
  shopOpen: { who: '小美（LINE）', text: `你到${p.city}了喔？我的店在${p.roads.crossC}那邊，有空來喝一杯～` },
  convoyDone: { who: '阿強車隊・小黑', text: `老大說你到${p.city}了！車隊今晚在${p.roads.market.replace(/大道$/, '')}集合，來不來？` },
  raceDone: { who: `${p.pass}過彎王阿強`, text: `到${p.city}了？${p.roads.crossC}那個路口很亂，不熟不要逞強。……我只是提醒。` }
});
// Returns { key, who, text } for the newest stage not yet said in this county, else null.
export function arrivalLine(p, { raceDone = false, convoyDone = false, shopOpen = false } = {}, said = new Set()) {
  const lines = ARRIVAL_LINES(p);
  for (const [stage, on] of [['shopOpen', shopOpen], ['convoyDone', convoyDone], ['raceDone', raceDone]]) {
    const key = `arrive_${stage}_${p.id}`;
    if (on && !said.has(key)) return { key, ...lines[stage] };
  }
  return null;
}

// One line for the pause menu: which part of the story this is.
export const STORY_ACTS = ['第一幕・新來的外送員', '第二幕・車行與車隊', '第三幕・外地車隊', '尾聲・外環挑戰', '主線完成'];
export function storyAct(chapterId) {
  if (!chapterId || chapterId === 'end') return 4;
  if (chapterId.startsWith('act2')) return 1;
  if (chapterId.startsWith('act3')) return 2;
  return chapterId === 'ch5_ring' || chapterId === 'ch6_legend' ? 3 : 0;
}

// Ming's one line on the shift report, by how the shift went (first match).
export const SHIFT_REMARKS = [
  [r => r.orders === 0, '表哥：今天是出來兜風的喔？'],
  [r => r.knocked >= 15, '表哥：里長來問那排倒掉的機車，我說不認識你。'],
  [r => r.fails >= 3, '表哥：客訴電話我幫你接了三通，明天請我喝飲料。'],
  [r => r.orders >= 3 && r.avgStars >= 4.5, '表哥：客人都在問你明天還跑不跑！'],
  [r => r.earnings >= 4000, '表哥：這一班賺得比我修車一整天還多！'],
  [r => r.bestChain >= 8, '表哥：整條街都聽到你的排氣管了啦。'],
  [r => r.orders >= 6, '表哥：單接成這樣，平台要頒獎給你了。'],
  [() => true, '表哥：辛苦了！回車行喝杯茶再走。']
];
export function shiftRemark(report) {
  return SHIFT_REMARKS.find(([test]) => test(report))[1];
}

// The line under the start button: a first-timer's premise, or where a
// returning player's story stands.
export function startBlurb({ firstTime = false, storyLine = '', city = '' } = {}) {
  if (storyLine) return `繼續${storyLine.replace(/^📖\s*/, '')}`;
  if (firstTime) return `第一次玩從這裡開始：剛到${city || '這裡'}，表哥阿明把車留給你了`;
  return '直接上車接單，地圖與造型可在下方自訂';
}

// --- Street favours ---
// Neighbours on the pavement with a small errand (quest id `street_favor`).
// One stands out at a time; when it is done the next neighbour waits at
// another corner. Each run has a `twist`: partway there the phone rings and
// something changes: more time ('time'), less ('rush'), a bigger tip
// ('bonus') or a new address ('reroute').
export const STREET_FAVOR_REWARD = 700;
// Pavement corners the favours run between; `role` is the avenue it stands on.
export const STREET_FAVOR_SPOTS = [
  { x: -7.5, z: 70, role: 'main', part: '南段' },
  { x: 7.5, z: -70, role: 'main', part: '北段' },
  { x: 72, z: 40, role: 'finance', part: '南段' },
  { x: -72, z: -50, role: 'oldStreet', part: '北段' },
  { x: 118, z: -50, role: 'market', part: '北段' },
  { x: -118, z: 50, role: 'riverside', part: '南段' }
];
export const favorSpotName = (p, i) => {
  const s = STREET_FAVOR_SPOTS[i % STREET_FAVOR_SPOTS.length];
  return `${p.roads[s.role]}${s.part}`;
};
// Where favour n starts, goes, and gets sent instead when the address changes.
export const favorRoute = n => {
  const k = STREET_FAVOR_SPOTS.length, from = ((n % k) + k) % k;
  return { from, to: (from + 3) % k, alt: (from + 5) % k };
};
export const favorClock = meters => Math.max(40, Math.min(90, Math.round(meters / 4)));

export const STREET_FAVORS = (p, to, alt, secs) => [
  {
    key: 'bento', avatar: '👵', npcName: '買菜的阿嬤', npcTitle: `${p.town}老住戶・孫子的便當`,
    cargo: '還溫的排骨便當',
    dialogue: `「少年仔等一下！我孫子便當忘了帶，他在${to}等。阿嬤腳不好走不快，你幫我送，${secs} 秒內啦，他下課只有十分鐘。」`,
    voice: '少年仔！幫阿嬤送個便當！',
    win: '他有吃到齁？好好好，阿嬤下次煮多一點，你也來吃。',
    fail: '下課鐘打完了啦……沒關係，阿嬤自己慢慢走過去。',
    chatter: { speaker: '買菜的阿嬤（電話）', mid: '便當不要倒過來喔，滷汁會流出來。', near: '穿制服、書包很大那個就是我孫子。', hurry: '快打鐘了啦少年仔！' },
    twist: { kind: 'bonus', money: 200, text: '阿嬤想一想，再包兩百給你買涼的，天氣這麼熱。' }
  },
  {
    key: 'ring', avatar: '🤵', npcName: '滿頭大汗的伴郎', npcTitle: '今天的婚禮・出包中',
    cargo: '新郎忘在家的婚戒',
    dialogue: `「大哥救命！戒指在我這，新郎已經在${to}的會場了，我的車被擋住出不來。${secs} 秒內送到，不然我會被新娘那邊的人追殺！」`,
    voice: '大哥救命！戒指幫我送一下！',
    win: '趕上了！新郎哭了，不知道是感動還是嚇的。紅包拿去！',
    fail: '司儀已經在拖時間講冷笑話了……我自己用跑的！',
    chatter: { speaker: '滿頭大汗的伴郎（電話）', mid: '盒子不要打開看！掉了我賠不起！', near: '門口有粉紅色拱門的就是，直接衝進去！', hurry: '新娘要進場了啦！！' },
    twist: { kind: 'rush', seconds: 8, text: '完了完了，新娘車提早到了！再快一點，拜託！' }
  },
  {
    key: 'temple', avatar: '🧓', npcName: '廟公阿水伯', npcTitle: `${p.town}土地公廟・管香火的`,
    cargo: '一箱要過爐的平安符',
    dialogue: `「年輕人，這箱平安符要送去${to}，那邊的爐主等著發給信徒。${secs} 秒內到，吉時不等人。路上不要罵髒話，神明在聽。」`,
    voice: '年輕人，幫神明跑一趟。',
    win: '吉時剛好。來，這個平安符給你掛車上，保你不被開單。',
    fail: '吉時過了……沒關係，神明說下一個時辰也可以。',
    chatter: { speaker: '廟公阿水伯（電話）', mid: '騎穩一點，那箱比你的車還值錢。', near: '看到紅燈籠就是了，從側門進去。', hurry: '吉時要過了，催下去！神明准的！' },
    twist: { kind: 'time', seconds: 12, text: '我剛剛擲筊問過，連三個聖筊：神明說你可以多十二秒。' }
  },
  {
    key: 'guitar', avatar: '🧑‍🎓', npcName: '熱音社學生', npcTitle: '成果發表・今晚上台',
    cargo: '主唱的電吉他',
    dialogue: `「學長！不是，大哥！我們團今晚成發，吉他手把琴忘在我這，他人在${to}。${secs} 秒內送到好不好？我還要回去搬音箱。」`,
    voice: '大哥！幫我送吉他！',
    win: '收到了！他說要把第一首歌獻給外送大哥，雖然是翻唱的。',
    fail: '他們先用空氣吉他彩排了……好丟臉。',
    chatter: { speaker: '熱音社學生（電話）', mid: '琴背在背上就好，不要用腳夾！', near: '門口有人在發傳單的那邊！', hurry: '要試音了啦！快！' },
    twist: { kind: 'reroute', text: `大哥對不起！場地臨時換了，改到${alt}！多給你一點時間！`, seconds: 20 }
  },
  {
    key: 'gas', avatar: '🧑‍🍳', npcName: '鹹酥雞老闆', npcTitle: `${p.town}夜市・炸了二十年`,
    cargo: '一桶借來的瓦斯',
    dialogue: `「帥哥！這桶瓦斯是跟${to}的蔥油餅借的，他要開攤了在催。我油鍋離不開人，你幫我載回去，${secs} 秒。瓦斯桶放腳踏板，大家都這樣載。」`,
    voice: '帥哥！瓦斯桶幫我載一下！',
    win: '他開攤了。來，這包鹹酥雞給你，九層塔加倍。',
    fail: '他已經跟別攤借了……算了，雞排切一切給你吃。',
    chatter: { speaker: '鹹酥雞老闆（電話）', mid: '桶子要立著放，不要讓它滾！', near: '有排隊的那攤就是蔥油餅。', hurry: '他客人都跑光了啦，快！' },
    twist: { kind: 'bonus', money: 300, text: '載瓦斯桶沒被警察攔下來？厲害，加你三百。' }
  },
  {
    key: 'dog', avatar: '🐕', npcName: '柴犬的主人', npcTitle: '牠叫麻糬・今天洗澡',
    cargo: '麻糬的過敏藥',
    dialogue: `「不好意思～麻糬在${to}的寵物美容洗澡，我忘了把牠的藥帶去，洗完要馬上擦。可以幫我 ${secs} 秒內送到嗎？牠會很感謝你，雖然牠不會講。」`,
    voice: '可以幫我送麻糬的藥嗎？',
    win: '擦到了！麻糬對著你的方向搖尾巴耶，我拍給你看。',
    fail: '美容師說牠已經在抓了……我現在衝過去。',
    chatter: { speaker: '柴犬的主人（LINE）', mid: '藥要避光喔，放口袋就好～', near: '門口有一隻很大的貴賓狗招牌～', hurry: '牠洗好了在等了啦～' },
    twist: { kind: 'reroute', text: `啊牠洗好了！我媽把牠牽去${alt}等你了，改送那邊喔～`, seconds: 20 }
  },
  {
    key: 'chief', avatar: '🧑‍💼', npcName: '里長伯', npcTitle: `${p.town}里辦公處・連任五屆`,
    cargo: '里民烤肉的木炭',
    dialogue: `「少年欸，里民烤肉在${to}，肉都醃好了才發現沒有木炭。${secs} 秒內送到，全里的中秋節就靠你了。里長不會忘記你的。」`,
    voice: '少年欸！木炭幫里長送一下！',
    win: '火升起來了！來來來，吐司夾肉片，你是今天的榮譽里民。',
    fail: '他們已經在用瓦斯爐煎了……里長我臉都丟光了。',
    chatter: { speaker: '里長伯（電話）', mid: '里民都在問炭到了沒，我說快了快了。', near: '看到紅色帆布棚就是！', hurry: '肉要臭酸了啦少年欸！' },
    twist: { kind: 'time', seconds: 10, text: '我用里辦公處的廣播幫你喊了「外送借過」，多十秒，慢慢騎。' }
  },
  {
    key: 'stream', avatar: '🤳', npcName: '開箱直播主', npcTitle: '粉絲三千・今晚衝四千',
    cargo: '直播用的補光燈',
    dialogue: `「哈囉外送大大！我搭檔在${to}準備開播，補光燈在我這。${secs} 秒內送到的話，我在直播上幫你打廣告，三千粉絲喔。」`,
    voice: '外送大大！幫我送補光燈！',
    win: '開播了！聊天室都在刷「外送大大好帥」，有三個人啦。',
    fail: '他用手機手電筒開播了，畫面像鬼片……下次再麻煩你。',
    chatter: { speaker: '開箱直播主（訊息）', mid: '燈罩是玻璃的，過坑洞輕一點！', near: '門口架腳架的那個是我搭檔！', hurry: '聊天室在問怎麼還不開始了啦！' },
    twist: { kind: 'rush', seconds: 6, text: '粉絲在洗版了！提早六秒開播，拜託快！' }
  }
];
// The second time round the neighbours know the player: each favour has a
// follow-up that picks up where the first one ended (same order as STREET_FAVORS).
export const STREET_FAVOR_SEQUEL_REWARD = 900;
export const STREET_FAVOR_SEQUELS = (p, to, alt, secs) => [
  {
    npcTitle: `${p.town}老住戶・孫子考上了`, cargo: '一鍋麻油雞',
    dialogue: `「少年仔，又是你！我孫子月考第一名，說是吃了你送的便當。今天阿嬤燉了麻油雞，他在${to}補習，${secs} 秒內送去。有多煮你的份。」`,
    voice: '少年仔！阿嬤燉了麻油雞！',
    win: '他說同學都在問哪裡訂的。阿嬤說不賣，只給乖孫跟外送的少年仔。',
    fail: '湯涼掉了啦……沒關係，回來阿嬤再幫你熱。',
    chatter: { speaker: '買菜的阿嬤（電話）', mid: '鍋蓋有用橡皮筋綁，不要拆喔。', near: '補習班樓下，他會下來拿。', hurry: '湯要涼了啦少年仔！' },
    twist: { kind: 'bonus', money: 300, text: '阿嬤跟隔壁講你很乖，她也包了三百說要給你。' }
  },
  {
    npcTitle: '上次那場婚禮・蜜月出包中', cargo: '新郎新娘的護照',
    dialogue: `「大哥！還記得我嗎？戒指那個伴郎。他們要去蜜月，護照放在我車上忘了拿！接駁車在${to}，${secs} 秒後開。我這輩子不要再當伴郎了。」`,
    voice: '大哥！又是我！護照！',
    win: '趕上了！新娘說下次小孩滿月也要找你送油飯。',
    fail: '車開走了……我載他們去追，你有看到我的車鑰匙嗎？',
    chatter: { speaker: '滿頭大汗的伴郎（電話）', mid: '兩本都在夾鏈袋裡，不要掉！', near: '有一對穿情侶裝在跳腳的就是！', hurry: '司機在按喇叭了啦！！' },
    twist: { kind: 'reroute', text: `接駁車先開去${alt}載別人了！改送那邊，司機說等你一下！`, seconds: 20 }
  },
  {
    npcTitle: `${p.town}土地公廟・今天遶境`, cargo: '遶境要用的鞭炮',
    dialogue: `「年輕人，上次的平安符很靈，信徒都來還願。今天遶境，陣頭到${to}了才發現鞭炮沒帶。${secs} 秒內送到。這次可以騎快一點，神明趕時間。」`,
    voice: '年輕人，神明又要麻煩你。',
    win: '炮一放，整條街都醒了。神明很滿意，你今年不會爆胎。',
    fail: '陣頭先用嘴巴喊「碰」了……神明應該不會計較。',
    chatter: { speaker: '廟公阿水伯（電話）', mid: '鞭炮離排氣管遠一點，拜託。', near: '聽到鑼鼓聲了吧？就是那邊。', hurry: '神轎要起駕了，快！' },
    twist: { kind: 'rush', seconds: 7, text: '神轎提早起駕了！神明說這次不能等，快七秒！' }
  },
  {
    npcTitle: '上次成發爆滿・今晚有經紀人', cargo: '樂團的 DEMO 隨身碟',
    dialogue: `「大哥！上次成發大成功，有經紀公司的人說要聽我們的 DEMO，人在${to}，只待到 ${secs} 秒後。我們的未來在這支隨身碟裡，不要弄丟！」`,
    voice: '大哥！我們的未來拜託你了！',
    win: '他收下了！說先聽聽看。團名我們想改成「外送大哥」，可以嗎？',
    fail: '他走了……沒關係，我們寄 email。有 email 幹嘛叫外送啊我。',
    chatter: { speaker: '熱音社學生（電話）', mid: '隨身碟是吉他造型的，很好認。', near: '戴墨鏡在室內的那個就是經紀人。', hurry: '他在看手錶了啦！' },
    twist: { kind: 'time', seconds: 12, text: '我請他喝飲料拖住了，多十二秒！他點了最貴的……' }
  },
  {
    npcTitle: `${p.town}夜市・今天辦桌`, cargo: '一大鍋現炸排骨酥',
    dialogue: `「帥哥來得正好！上次瓦斯桶的事整個夜市都知道了。今天${to}有人辦桌，排骨酥是我炸的，${secs} 秒內要上桌，總舖師很兇。」`,
    voice: '帥哥！排骨酥幫我送辦桌！',
    win: '上桌了。總舖師說酥，沒罵人，這是他最高的稱讚。',
    fail: '那一桌先上了水果……我會被唸到明年。',
    chatter: { speaker: '鹹酥雞老闆（電話）', mid: '鍋子很燙，不要用腿夾！', near: '紅色塑膠椅排到馬路上那邊！', hurry: '已經上到第五道了啦！' },
    twist: { kind: 'bonus', money: 400, text: '主人家說外送的也算客人，包了四百的紅包給你。' }
  },
  {
    npcTitle: '麻糬交女朋友了・今天約會', cargo: '麻糬的蝴蝶結和零食',
    dialogue: `「是你～麻糬上次擦了藥就好了！今天牠跟一隻柯基在${to}約會，我忘了帶牠的蝴蝶結。${secs} 秒內可以嗎？第一印象很重要。」`,
    voice: '麻糬今天約會，幫幫牠～',
    win: '戴上了！柯基一直聞牠，應該是喜歡。謝謝你當牠的紅娘～',
    fail: '柯基被主人帶回家了……麻糬在嘆氣，狗真的會嘆氣耶。',
    chatter: { speaker: '柴犬的主人（LINE）', mid: '零食不要打開，牠聞得到～', near: '草地上有兩隻在互聞的就是～', hurry: '柯基的主人說要走了啦～' },
    twist: { kind: 'reroute', text: `牠們自己跑去${alt}了！兩隻都追不回來，改送那邊喔～`, seconds: 20 }
  },
  {
    npcTitle: `${p.town}里辦公處・選舉快到了`, cargo: '一箱里長的面紙和扇子',
    dialogue: `「少年欸！上次烤肉大家都說讚。里長要去${to}拜票，面紙跟扇子忘在辦公室。${secs} 秒內送到，對手已經在那邊握手了。」`,
    voice: '少年欸！里長選舉靠你了！',
    win: '發完了！有個阿桑說「里長沒看過，外送的我認識」。你要不要出來選？',
    fail: '對手已經握完一輪了……沒關係，里長靠的是服務。',
    chatter: { speaker: '里長伯（電話）', mid: '扇子上面有我的臉，不要坐到。', near: '有人拿麥克風喊凍蒜的那邊！', hurry: '里民都要回家煮飯了啦！' },
    twist: { kind: 'time', seconds: 10, text: '我叫助理先去跳舞撐場面，多十秒。他跳得很爛，快來。' }
  },
  {
    npcTitle: '粉絲破四千・今晚有業配', cargo: '廠商寄來的業配商品',
    dialogue: `「外送大大！上次直播你被剪成精華，四千粉了！今天第一個業配，商品在我這、搭檔在${to}，${secs} 秒後開播。廠商在線上看，不能出包。」`,
    voice: '外送大大！業配商品拜託！',
    win: '順利開箱！廠商問那個外送員能不能也入鏡，你考慮一下？',
    fail: '搭檔開箱了一個空紙箱……留言都在笑，也算有流量啦。',
    chatter: { speaker: '開箱直播主（訊息）', mid: '盒子不能壓到，開箱要拍角角！', near: '窗戶透出環形燈的那間！', hurry: '廠商在問怎麼還沒開始！' },
    twist: { kind: 'rush', seconds: 6, text: '廠商說提早六秒開播才有首頁推薦！衝！' }
  }
];
export const STREET_FAVOR_COUNT = 8;
export function streetFavor(p, n, secs = 45) {
  const r = favorRoute(n);
  const to = favorSpotName(p, r.to), alt = favorSpotName(p, r.alt);
  const list = STREET_FAVORS(p, to, alt, secs);
  const i = ((n % list.length) + list.length) % list.length;
  // From the second time round each neighbour has their follow-up story.
  const sequel = n >= list.length;
  return { ...list[i], ...(sequel ? STREET_FAVOR_SEQUELS(p, to, alt, secs)[i] : {}), ...r, sequel, reward: sequel ? STREET_FAVOR_SEQUEL_REWARD : STREET_FAVOR_REWARD, target: to, altTarget: alt };
}
// Ming's message after the first favour and after every neighbour has been helped once.
export const favorReaction = done => (done === 1 ? 'favor_first' : done === STREET_FAVOR_COUNT ? 'favor_all' : done === STREET_FAVOR_COUNT * 2 ? 'favor_twice' : null);
