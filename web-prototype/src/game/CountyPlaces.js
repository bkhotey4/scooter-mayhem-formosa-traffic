// Local place names for each county. The roads and buildings are the same city
// for every county; picking a county renames what the player reads: landmarks,
// delivery stops, map labels, outer districts and the ring race checkpoints.
// TAIPEI keeps the names the world was built with.

// Street names the blue road sign shows in the central grid (Taipei's are the
// ones the city was designed with).
const TAIPEI_ROADS = {
  northGate: '北門圓環', northBlvd: '北門圓環大道', crossN: '南京西路', crossC: '中正大道', crossS: '和平西路',
  westRing: '環河', eastRing: '東環', southBlvd: '南環水岸大道', riverside: '淡水河堤觀景道',
  oldStreet: '延平北路老街', finance: '重慶南路金融街', market: '東環夜市大道', main: '忠孝大道'
};

// Same order as WORLD_MAP_LABEL_SPOTS: N mountain, SE skyline, W market, E temple,
// centre station, NW coast, N night market, far W, S hills, E business park.
export const WORLD_MAP_LABEL_SPOTS = [
  { x: 0, z: -430, color: '#a5d6a7' },
  { x: 40, z: 430, color: '#80deea' },
  { x: -205, z: -70, color: '#ffe082' },
  { x: 200, z: 70, color: '#ffab91' },
  { x: 0, z: 12, color: '#fff59d' },
  { x: -180, z: -560, color: '#4dd0e1' },
  { x: 80, z: -490, color: '#ffb74d' },
  { x: -310, z: 30, color: '#81c784' },
  { x: 0, z: 560, color: '#aed581' },
  { x: 310, z: -70, color: '#ba68c8' }
];

// Landmark ids, in the order every county lists its landmark names.
export const LANDMARK_IDS = [
  'river', 'sunset', 'homes', 'market', 'north', 'south',
  'yangming', 'hotspring', 'taipei101', 'scctc', 'dadaocheng', 'ciyou',
  'tamsui', 'shilin', 'sanchong', 'floodway', 'maokong', 'zoo', 'tmc', 'nangang'
];

// Outer districts, in the order of OUTER_DISTRICTS: far west, west riverside,
// NE park, SE skyline, east, north, south.
export const OUTER_KEYS = ['farWest', 'westRiver', 'eastPark', 'southEastCbd', 'east', 'north', 'south'];

