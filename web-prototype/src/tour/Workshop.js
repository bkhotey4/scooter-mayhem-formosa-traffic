import {bodyColor,repaintRide} from '../models/RideModels.js';
import {upgrades,paints,crewPaint,estimate,install,tune,valueText} from './Tuning.js';
import {workshopView} from './WorkshopView.js';

const $=id=>document.getElementById(id);
const copy=t=>({levels:t.levels.slice(),color:t.color});
export function workshop(factory,wallet,rider,fleet,brake,sound,near){
  const panel=$('garage'),entry=$('garageLink'),buy=$('fitParts'),t=wallet.tuning;
  let view,slot,choice;
  function apply(){
    tune(rider,t.levels);
    fleet.finish=paints[t.color][1];
    if(fleet.active)repaintRide(rider.mesh,fleet.finish);
  }
  apply();
  const rows=upgrades.map((part,i)=>{
    const row=document.createElement('div');
    row.className='partRow';
    const title=document.createElement('div'),name=document.createElement('strong'),stat=document.createElement('span');
    name.textContent=part.label;title.append(name,stat);row.append(title);
    const levels=document.createElement('div');
    for(let j=0;j<=2;j++){
      const b=document.createElement('button');b.dataset.part=i;b.dataset.grade=j;
      b.onclick=()=>{choice.levels[i]=j;refresh();};
      levels.append(b);
    }
    row.append(levels);$('partList').append(row);
    return {stat,levels};
  });
  const colors=paints.map(([name,hex],i)=>{
    const b=document.createElement('button');
    b.setAttribute('aria-label',name);b.title=name;b.dataset.paint=i;
    b.onclick=()=>{choice.color=i;refresh();};
    $('paintList').append(b);
    return b;
  });
  function refresh(message=''){
    for(const [i,{stat,levels}] of rows.entries()){
      const part=upgrades[i],from=t.levels[i],to=choice.levels[i];
      stat.textContent=part.stat+'　'+valueText(i,from)+(from===to?'':' → '+valueText(i,to));
      [...levels.children].forEach((b,j)=>{
        const price=part.price.slice(t.owned[i],j).reduce((a,n)=>a+n,0);
        b.textContent=(j?'Lv.'+j:'原廠')+(price?' $'+price:'');
        b.setAttribute('aria-pressed',j===to);
      });
    }
    colors.forEach((b,i)=>{
      b.style.backgroundColor='#'+(paints[i][1]??bodyColor(slot.id)).toString(16).padStart(6,'0');
      b.setAttribute('aria-pressed',i===choice.color);
    });
    const locked=choice.color===crewPaint&&!t.colors[crewPaint];
    $('paintName').textContent=paints[choice.color][0]+(locked?'　車隊限定':t.colors[choice.color]?'':'　$80');
    view.preview(paints[choice.color][1]);
    const price=estimate(t,choice);
    $('balance').textContent='$'+wallet.cash;
    buy.disabled=price===null||price>wallet.cash;
    buy.textContent=locked?'尚未解鎖':price===null?'已裝備':price>wallet.cash?'還差 $'+(price-wallet.cash):price?'確認安裝　$'+price:'免費換裝';
    $('garageNote').textContent=message||(locked?'在手機 V 打開夜班車隊，贏下三場對決即可免費換裝。':price>wallet.cash?'可接外送 F 或追垃圾車 U 賺獎金。':'自由騎乘全車共用，已購配件免費換裝。');
  }
  function open(){
    if(document.querySelector('dialog[open]')||rider.isCrashed||Math.abs(rider.getSpeedKmH())>=3)return;
    slot=near();if(!slot)return;
    brake();$('tools').open=false;
    view??=workshopView(factory,$('turntable'));
    view.select(slot.id);
    $('garageModel').textContent=slot.name;
    choice=copy(t);refresh();panel.showModal();panel.scrollTop=0;
  }
  buy.onclick=()=>{
    if(!panel.open||!install(wallet,choice))return;
    slot.visited=true;apply();sound.playUpgradeChime();
    refresh('安裝完成，已套用至自由騎乘。');
  };
  $('undoParts').onclick=()=>{choice=copy(t);refresh();};
  $('garageExit').onclick=()=>panel.close();
  entry.onclick=open;
  panel.onclose=()=>{brake();entry.blur();};
  window.addEventListener('keydown',e=>{
    if(!panel.open)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')return;
    e.stopImmediatePropagation();
    if(e.key.toLowerCase()==='i'&&!e.repeat)panel.close();
  },true);
  return {panel,apply,open,frame:renderer=>view.frame(renderer)};
}
