// AchievementManager.js - Arcade Achievements & Taiwan Meme Milestones
export const ACHIEVEMENTS = {
  TAIPEI_SWARM: {
    id: 'TAIPEI_SWARM',
    title: '【這很台北橋】',
    desc: '在車陣中完成 5 次極限鑽車縫！',
    icon: '🛵',
    points: 1500,
    progress: 0,
    target: 5,
    unlocked: false
  },
  TAINAN_SUGAR: {
    id: 'TAINAN_SUGAR',
    title: '【全糖的意志】',
    desc: '在台南全糖模式下，以 90% 以上殘留率完成外送！',
    icon: '🍬',
    points: 2000,
    progress: 0,
    target: 1,
    unlocked: false
  },
  WHEELIE_GHOST: {
    id: 'WHEELIE_GHOST',
    title: '【神之翹孤輪】',
    desc: '翹孤輪成功躲過 3 次測速照相機！',
    icon: '⚡',
    points: 2500,
    progress: 0,
    target: 3,
    unlocked: false
  },
  NITRO_OVERDRIVE: {
    id: 'NITRO_OVERDRIVE',
    title: '【喝了再上】',
    desc: '拾取結冰水氮氣爆衝，時速突破 115 KM/H！',
    icon: '🧊',
    points: 1800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  SOBRIETY_KING: {
    id: 'SOBRIETY_KING',
    title: '【酒測零檢出】',
    desc: '在警察臨檢站減速停車，完美受檢過關！',
    icon: '👮',
    points: 1200,
    progress: 0,
    target: 1,
    unlocked: false
  },
  GUTTER_GOD: {
    id: 'GUTTER_GOD',
    title: '【水溝蓋傳人】',
    desc: '累計觸發水溝蓋跑法加速超過 12 秒！',
    icon: '🔥',
    points: 1600,
    progress: 0,
    target: 12,
    unlocked: false
  },
  CHICKEN_FRIEND: {
    id: 'CHICKEN_FRIEND',
    title: '【土窯雞好麻吉】',
    desc: '向土窯雞發財車按喇叭熱情打招呼！',
    icon: '🍗',
    points: 800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  KAOHSIUNG_KING: {
    id: 'KAOHSIUNG_KING',
    title: '【港都霸王】',
    desc: '在高雄觸發正宗高雄式左轉！',
    icon: '⚓',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  STREET_CLEANER: {
    id: 'STREET_CLEANER',
    title: '【路霸剋星】',
    desc: '累計撞開 3 個霸佔路邊的破椅子或水泥桶路霸！',
    icon: '🪑',
    points: 1500,
    progress: 0,
    target: 3,
    unlocked: false
  },
  GARBAGE_HERO: {
    id: 'GARBAGE_HERO',
    title: '【少女的祈禱追風者】',
    desc: '高速極限超車正在播音樂的清潔隊垃圾車！',
    icon: '🚛',
    points: 1200,
    progress: 0,
    target: 1,
    unlocked: false
  },
  MONKEY_RACER: {
    id: 'MONKEY_RACER',
    title: '【猴子敬禮！外送車神】',
    desc: '極限超車雙開搶單猴子外送員！',
    icon: '🐒',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  NIGHT_MARKET_DRIFT: {
    id: 'NIGHT_MARKET_DRIFT',
    title: '【夜市不用排隊】',
    desc: '在夜市香腸地瓜球攤販間極限穿梭 2 次！',
    icon: '🍢',
    points: 1000,
    progress: 0,
    target: 2,
    unlocked: false
  },
  WET_LINE_DRIFTER: {
    id: 'WET_LINE_DRIFTER',
    title: '【白線水上漂】',
    desc: '在雨港或雷雨天踩熱拌標線華麗甩尾過彎！',
    icon: '🌧️',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  HOOK_TURN_MASTER: {
    id: 'HOOK_TURN_MASTER',
    title: '【兩段式待轉模範生】',
    desc: '在路口機慢車待轉區停妥並完成兩段式左轉！',
    icon: '🟩',
    points: 1200,
    progress: 0,
    target: 1,
    unlocked: false
  },
  MAZU_BLESSING: {
    id: 'MAZU_BLESSING',
    title: '【粉紅超跑大吉大利】',
    desc: '鑽過粉紅超跑媽祖神轎獲得神力保庇！',
    icon: '💖',
    points: 1800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  PEDESTRIAN_HERO: {
    id: 'PEDESTRIAN_HERO',
    title: '【禮讓行人模範騎士】',
    desc: '在斑馬線前減速禮讓行人 3 次！',
    icon: '🚶',
    points: 1500,
    progress: 0,
    target: 3,
    unlocked: false
  },
  BACKFIRE_POP: {
    id: 'BACKFIRE_POP',
    title: '【炸街回火狂潮】',
    desc: '以改裝白鐵管或極速煞車觸發回火放炮 3 次！',
    icon: '💥',
    points: 1200,
    progress: 0,
    target: 3,
    unlocked: false
  },
  POLICE_ESCAPE: {
    id: 'POLICE_ESCAPE',
    title: '【條子吃灰！車神傳奇】',
    desc: '成功甩開警方巡邏警車的緊迫圍捕！',
    icon: '🚨',
    points: 1800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  BANQUET_DRIFTER: {
    id: 'BANQUET_DRIFTER',
    title: '【鑽流水席棚架車神】',
    desc: '在路邊辦桌棚架與紅圓桌窄縫間極限穿梭過彎！',
    icon: '🦞',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  TRAIN_CROSSING_HERO: {
    id: 'TRAIN_CROSSING_HERO',
    title: '【平交道極限生死時速】',
    desc: '在火車呼嘯通過前極限飛馳穿越平交道！',
    icon: '🚆',
    points: 2000,
    progress: 0,
    target: 1,
    unlocked: false
  },
  TOW_DRAFTER: {
    id: 'TOW_DRAFTER',
    title: '【緊貼拖吊車破風手】',
    desc: '緊貼交通大隊拖吊車尾流極限破風！',
    icon: '🚨',
    points: 1600,
    progress: 0,
    target: 1,
    unlocked: false
  },
  CONE_SLALOM_PRO: {
    id: 'CONE_SLALOM_PRO',
    title: '【工務段繞錐大師】',
    desc: '在道路施工區完美繞過連續交通錐陣！',
    icon: '🚧',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  FROZEN_WATER_HERO: {
    id: 'FROZEN_WATER_HERO',
    title: '【雙子星結冰水超頻】',
    desc: '在雙子星檳榔旗艦店得來速補充結冰水觸發全速爆衝！',
    icon: '❄️',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  TYPHOON_RIDER: {
    id: 'TYPHOON_RIDER',
    title: '【暴風騎士】',
    desc: '在強烈颱風中頂著猛烈強陣風破浪騎乘！',
    icon: '🌀',
    points: 2000,
    progress: 0,
    target: 1,
    unlocked: false
  },
  BRIDGE_SHELTER_MASTER: {
    id: 'BRIDGE_SHELTER_MASTER',
    title: '【橋下躲雨大前輩】',
    desc: '在狂風暴雨中騎進台北橋下完美避雨！',
    icon: '🌂',
    points: 1200,
    progress: 0,
    target: 1,
    unlocked: false
  },
  NOODLE_CHEF_HERO: {
    id: 'NOODLE_CHEF_HERO',
    title: '【牛肉麵車神】',
    desc: '以 85% 以上濃郁高湯完成牛肉麵外送！',
    icon: '🍜',
    points: 1800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  POTATO_BALL_MASTER: {
    id: 'POTATO_BALL_MASTER',
    title: '【地瓜球守護者】',
    desc: '12 顆夜市地瓜球完全未壓扁完成外送！',
    icon: '🍠',
    points: 1800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  CAT_WHISPERER: {
    id: 'CAT_WHISPERER',
    title: '【街角貓奴外送員】',
    desc: '對街頭夜市大橘貓按喇叭親切打招呼！',
    icon: '🐱',
    points: 1200,
    progress: 0,
    target: 1,
    unlocked: false
  },
  GARBAGE_TRUCK_CHASER: {
    id: 'GARBAGE_TRUCK_CHASER',
    title: '【倒垃圾神射手】',
    desc: '在垃圾車放完少女的祈禱前緊貼後斗完成極速追車！',
    icon: '🚛',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  FLOODGATE_FLYER: {
    id: 'FLOODGATE_FLYER',
    title: '【水門飛車俠】',
    desc: '全速衝破大稻埕淡水河防汛水門斜坡完成越堤飛躍！',
    icon: '🌊',
    points: 2000,
    progress: 0,
    target: 1,
    unlocked: false
  },
  PIGEON_WHISPERER: {
    id: 'PIGEON_WHISPERER',
    title: '【廟口鴿神】',
    desc: '在廟埕廣場以高速驚飛成群野生白鴿！',
    icon: '🕊️',
    points: 1200,
    progress: 0,
    target: 1,
    unlocked: false
  },
  CPC_REFUEL_HERO: {
    id: 'CPC_REFUEL_HERO',
    title: '【中油加滿神騎士】',
    desc: '在台灣中油直營站進站加油並獲得鏡片擦拭服務！',
    icon: '⛽',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  ARCADE_SLALOM_PRO: {
    id: 'ARCADE_SLALOM_PRO',
    title: '【騎樓過彎王】',
    desc: '全速穿梭老街騎樓柱列密道！',
    icon: '🏛️',
    points: 1600,
    progress: 0,
    target: 1,
    unlocked: false
  },
  WATERFALL_SURGE_HERO: {
    id: 'WATERFALL_SURGE_HERO',
    title: '【瀑布車神】',
    desc: '在台北橋機車瀑布尖峰車流完成完美連環突圍！',
    icon: '🌊',
    points: 2200,
    progress: 0,
    target: 1,
    unlocked: false
  },
  ICED_MILK_TEA_TURBO: {
    id: 'ICED_MILK_TEA_TURBO',
    title: '【大冰奶傳奇】',
    desc: '在永和豆漿大王喝下傳奇大冰奶啟動超頻加速！',
    icon: '🧋',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  PINBALL_JACKPOT_KING: {
    id: 'PINBALL_JACKPOT_KING',
    title: '【夜市彈珠王】',
    desc: '在夜市彈珠台打出滿貫連線贏得特獎烤香腸！',
    icon: '🎯',
    points: 1600,
    progress: 0,
    target: 1,
    unlocked: false
  },
  WATERMELON_BOUNCE_PRO: {
    id: 'WATERMELON_BOUNCE_PRO',
    title: '【西瓜神救援】',
    desc: '以高速撞上青果行西瓜堆成功彈跳免摔車！',
    icon: '🍉',
    points: 1800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  BARBER_AERO_BOOST: {
    id: 'BARBER_AERO_BOOST',
    title: '【平頭低風阻】',
    desc: '在傳統理髮廳旋轉霓虹燈柱旁極速破風！',
    icon: '💈',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  EARTH_GOD_BLESSING: {
    id: 'EARTH_GOD_BLESSING',
    title: '【在地伯公保庇】',
    desc: '路過街角土地公廟誠心參拜獲得招財小費！',
    icon: '⛩️',
    points: 1600,
    progress: 0,
    target: 1,
    unlocked: false
  },
  SAUSAGE_GARLIC_TURBO: {
    id: 'SAUSAGE_GARLIC_TURBO',
    title: '【蒜香爆擊車神】',
    desc: '在香腸伯攤車大口咬下炭烤香腸配生大蒜啟動高轉爆發！',
    icon: '🧄',
    points: 1800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  SCOOTER_REPAIR_PRO: {
    id: 'SCOOTER_REPAIR_PRO',
    title: '【老店大保養】',
    desc: '在傳統機車行完成輪胎充氣與排氣合格定檢！',
    icon: '🔧',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  HERBAL_TEA_CHILL: {
    id: 'HERBAL_TEA_CHILL',
    title: '【萬華退火神茶】',
    desc: '在青草巷暢飲百年百草茶消暑降溫消除通緝熱度！',
    icon: '🍵',
    points: 1600,
    progress: 0,
    target: 1,
    unlocked: false
  },
  YELLOW_RAINCOAT_HERO: {
    id: 'YELLOW_RAINCOAT_HERO',
    title: '【小飛俠雨衣戰神】',
    desc: '穿上正港雙拉鍊一件式黃色雨衣抵禦傾盆暴雨！',
    icon: '🧥',
    points: 1800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  POSTAL_ESCORT_HERO: {
    id: 'POSTAL_ESCORT_HERO',
    title: '【綠衣天使破風手】',
    desc: '緊貼中華郵政野狼郵務車享受綠色奇蹟神級領航！',
    icon: '📮',
    points: 1600,
    progress: 0,
    target: 1,
    unlocked: false
  },
  WEDDING_CONVOY_BLESSING: {
    id: 'WEDDING_CONVOY_BLESSING',
    title: '【迎娶喜氣沾滿滿】',
    desc: '穿越迎娶禮車車隊並在喜慶碎花鞭炮中狂飆獲得大紅包！',
    icon: '🎉',
    points: 1800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  TAIPOWER_RAMP_FLYER: {
    id: 'TAIPOWER_RAMP_FLYER',
    title: '【台電雲梯大迴旋】',
    desc: '利用台電高空維修工程車支撐斜台極限騰空飛越！',
    icon: '⚡',
    points: 1700,
    progress: 0,
    target: 1,
    unlocked: false
  },
  MRT_RESONANCE_HERO: {
    id: 'MRT_RESONANCE_HERO',
    title: '【捷運音速共振】',
    desc: '在台北捷運高架列車呼嘯過頂時極速衝刺觸發超頻！',
    icon: '🚇',
    points: 1800,
    progress: 0,
    target: 1,
    unlocked: false
  },
  BBQ_CORN_MASTER: {
    id: 'BBQ_CORN_MASTER',
    title: '【炭烤玉米老饕】',
    desc: '在夜市石頭炭烤玉米攤品嚐刷滿獨門沙茶醬的烤珍珠玉米！',
    icon: '🌽',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  SUGARCANE_REFRESH: {
    id: 'SUGARCANE_REFRESH',
    title: '【白玉甘蔗汁生津】',
    desc: '在雙鋼輪現榨甘蔗汁攤大口暢飲冰鎮甘蔗原汁！',
    icon: '🥤',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  TAMSUI_BREEZE_CRUISE: {
    id: 'TAMSUI_BREEZE_CRUISE',
    title: '【淡水情人橋海風巡航】',
    desc: '騎乘機車越過淡水漁人碼頭木棧情人橋，沐浴夕陽海風！',
    icon: '🌉',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  SHILIN_CRISPY_CHICKEN: {
    id: 'SHILIN_CRISPY_CHICKEN',
    title: '【士林豪大大香酥雞排】',
    desc: '穿過士林夜市觀光老街牌樓，品嚐特調胡椒鹽現炸大雞排！',
    icon: '🍗',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  MAOKONG_TEA_DRIFT: {
    id: 'MAOKONG_TEA_DRIFT',
    title: '【木柵貓空鐵觀音回甘】',
    desc: '在貓空觀景茶坊品嚐深焙鐵觀音，看高空纜車穿梭山嵐！',
    icon: '🍵',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  SANCHONG_FLEA_TREASURE: {
    id: 'SANCHONG_FLEA_TREASURE',
    title: '【重新橋跳蚤市場尋寶】',
    desc: '在重新橋二重疏洪道跳蚤市集掏得絕版古董老鐵馬與老珍寶！',
    icon: '🚲',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  TMC_ROCK_LEGEND: {
    id: 'TMC_ROCK_LEGEND',
    title: '【北流搖滾音樂祭】',
    desc: '在台北流行音樂中心幾何晶體館感受超頻電吉他震撼狂飆！',
    icon: '🎸',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  ZOO_BLACK_BEAR_BUDDY: {
    id: 'ZOO_BLACK_BEAR_BUDDY',
    title: '【動物園台灣黑熊元氣】',
    desc: '拜訪台北市立動物園廣場與台灣黑熊巨像，獲得活力應援！',
    icon: '🐻',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  FLOODWAY_AIRTIME_KING: {
    id: 'FLOODWAY_AIRTIME_KING',
    title: '【二重疏洪道極限大騰空】',
    desc: '在新北大都會親水公園彩虹跳台飛躍滯洪池與黃色小鴨！',
    icon: '🌈',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  NANGANG_TECH_PIONEER: {
    id: 'NANGANG_TECH_PIONEER',
    title: '【南港半導體科技超頻】',
    desc: '穿越南港軟體經貿園區雙子晶圓總部，聯動AI無人車導航！',
    icon: '🤖',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  TOUR_BUS_SLIPSTREAM: {
    id: 'TOUR_BUS_SLIPSTREAM',
    title: '【遊覽車吸風之王】',
    desc: '緊貼大客車尾流真空帶極限破風滑行，時速暴增！',
    icon: '🚌',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  FACAI_CHICKEN_FEAST: {
    id: 'FACAI_CHICKEN_FEAST',
    title: '【發財車古早味土窯雞】',
    desc: '在路邊行動發財車購買熱氣蒸騰的四物土窯全雞！',
    icon: '🍗',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  GUAN_JIANG_SHOU_WARD: {
    id: 'GUAN_JIANG_SHOU_WARD',
    title: '【官將首神將護體】',
    desc: '誠心參拜巡行官將首儀仗隊，獲得神盾碰撞豁免！',
    icon: '👺',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  THSR_SONIC_CHASE: {
    id: 'THSR_SONIC_CHASE',
    title: '【台灣高鐵音速同騎】',
    desc: '與南側高架橋上的高鐵 700T 子彈列車音速破風並馳！',
    icon: '🚄',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  YOUBIKE_ECO_COMMUTER: {
    id: 'YOUBIKE_ECO_COMMUTER',
    title: '【微笑單車綠能接駁】',
    desc: '在 YouBike 2.0 智慧車柱旁完成綠能低碳極限接駁！',
    icon: '🚲',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  CLAW_ARCADE_JACKPOT: {
    id: 'CLAW_ARCADE_JACKPOT',
    title: '【夾娃娃機保夾達人】',
    desc: '突入 24H 夾娃娃機旗艦店觸發保夾大滿貫！',
    icon: '🕹️',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  ETAG_SPEED_PASS: {
    id: 'ETAG_SPEED_PASS',
    title: '【eTag 零阻力過站】',
    desc: '在高速公路電子收費門架下超速呼嘯通過！',
    icon: '⚡',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  LION_DANCE_BLESSING: {
    id: 'LION_DANCE_BLESSING',
    title: '【祥獅獻瑞高樁採青】',
    desc: '在廟口醒獅團梅花樁前極限炫技獲得神獅賜福！',
    icon: '🦁',
    points: 1600,
    progress: 0,
    target: 1,
    unlocked: false
  },
  RING_TOSS_MASTER: {
    id: 'RING_TOSS_MASTER',
    title: '【夜市套圈圈特獎得主】',
    desc: '在夜市套圈圈攤位前神準甩尾套中頂級特獎！',
    icon: '🎯',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  BAPU_ICE_CREAM_NOSTALGIA: {
    id: 'BAPU_ICE_CREAM_NOSTALGIA',
    title: '【古早味叭噗十八啦】',
    desc: '在阿伯叭噗三輪車前按喇叭響應並擲骰大獲全勝！',
    icon: '🍦',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  CEMENT_MIXER_DRAFTER: {
    id: 'CEMENT_MIXER_DRAFTER',
    title: '【水泥預拌車極限破風】',
    desc: '緊貼巨型旋轉攪拌桶水泥預拌車尾流極速狂飆！',
    icon: '🚛',
    points: 1600,
    progress: 0,
    target: 1,
    unlocked: false
  },
  WHEEL_CAKE_BAKER: {
    id: 'WHEEL_CAKE_BAKER',
    title: '【萬丹爆漿車輪餅達人】',
    desc: '在傳統雙銅烤盤紅豆餅攤前品嚐剛出爐熱騰騰爆漿餡料！',
    icon: '🥞',
    points: 1500,
    progress: 0,
    target: 1,
    unlocked: false
  },
  // Main story beats (StoryDirector.watchMilestones).
  STORY_RACE: { id: 'STORY_RACE', title: '【這條街的老大】', desc: '在單挑中跑贏過彎王阿強！', icon: '🏁', points: 3000, progress: 0, target: 1, unlocked: false },
  STORY_CREW: { id: 'STORY_CREW', title: '【已加入群組】', desc: '幫阿強車隊把廟會便當準時送到！', icon: '🍱', points: 3000, progress: 0, target: 1, unlocked: false },
  STORY_LEGEND: { id: 'STORY_LEGEND', title: '【招牌上的那個人】', desc: '跑完外環，完成主線劇情！', icon: '👑', points: 5000, progress: 0, target: 1, unlocked: false },
  STORY_LOCALS: { id: 'STORY_LOCALS', title: '【全台在地通】', desc: '完成每一個縣市的在地任務！', icon: '🗺️', points: 4000, progress: 0, target: 1, unlocked: false },
  STORY_FAVORS: { id: 'STORY_FAVORS', title: '【街坊好厝邊】', desc: '八位街坊的委託都幫過一輪！', icon: '🙋', points: 3000, progress: 0, target: 1, unlocked: false }
};

export class AchievementManager {
  constructor(soundManager) {
    this.sound = soundManager;
    this.achievements = { ...ACHIEVEMENTS };
    this.onUnlock = null;
  }

  addProgress(id, amount = 1) {
    const ach = this.achievements[id];
    if (!ach || ach.unlocked) return;

    ach.progress += amount;
    if (ach.progress >= ach.target) {
      ach.unlocked = true;
      this.triggerUnlock(ach);
    }
  }

  triggerUnlock(ach) {
    this.sound?.playUpgradeChime();
    this.sound?.speak(`成就解鎖！${ach.title}`);

    if (this.onUnlock) {
      this.onUnlock(ach);
    }
  }
}