const RAW = {
  TAIPEI: {
    river: '淡水河',
    region: '大台北',
    city: '台北', town: '西門町', pass: '北宜',
    landmarks: null,
    labels: ['陽明山冷水坑景觀山道', '信義都會 101 商圈', '大稻埕碼頭貨櫃市集', '松山慈祐宮饒河夜市', '中正大道 / 台北車站', '淡水漁人碼頭風景區', '士林夜市美食商圈', '三重二重疏洪道親水園區', '木柵貓空茶香景觀區', '南港經貿流行音樂特區'],
    outer: null,
    ring: ['士林起點', '南港宵夜街', '信義商圈', '木柵山腳', '三重河岸', '大稻埕'],
    customers: null
  },
  HSINCHU: {
    en: 'Hsinchu',
    roads: { northGate: '東門城圓環', northBlvd: '東門城大道', crossN: '光復路', crossC: '中正路', crossS: '東大路', westRing: '西大', eastRing: '公道五', southBlvd: '新竹公園水岸大道', riverside: '頭前溪河堤觀景道', oldStreet: '北門街老街', finance: '林森路金融街', market: '城隍廟夜市大道', main: '中華路' },
    river: '頭前溪',
    region: '大新竹',
    city: '新竹', town: '東門城', pass: '內灣',
    landmarks: ['頭前溪河堤水岸', '南寮漁港夕照道', '東門城書香老街', '城隍廟燈籠夜市', '新竹東門城圓環', '新竹公園水岸大道', '十八尖山觀景台', '內灣老街溫泉', '竹科園區天際線', '新竹世博臺灣館廣場', '南寮漁港魚市', '新竹都城隍廟', '南寮風箏草原', '清大夜市', '竹北新瓦屋客家園區', '頭前溪親水公園', '峨眉湖茶園', '新竹市立動物園', '新竹巨城購物中心', '新竹科學園區'],
    labels: ['十八尖山觀景步道', '竹科園區天際線', '南寮漁港魚市', '城隍廟夜市廟埕', '東門城 / 新竹車站', '南寮風箏草原', '清大夜市學生商圈', '竹北高鐵特區', '峨眉湖茶園山區', '新竹科學園區'],
    outer: [['竹北高鐵特區', '高鐵站前・新興大樓'], ['南寮漁港', '魚市・風箏草原'], ['新竹科學園區', '晶圓廠・工程師宵夜'], ['巨城商圈', '百貨・新興住宅'], ['東區光復路', '大學城・學生套房'], ['清大交大', '校園・學生夜市'], ['香山青青草原', '濕地・海風山坡']],
    ring: ['清大起點', '科學園區', '巨城商圈', '香山草原', '竹北河岸', '南寮漁港'],
    customers: ['晶圓廠夜班工程師', '城隍廟米粉攤老闆', '清大熬夜研究生', '風箏店阿伯', '竹北新婚夫妻', '貢丸工廠老闆娘', '交大社團學長', '客家擂茶店阿姨', '科技廠警衛大哥', '補習班櫃台小姐']
  },
  TAICHUNG: {
    en: 'Taichung',
    roads: { northGate: '台中火車站圓環', northBlvd: '台中站前大道', crossN: '五權路', crossC: '台灣大道', crossS: '公益路', westRing: '西屯', eastRing: '東光', southBlvd: '草悟道水岸大道', riverside: '綠川河堤觀景道', oldStreet: '繼光街老街', finance: '自由路金融街', market: '逢甲夜市大道', main: '中清路' },
    river: '筏子溪',
    region: '大台中',
    city: '台中', town: '一中街', pass: '大坑',
    landmarks: ['綠川水岸', '柳川夕照步道', '審計新村', '逢甲夜市', '台中火車站圓環', '草悟道水岸大道', '大坑登山步道觀景台', '谷關溫泉', '七期豪宅天際線', '台中國家歌劇院廣場', '第二市場', '大甲鎮瀾宮', '高美濕地木棧道', '一中街商圈', '東海藝術街', '秋紅谷景觀公園', '新社花海', '國立自然科學博物館', '台中洲際棒球場', '中科園區'],
    labels: ['大坑登山步道', '七期豪宅天際線', '第二市場老店街', '鎮瀾宮媽祖廟埕', '台灣大道 / 台中車站', '高美濕地夕照', '一中街學生商圈', '東海藝術街', '新社花海山區', '中科園區'],
    outer: [['大雅西屯', '老街屋・機車行'], ['第二市場周邊', '老市場・百年小吃'], ['中科園區', '玻璃帷幕・工程師宵夜'], ['七期重劃區', '豪宅・百貨天橋'], ['北屯水湳', '經貿園區・新社區'], ['大坑北屯', '山腳・登山步道'], ['南屯烏日', '高鐵站・老街區']],
    ring: ['一中街起點', '中科園區', '七期商圈', '烏日高鐵', '西屯河岸', '第二市場'],
    customers: ['七期豪宅管家', '逢甲夜市攤商', '一中街補習班學生', '太陽餅老店師傅', '慶記車隊大哥', '珍奶店創始店長', '中科夜班工程師', '第二市場菜頭粿阿嬤', '歌劇院演出人員', '鎮瀾宮進香團']
  },
  TAINAN: {
    en: 'Tainan',
    roads: { northGate: '湯德章紀念公園圓環', northBlvd: '民生綠園大道', crossN: '成功路', crossC: '中正路', crossS: '府前路', westRing: '安平', eastRing: '東門', southBlvd: '運河水岸大道', riverside: '運河河堤觀景道', oldStreet: '神農街老街', finance: '民權路金融街', market: '花園夜市大道', main: '西門路' },
    river: '鹽水溪',
    region: '大台南',
    city: '台南', town: '赤崁', pass: '關子嶺',
    landmarks: ['運河水岸', '安平夕照步道', '神農街老屋', '花園夜市', '湯德章紀念公園圓環', '運河星鑽水岸大道', '虎頭埤觀景台', '關子嶺溫泉', '西門商圈天際線', '台南市美術館廣場', '安平老街魚市', '大天后宮', '四草綠色隧道', '大東夜市', '正興街老屋', '巴克禮紀念公園', '烏山頭水庫', '奇美博物館', '台南文化中心', '南科園區'],
    labels: ['虎頭埤觀景步道', '西門商圈天際線', '安平老街魚市', '大天后宮廟埕', '民生綠園 / 台南車站', '四草綠色隧道', '大東夜市', '正興街老屋巷弄', '烏山頭水庫', '南科園區'],
    outer: [['安南區', '魚塭旁老街屋・機車行'], ['安平運河', '老街洋樓・蝦餅店'], ['南科園區', '玻璃帷幕・工程師宵夜'], ['西門商圈', '百貨・西門路'], ['東區崇學', '綠蔭巷弄・老公寓'], ['北區開元', '老社區・廟口小吃'], ['南區鹽埕', '老眷村・夜市']],
    ring: ['開元起點', '南科園區', '西門商圈', '鹽埕眷村', '安南魚塭', '安平運河'],
    customers: ['牛肉湯店老闆', '全糖手搖店店長', '神農街咖啡店長', '大天后宮廟公', '安平蝦餅阿嬤', '南科夜班工程師', '花園夜市攤商', '成大熬夜學生', '虱目魚粥老店師傅', '奇美博物館導覽員']
  },
  KAOHSIUNG: {
    en: 'Kaohsiung',
    roads: { northGate: '中央公園圓環', northBlvd: '中山路大道', crossN: '七賢路', crossC: '中正路', crossS: '五福路', westRing: '河東', eastRing: '光華', southBlvd: '真愛碼頭水岸大道', riverside: '愛河河堤觀景道', oldStreet: '鹽埕大溝頂老街', finance: '四維路金融街', market: '六合夜市大道', main: '博愛路' },
    river: '愛河',
    region: '大高雄',
    city: '高雄', town: '鹽埕', pass: '壽山',
    landmarks: ['愛河水岸', '西子灣夕照步道', '駁二倉庫街', '六合夜市', '中央公園圓環', '真愛碼頭水岸大道', '壽山觀景台', '寶來溫泉', '85大樓天際線', '高雄展覽館廣場', '旗津漁港魚市', '蓮池潭龍虎塔', '旗津彩虹教堂', '瑞豐夜市', '鹽埕老街', '衛武營都會公園', '美濃客家庄', '壽山動物園', '高雄流行音樂中心', '楠梓加工區'],
    labels: ['壽山觀景步道', '85大樓天際線', '旗津漁港魚市', '蓮池潭龍虎塔', '中山路 / 高雄車站', '旗津彩虹教堂', '瑞豐夜市', '鹽埕老街', '美濃客家庄', '楠梓加工區'],
    outer: [['鼓山哈瑪星', '老街屋・機車行'], ['愛河西岸', '港邊洋樓・老倉庫'], ['楠梓園區', '廠房・工程師宵夜'], ['亞洲新灣區', '摩天辦公樓・港灣天橋'], ['三民苓雅', '綠蔭巷弄・老公寓'], ['左營蓮池潭', '廟宇・眷村老社區'], ['前鎮小港', '港區・貨櫃車道']],
    ring: ['左營起點', '楠梓園區', '新灣區', '小港港區', '哈瑪星', '愛河西岸'],
    customers: ['貨櫃車司機', '六合夜市攤商', '鹽埕老冰店阿伯', '駁二文創店長', '中鋼夜班技師', '旗津海產店老闆娘', '左營眷村阿姨', '流行音樂中心樂手', '港務局加班職員', '瑞豐夜市學生']
  },
  KEELUNG: {
    en: 'Keelung',
    roads: { northGate: '基隆港東岸圓環', northBlvd: '忠一路大道', crossN: '仁一路', crossC: '中正路', crossS: '信二路', westRing: '港西', eastRing: '港東', southBlvd: '海洋廣場水岸大道', riverside: '旭川河堤觀景道', oldStreet: '崁仔頂老街', finance: '義一路金融街', market: '廟口夜市大道', main: '愛三路' },
    river: '基隆河',
    region: '基隆',
    city: '基隆', town: '廟口', pass: '濱海',
    landmarks: ['旭川河水岸', '和平島夕照步道', '崁仔頂老街', '廟口夜市', '基隆港東岸圓環', '海洋廣場水岸大道', '中正公園觀景台', '暖暖溫泉老街', '基隆港商港大樓', '海洋科技博物館廣場', '崁仔頂魚市', '奠濟宮', '八斗子漁港', '仁愛市場', '正濱漁港彩色屋', '和平島公園', '暖暖親水公園', '潮境智能海洋館', '基隆文化中心', '七堵貨櫃場'],
    labels: ['中正公園觀景步道', '基隆港商港大樓', '崁仔頂魚市', '奠濟宮廟口', '忠一路 / 基隆車站', '八斗子漁港', '仁愛市場', '正濱漁港彩色屋', '暖暖親水公園', '七堵貨櫃場'],
    outer: [['安樂區', '山坡老公寓・機車行'], ['西岸碼頭', '港邊倉庫・魚市'], ['七堵貨櫃場', '貨櫃車道・倉庫'], ['信義區東岸', '港景大樓・天橋'], ['仁愛市場周邊', '騎樓巷弄・老公寓'], ['中山區山城', '坡道巷弄・老眷村'], ['八斗子海岸', '漁港・海風步道']],
    ring: ['中山起點', '七堵貨櫃場', '東岸港區', '八斗子', '安樂山坡', '西岸碼頭'],
    customers: ['崁仔頂魚販', '廟口鼎邊趖老闆', '港務碼頭工人', '仁愛市場壽司師傅', '正濱彩色屋民宿主人', '海科館研究員', '暖暖老街阿嬤', '貨櫃場夜班司機', '八斗子漁船船長', '撐傘的通勤族']
  },
  YILAN: {
    en: 'Yilan',
    roads: { northGate: '宜蘭火車站圓環', northBlvd: '光復路大道', crossN: '民族路', crossC: '中山路', crossS: '神農路', westRing: '環河', eastRing: '東港', southBlvd: '冬山河水岸大道', riverside: '宜蘭河堤觀景道', oldStreet: '康樂街老街', finance: '舊城西路金融街', market: '東門夜市大道', main: '復興路' },
    river: '蘭陽溪',
    region: '宜蘭',
    city: '宜蘭', town: '羅東', pass: '北宜',
    landmarks: ['宜蘭河水岸', '蘭陽溪口夕照道', '幾米廣場老街', '東門夜市', '宜蘭火車站圓環', '冬山河水岸大道', '太平山觀景台', '礁溪溫泉', '蘭陽博物館', '宜蘭運動公園廣場', '南方澳漁港魚市', '礁溪協天廟', '頭城外澳海灘', '羅東夜市', '宜蘭酒廠老街', '冬山河親水公園', '三星蔥田', '宜蘭傳藝中心', '羅東文化工場', '利澤工業區'],
    labels: ['太平山觀景步道', '蘭陽博物館', '南方澳漁港魚市', '礁溪協天廟', '中山路 / 宜蘭車站', '頭城外澳海灘', '羅東夜市', '宜蘭酒廠老街', '三星蔥田', '利澤工業區'],
    outer: [['壯圍海岸', '田邊老厝・機車行'], ['蘭陽溪河岸', '老街屋・醬菜行'], ['利澤工業區', '廠房・夜班宵夜'], ['羅東市區', '商圈・夜市天橋'], ['五結冬山', '綠蔭田埂・老公寓'], ['礁溪頭城', '溫泉旅館・山腳老社區'], ['三星員山', '蔥田・山腳村落']],
    ring: ['礁溪起點', '利澤工業區', '羅東商圈', '三星蔥田', '壯圍海岸', '蘭陽溪岸'],
    customers: ['礁溪溫泉旅館櫃台', '三星蔥油餅阿伯', '羅東夜市攤商', '牛舌餅老店師傅', '南方澳鯖魚船長', '冬山河划船教練', '傳藝中心表演者', '北宜公路重機騎士', '宜蘭酒廠釀酒師', '外澳衝浪教練']
  },
  HUALIEN: {
    en: 'Hualien',
    roads: { northGate: '花蓮火車站圓環', northBlvd: '國聯一路大道', crossN: '林森路', crossC: '中正路', crossS: '中華路', westRing: '美崙', eastRing: '海岸', southBlvd: '花蓮港水岸大道', riverside: '美崙溪河堤觀景道', oldStreet: '將軍府老街', finance: '公園路金融街', market: '東大門夜市大道', main: '中山路' },
    river: '花蓮溪',
    region: '花蓮',
    city: '花蓮', town: '東大門', pass: '蘇花',
    landmarks: ['美崙溪水岸', '七星潭夕照步道', '將軍府老街', '東大門夜市', '花蓮火車站圓環', '花蓮港水岸大道', '清水斷崖觀景台', '瑞穗溫泉', '遠雄海洋公園摩天輪', '花蓮文創園區廣場', '花蓮港漁市', '慈惠堂', '七星潭月牙灣', '自強夜市', '松園別館', '美崙山公園', '鯉魚潭', '光復糖廠', '花蓮鐵道文化園區', '和平工業區'],
    labels: ['太魯閣清水斷崖', '遠雄海洋公園', '花蓮港漁市', '慈惠堂廟埕', '中山路 / 花蓮車站', '七星潭月牙灣', '自強夜市', '松園別館', '鯉魚潭', '和平工業區'],
    outer: [['吉安鄉', '田邊老厝・機車行'], ['美崙溪河岸', '老街屋・麻糬店'], ['和平工業區', '水泥廠・砂石車道'], ['花蓮港濱', '港景飯店・觀光大道'], ['美崙社區', '綠蔭巷弄・老公寓'], ['新城太魯閣', '峽谷口・原民部落'], ['壽豐鯉魚潭', '湖畔・山腳村落']],
    ring: ['新城起點', '和平工業區', '花蓮港濱', '鯉魚潭', '吉安田邊', '美崙溪岸'],
    customers: ['曾記麻糬店員', '公正包子排隊遊客', '太魯閣登山客', '砂石車司機', '七星潭民宿主人', '東大門夜市原民烤肉攤', '慈濟志工', '鯉魚潭划船教練', '賞鯨船船長', '東華大學學生']
  }
};

