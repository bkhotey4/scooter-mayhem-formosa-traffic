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

// Quest text by quest id. Positions and payouts stay in TaiwanSandboxSystem.
export const QUEST_SCRIPT = {
  ming_tea: p => ({
    npcName: '表哥阿明',
    npcTitle: `阿明改裝車行（${p.town}店）`,
    cargo: '特級高山茶葉',
    dialogue: `「來啦！我們家發財車在${p.roads.crossN}被三寶卡死，這箱特級高山茶葉客人在等。送到${p.roads.main}跟${p.roads.crossS}路口，65 秒內到，小費 $1200 全給你！」`,
    voice: '茶葉幫我送過去，65 秒內到！',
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
    dialogue: `「你就是最近一直跟我們車隊搶單的菜鳥？來，從這裡沿${p.roads.main}一路衝過兩個路口，誰先到${p.roads.northGate}誰就是這條街的老大。50 秒內沒到就算你輸，輸的請吃大腸包小腸！」`,
    voice: `誰先到${p.roads.northGate}誰是老大！`,
    win: '……好啦，算你厲害。以後在這條街，我們車隊讓你三分。',
    fail: '哈！菜就多練啦！想雪恥隨時回來找我。',
    target: p.roads.northGate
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
      `表弟，${p.town}已經沒人追得上你了。`,
      `${p.region}外環有一圈計時賽，起點在${p.ring}，去把紀錄刷下來，讓全${p.city}都知道你！`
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

export function pick(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length) % list.length];
}

// Police traffic radio between songs.
export const RADIO_ALERTS = p => [
  `警廣即時路況：${p.roads.main}疑似有改裝排氣管炸街，警察巡邏中！`,
  `警廣插播：${p.city}車站前車多擁擠，請駕駛人減速慢行！`,
  `警廣路況：${p.roads.finance}前測速照相機運作中，請勿超速！`,
  `警廣插播：${p.town}一帶有三寶逆向，請用路人特別注意！`,
  `警廣路況：${p.roads.northGate}車流量大，外送騎士請勿鑽車縫！`
];

// Taxi fares: destination names, and passenger lines that name the real
// (randomly picked) destination instead of a fixed one.
export const TAXI_DESTINATIONS = p => [`${p.city}車站`, `${p.town}商圈`, p.roads.oldStreet, p.roads.finance];
export const TAXI_PASSENGERS = [
  { name: '趕高鐵上班族', line: dest => `「司機！麻煩衝去${dest}，我趕高鐵，快快快！」` },
  { name: '逛街大包小包阿姨', line: dest => `「少年仔！送我去${dest}，開穩一點喔，袋子裡都是碗盤！」` },
  { name: '求姻緣熱血文青', line: dest => `「請問有跳錶嗎？去${dest}，我第一次約會不能遲到！」` }
];
