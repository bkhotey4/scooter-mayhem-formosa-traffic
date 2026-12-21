import { crewPaint } from './Tuning.js';

// These races share the closed course. Gates use the same coordinates for
// scoring, the overhead markers and the pre-gate distance counter.
export const duels=[
  {id:0,rival:2,from:0,to:680,limit:36,pace:21.5,side:1,prize:220,
   title:'通化拾燈',tag:'紅燈籠',color:'#ff9eca',gates:[435,512,597],needed:2,
   line:'我家賣豆花，收攤才有空騎。通化街那三盞燈，你能帶幾盞回來？',
   goal:'岔路靠右進通化夜市，壓中至少 2 個燈籠下的金色箭頭，搶先抵達。',
   tip:'提早靠右進夜市，看到下一盞燈就切線。',won:'豆花我請！阿哲在市府那頭等你。'},
  {id:1,rival:1,from:670,to:1370,limit:34,pace:26.5,side:1,prize:320,
   title:'市府追光',tag:'測速門',color:'#ffcf64',gates:[850,1160,1320],needed:2,
   line:'來幫我試試這三座計時門。每道門前那一下油門，最有意思。',
   goal:'以 110 km/h 以上通過至少 2 座測速門，搶先抵達。右側市府快線有加速帶。',
   tip:'先壓箭頭蓄能，在門前約 35 公尺衝刺。',won:'漂亮！這麼晚了還在跑的，只剩小晴。'},
  {id:2,rival:0,from:0,to:1810,limit:68,pace:30.5,side:-1,prize:600,
   title:'雨夜封王',tag:'雨戰',color:'#60f8e9',gates:[],needed:0,
   line:'送完最後一單了。雨還沒停，敢跟我跑一趟 101 嗎？',
   goal:'在雨中擊敗小晴。濕地轉向回正較慢，提早收方向。兩個岔路的快線依序在左、右。',
   tip:'走信義快線與市府快線，衝刺留給直線。',won:'車隊給你留了位置。到改裝行換上我們的極光青吧！'}
];
export const speedGate=110;
export function restoreCrew(raw){
  const times=[];
  for(const d of duels){
    const t=raw?.times?.[d.id];
    if(!Number.isFinite(t)||t<(d.to-d.from)/43||t>d.limit)break;
    times.push(t);
  }
  return {times,supper:raw?.supper===true};
}
export const unlocked=(crew,i)=>Number.isInteger(i)&&i>=0&&i<duels.length&&i<=crew.times.length;
export function checkGate(run,cue){
  const d=run.duel;
  const x=d.gates[run.checked];
  if(x===undefined||run.distance<x)return;
  run.checked++;
  const hit=d.id===0?run.side===1&&run.lastPad===x:run.speed*3.6>=speedGate;
  if(!hit&&run.checked-run.gates>d.gates.length-d.needed)run.done=true;
  if(hit)run.gates++;
  cue(hit?'gateWin':'gateMiss');
}
export function awardDuel(wallet,run){
  if(!run.done||run.result)return run.result;
  const d=run.duel,crew=wallet.crew;
  if(!d||duels[d.id]!==d||!unlocked(crew,d.id))return;
  const reached=run.distance>=d.to&&run.time<=d.limit;
  const reason=run.missedRoute?'錯過通化夜市':run.checked-run.gates>d.gates.length-d.needed?d.tag+'不足':
    !reached?'時間到':run.gates<d.needed?d.tag+'不足':run.rank!==1?'對手搶先抵達':'';
  const win=!reason,best=crew.times[d.id];
  const first=win&&!best,record=win&&(!best||run.time<best);
  const reward=win?(first?d.prize:Math.floor(d.prize/4))+run.coins:0;
  if(win){
    if(record)crew.times[d.id]=run.time;
    if(d.id===duels.length-1)wallet.tuning.colors[crewPaint]=true;
    wallet.cash+=reward;
    wallet.save();
  }
  return run.result={win,first,record,reason,reward};
}