export const COUNTY_PLACE_IDS = Object.keys(RAW);

// Names for one county. `null` fields mean "keep the names the world was built with".
export function countyPlaces(countyId) {
  return RAW[countyId] || RAW.TAIPEI;
}

// The world map's region labels for a county, as { text, x, z, color }.
export function worldMapLabels(countyId) {
  const { labels } = countyPlaces(countyId);
  return WORLD_MAP_LABEL_SPOTS.map((spot, i) => ({ ...spot, text: `【${labels[i]}】` }));
}

function nearest(list, x, z) {
  let best = null, bestD = Infinity;
  for (const p of list) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Rename the world's places in place. The first call remembers the built
// names, so switching back to TAIPEI restores them exactly.
export function applyCountyPlaces(countyId, { landmarks = [], destinations = [], outerDistricts = [], ringCheckpoints = [] } = {}) {
  const places = countyPlaces(countyId);
  for (const l of landmarks) l.baseName ??= l.name;
  for (const d of destinations) d.baseName ??= d.name;
  for (const d of outerDistricts) { d.baseName ??= d.name; d.baseSub ??= d.sub; }

  for (const l of landmarks) {
    const i = LANDMARK_IDS.indexOf(l.id);
    l.name = places.landmarks && i >= 0 ? places.landmarks[i] : l.baseName;
  }
  outerDistricts.forEach((d, i) => {
    const o = places.outer?.[i];
    d.name = o ? o[0] : d.baseName;
    d.sub = o ? o[1] : d.baseSub;
  });
  destinations.forEach((d, i) => {
    if (!places.customers) { d.name = d.baseName; return; }
    const spot = d.pos || d;
    const near = nearest(landmarks, spot.x, spot.z);
    d.name = `${near ? near.name : places.region} ${places.customers[i % places.customers.length]}`;
  });
  const last = ringCheckpoints.length - 1;
  ringCheckpoints.forEach((c, i) => {
    if (i < last) c.name = places.ring[i] ?? c.name;
  });
  return places;
}

// Road names for the blue sign, or null for Taipei (keep the built-in signs).
export function countyRoads(countyId) {
  const p = countyPlaces(countyId);
  return p.roads ? { ...TAIPEI_ROADS, ...p.roads, en: p.en } : null;
}

// Names the story script reads (StoryScript.js): the city and the shop's
// neighbourhood, the mountain road Ah-Qiang is famous on, and every road name.
export function storyPlaces(countyId) {
  const p = countyPlaces(countyId);
  return {
    id: RAW[countyId] ? countyId : 'TAIPEI',
    city: p.city, town: p.town, pass: p.pass, region: p.region, river: p.river,
    ring: p.ring[0].replace(/起點$/, ''),
    roads: { ...TAIPEI_ROADS, ...(p.roads || {}) }
  };
}
