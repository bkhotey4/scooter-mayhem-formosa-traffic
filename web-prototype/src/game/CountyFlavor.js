// Local colour for the picked county: the names of things the shared game
// was written with Taipei (and one Taichung) name for. Courier titles, the
// time-of-day modes, the daily challenges named after them, and where the
// food comes from. Mechanics, ids and review lines are untouched.
import { storyPlaces } from './CountyPlaces.js';
import { LEVELS } from './Career.js';
import { TIME_MODES } from './TimeWeatherSystem.js';
import { DAILY_CHALLENGES } from './ShiftManager.js';
import { CARGO_TYPES } from './GameMode.js';

// Where each dish is famous: [boba, shaved ice, fried chicken, beef noodles].
const FOOD_SPOTS = {
  TAIPEI: ['公館', '士林夜市', '師大夜市', '永康街'],
  HSINCHU: ['清大夜市', '北門街', '城隍廟口', '東門市場'],
  TAICHUNG: ['四維街', '一中街', '逢甲', '第二市場'],
  TAINAN: ['國華街', '孔廟前', '花園夜市', '保安路'],
  KAOHSIUNG: ['新堀江', '六合夜市', '瑞豐夜市', '鹽埕'],
  KEELUNG: ['信二路', '仁愛市場', '廟口夜市', '孝三路'],
  YILAN: ['礁溪', '東門夜市', '羅東夜市', '宜蘭酒廠旁'],
  HUALIEN: ['自強夜市', '公正街', '東大門夜市', '中華路']
};

export function countyFlavor(countyId) {
  const p = storyPlaces(countyId);
  const taipei = p.id === 'TAIPEI';
  const [boba, ice, chicken, noodles] = FOOD_SPOTS[p.id] || FOOD_SPOTS.TAIPEI;
  const nightMarket = p.roads.market.replace(/大道$/, '');
  const modes = {
    DUSK: `${p.river}黃昏`,
    MIDNIGHT: taipei ? '通化深夜' : `${nightMarket}深夜`,
    RAIN_NIGHT: taipei ? '西門雨夜' : `${p.town}雨夜`
  };
  return {
    titles: { 4: taipei ? '西門快遞員' : `${p.town}快遞員`, 6: `${p.pass}過彎王`, 8: `${p.city}傳說外送員` },
    modes,
    challenges: { rain_rush: modes.RAIN_NIGHT, midnight_money: modes.MIDNIGHT },
    cargo: {
      boba: `${boba}黑糖珍珠鮮奶兩杯`,
      shaved_ice: `${ice}滿料八寶全糖挫冰`,
      fried_chicken: `${chicken}大雞排+甜不辣`,
      beef_noodles: `${noodles}紅燒牛肉麵`
    }
  };
}

const MODE_ICON = { DUSK: '🌅', MIDNIGHT: '🌃', RAIN_NIGHT: '🌧️' };

// Rename the shared tables in place; every screen reads them by reference.
export function applyCountyFlavor(countyId) {
  const f = countyFlavor(countyId);
  for (const l of LEVELS) if (f.titles[l.level]) l.title = f.titles[l.level];
  for (const [id, name] of Object.entries(f.modes)) if (TIME_MODES[id]) TIME_MODES[id].name = `${MODE_ICON[id]} ${name}`;
  for (const c of DAILY_CHALLENGES) if (f.challenges[c.id]) c.title = f.challenges[c.id];
  for (const c of CARGO_TYPES) if (f.cargo[c.id]) c.name = f.cargo[c.id];
  return f;
}
