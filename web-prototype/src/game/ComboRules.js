// Which combo events are tricks the rider pulled off, and which are things the
// street simply hands out for riding past (food stalls, temples, shop boosts).
// Only tricks build the chain multiplier and buy time; street encounters still
// pop up, keep their own effect (boost, repair, blessing) and add their points.

const TRICK = /閃避|鬼切|鑽車縫|鑽縫|剪刀腳|擦身|翹孤輪|繞錐|飛越|追焦|酒測零檢出|衝破|喇叭|垃圾車|待轉|禮讓行人|甩尾|圓環|偷跑|鑽流水席|平交道|破風|尾流|水漂|走鋼索|匯流|緊迫盯人|躍江|起飛|騰空|越堤|極限穿梭|滑移|壓車|高雄式左轉|滯空|超車|突圍|外環檢查點|外環挑戰|炸邯鄲|闖紅燈/;
// Titles that contain a trick word but need nothing from the rider.
const NOT_TRICK = /百鴿|eTag|高鐵|減速丘|施工鋼板/;

export function isTrick(title) {
  return TRICK.test(title) && !NOT_TRICK.test(title);
}
