import {applyHandling,catalog,equip,model} from './MotorPool.js';
import {contracts} from './Pursuit.js';
import {bodyColor,repaintRide} from '../models/RideModels.js';
import {upgrades,paints,crewPaint,estimate,install,tune,valueText} from './Tuning.js';
import {workshopView} from './WorkshopView.js';

const $=id=>document.getElementById(id);
const copy=t=>({levels:t.levels.slice(),color:t.color});
export function workshop(factory,wallet,rider,fleet,brake,sound,near,onPursuit){
  const panel=$('garage'),entry=$('garageLink'),buy=$('fitParts'),t=wallet.tuning;
  let view,slot,choice;
  function apply(){
    tune(rider,t.levels);applyHandling(rider,fleet.active);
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
  const pool=wallet.pool;
  let tab,selected,level;
  function listButton(title,sub,active,disabled,fn){
    const b=document.createElement('button'),label=document.createElement('small');
    b.disabled=disabled;b.setAttribute('aria-pressed',active);
    b.textContent=title;label.textContent=sub;b.append(label);b.onclick=fn;
    $('bayList').append(b);
  }
  function display(next){
    tab=next;
    const chase=tab==='chase',parts=tab==='parts';
    for(const button of $('bayTabs').children)button.setAttribute('aria-pressed',button.dataset.tab===tab);
    $('garageTitle').textContent=parts?'島嶼機車行':'午夜車行';
    $('partsPanel').hidden=!parts;$('bayPanel').hidden=parts;
    $('balance').textContent='$'+wallet.cash;
    $('bayHint').textContent='';
    if(parts){
      view.select(slot.id);$('garageModel').textContent=slot.name;
      choice=copy(t);refresh();return;
    }
    const list=$('bayList'),action=$('bayAction');
    list.replaceChildren();list.classList.toggle('fleet',!chase);
    if(chase){
      view.select('patrol');
      const j=contracts[level],pending=wallet.story.report!==null;
      $('garageModel').textContent='交通警察　／　巡邏車';
      $('bayIntro').textContent=pending?'街坊已報警，請先按 E 處理糾紛。':'三場試車全勝，免費入手美式巡航。';
      contracts.forEach((c,i)=>{
        const best=pool.times[i];
        listButton('0'+(i+1)+'　'+c.title+'　'+c.goal+' m',c.limit+' 秒　／　'+
          (best?'最佳 '+best.toFixed(1)+' 秒':i>pool.times.length?'未解鎖':'首勝 $'+c.prize),level===i,i>pool.times.length,
          ()=>{level=i;display(tab);});
      });
      $('bayDetail').textContent='騎滿 '+j.goal+' m，再領先警車 '+j.gap+' m 持續 3 秒。也可利用街角遮蔽視線，保持至少 15 m 距離。\n警車貼近時低速超過 2.4 秒就會被攔下。';
      action.disabled=pending;
      action.textContent='騎 '+slot.name+' 出發　→';
      action.onclick=()=>{
        if(wallet.story.report!==null||!panel.open)return;
        panel.close();onPursuit(level);
      };
      const inputs=window.matchMedia('(pointer:coarse), (max-width:780px)').matches?
        '按住油門，左右轉向，點衝刺加速。':'W 油門　A / D 轉向　Q 衝刺　Esc 暫停。';
      $('bayHint').textContent=inputs+'試車失敗不扣錢，外送任務繼續計時。';
    }else{
      const bike=model(selected),owned=pool.owned[selected],locked=bike.price===null&&!owned;
      const price=owned?0:bike.price;
      view.select(selected);view.preview(paints[t.color][1]);
      $('garageModel').textContent=bike.name;
      $('bayIntro').textContent='已收藏 '+catalog.filter(x=>pool.owned[x.id]).length+' / '+catalog.length+'　·　愛車 '+(model(pool.favorite)?.name??'尚未指定');
      for(const b of catalog){
        const sub=b.id===pool.favorite?'★ 愛車':pool.owned[b.id]?'已入庫':b.price===null?'追逐限定':'$'+b.price;
        listButton(b.name,sub,b.id===selected,false,()=>{selected=b.id;display(tab);});
      }
      $('bayDetail').textContent=bike.style+'　／　起步 '+Math.round(bike.launch*100)+'%　轉向 '+Math.round(bike.turn*100)+'%';
      const current=slot.id===selected&&slot.personal&&pool.favorite===selected;
      action.disabled=locked||current||price>wallet.cash;
      action.textContent=locked?'完成全部追逐試車解鎖':current?'目前使用中':price>wallet.cash?'還差 $'+(price-wallet.cash):
        price?'購買並換車　$'+price:'免費換車並設為愛車';
      action.onclick=()=>{
        if(!panel.open||!equip(wallet,slot,selected))return;
        if(fleet.active)rider.mesh.userData.setVehicle(selected);
        apply();sound.playUpgradeChime();display(tab);
        $('bayHint').textContent='已換成'+bike.name+'，下次進城也會在身邊。';
      };
      $('bayHint').textContent='換車時保留原有改裝與外送單。車庫車有專屬操控加成，再次換裝免費。';
    }
  }
  for(const button of $('bayTabs').children)button.onclick=()=>display(button.dataset.tab);
  function open(initial='parts'){
    if(document.querySelector('dialog[open]')||rider.isCrashed||Math.abs(rider.getSpeedKmH())>=3)return false;
    slot=near();if(!slot)return false;
    brake();$('tools').open=false;
    view??=workshopView(factory,$('turntable'));
    selected=pool.favorite??'haomai';
    level=Math.min(contracts.length-1,pool.times.length);
    display(initial);panel.showModal();panel.scrollTop=0;$('garageOptions').scrollTop=0;
    return true;
  }
  buy.onclick=()=>{
    if(!panel.open||!install(wallet,choice))return;
    slot.visited=true;apply();sound.playUpgradeChime();
    refresh('安裝完成，已套用至自由騎乘。');
  };
  $('undoParts').onclick=()=>{choice=copy(t);refresh();};
  $('garageExit').onclick=()=>panel.close();
  entry.onclick=()=>open();
  panel.onclose=()=>{brake();entry.blur();};
  window.addEventListener('keydown',e=>{
    if(!panel.open)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')return;
    e.stopImmediatePropagation();
    if(['i','z'].includes(e.key.toLowerCase())&&!e.repeat)panel.close();
  },true);
  return {panel,apply,open,frame:renderer=>view.frame(renderer)};
}
