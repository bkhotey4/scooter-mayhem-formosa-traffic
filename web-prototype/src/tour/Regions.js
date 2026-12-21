import {project,metres,starts} from './Geo.js';

// Fictional compact neighbourhoods, anchored to the same start points as
// connected mode. Distances, street layouts and taxi stops are game content.
const districts=[
  ['台北','信義路','tower',0,'安和口 光復口 世貿廣場 101廣場','珍珠奶茶'],
  ['台南','府城老街','gate',2,'赤崁街口 神農巷 西市場 安平夕照','棺材板'],
  ['高雄','港都大道','port',1,'美麗島 愛河畔 駁二碼頭 西子灣','旗魚黑輪'],
  ['台中','綠川大道','wheel',0,'舊車站 綠川 柳川橋 逢甲夜市','太陽餅'],
  ['基隆','海港路','port',1,'港邊廣場 廟口 崁仔頂 正濱漁港','鼎邊銼'],
  ['新北','板橋大道','wheel',2,'板橋車站 府中 林家花園 新月橋','芋圓'],
  ['桃園','航空大道','wind',0,'站前商圈 景福宮 藝文廣場 航空城','豆干'],
  ['新竹市','風城大道','wind',1,'東門城 護城河 城隍廟 南寮漁港','米粉'],
  ['新竹縣','竹北大道','hills',2,'竹北站 文化公園 豆子埔溪 客家庄','擂茶'],
  ['苗栗','山城小路','hills',2,'山城站前 貓裏巷 桐花坡 木雕街','粄條'],
  ['彰化','八卦山路','gate',0,'站前街口 扇形車庫 孔廟口 鹿港老街','肉圓'],
  ['南投','茶園公路','hills',1,'南投市集 中興新村 茶山口 湖畔碼頭','紅茶'],
  ['雲林','斗六大道','wind',2,'斗六車站 太平老街 農產市集 虎尾糖廠','花生糖'],
  ['嘉義市','林森大道','gate',0,'噴水圓環 文化夜市 林業村 北門驛','雞肉飯'],
  ['嘉義縣','故宮大道','hills',2,'太保市集 蒜頭糖廠 南院廣場 布袋港','方塊酥'],
  ['屏東','南國大道','beacon',1,'屏東車站 彩虹街 鹽埔漁港 恆春海角','蓮霧'],
  ['宜蘭','蘭陽大道','hills',2,'宜蘭車站 東門夜市 河濱公園 礁溪溫泉','蔥油餅'],
  ['花蓮','洄瀾海岸路','beacon',1,'市區廣場 東大門 松園街口 七星潭','麻糬'],
  ['台東','縱谷大道','balloon',0,'鐵花村 森林公園 稻田小徑 鹿野高台','釋迦'],
  ['澎湖','菊島濱海路','beacon',1,'馬公港 中央老街 觀音亭 跨海橋頭','黑糖糕'],
  ['金門','風獅爺大道','gate',0,'金城老街 模範街 莒光樓 海岸聚落','貢糖'],
  ['連江','南竿海岸路','beacon',1,'福澳港 介壽村 山隴市集 馬港','繼光餅']
];

export const regions=districts.map(([name,road,theme,game,list,snack],id)=>{
  const [,lat,lng]=starts[id],origin=project(lat,lng),scale=metres(origin);
  const at=(x,z)=>({x:origin.x+x/scale,z:origin.z+z/scale});
  const stops=list.split(' ').map((name,i)=>({name,i,...at([0,250,650,1110][i],9.85)}));
  return {id,name,road,theme,game,snack,origin,scale,at,stops};
});

export function districtMap(region) {
  const {id,at,theme,road,stops}=region;
  const roads=[],trees=[],blocks=[],water=[],signals=[];
  const coast=theme==='port'||theme==='beacon';
  const urban=theme==='wheel'||id===2;
  let seed=6721+id*3029;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const xs=[-285,-164,-62,72];
  while(xs.at(-1)<1330)xs.push(xs.at(-1)+98+Math.round(rand()*74));
  const zs=coast?[0,96,202,324]:[-260,-151,-75,0,91,208,311];
  if(coast)water.push([at(-590,-19),at(1810,-19),at(1810,-640),at(-590,-640)]);
  for(const [i,x] of xs.entries())for(const [j,z] of zs.entries()){
    const end=xs[i+1],back=zs[j+1],a=at(x,z);
    if(end!==undefined){
      const r={a,b:at(end,z),width:z===0?24:10+2*(id%3),name:z===0?road:stops[i%4].name+'街'};
      roads.push(r);
      if(z===0){
        r.crossing=x===-62?81:35;r.wave=(i*7+id*3)%36;
        signals.push(a);
        for(let n=x+22;n<end-14;n+=23+rand()*8){
          if(Math.abs(n-x-r.crossing)<5)continue;
          trees.push(at(n,15.2));
          if(!coast)trees.push(at(n,-15.2));
        }
      }
    }
    if(back===undefined)continue;
    if(i===0||i===xs.length-1||i%4!==id%4||z===0||back===0)
      roads.push({a,b:at(x,back),width:i%3?11:16,name:stops[i%4].name+'路'});
    if(end===undefined)continue;
    // Leave an open plaza around the local landmark, with a view from spawn.
    if(back===0&&x<180&&end>0)continue;
    const front=z===0?19:11,rear=back===0?19:11;
    for(let l=x+12;l<end-23;){
      const right=Math.min(end-11,l+10+rand()*18);
      const t=z+front+rand()*3,b=back-rear-rand()*2;
      const height=(urban?14:6)+rand()*(urban?41:theme==='gate'?7:15);
      blocks.push({height,points:[at(l,t),at(right,t),at(right,b),at(l,b)]});
      l=right+rand()*2+.45;
    }
  }
  return {roads,blocks,trees,water,signals};
}
