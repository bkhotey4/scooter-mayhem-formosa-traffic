import * as T from 'three';
import { SideTrips, direction, trips } from './SideTrips.js';
import { metres } from './Geo.js';
import { cast } from './StreetStories.js';

export function tripBoard(el,wallet,sound,brake,locals,neighbours) {
  const side=new SideTrips(wallet),dialog=el('sideMenu'),actions=el('sideActions');
  const framing=el('framing'),snap=el('snap'),link=el('sideLink');
  let requested=false,nextOffer=100,offer='',until=0;
  function panel(title,detail) {
    brake();
    el('tools').open=false;
    el('sideTitle').textContent=title;
    el('sideDetail').textContent=detail;
    actions.replaceChildren();
    el('postcard').hidden=el('saveShot').hidden=true;
    if(!dialog.open)dialog.showModal();
  }
  function choice(label,run,detail='',locked=false) {
    const b=document.createElement('button');
    b.textContent=label;
    if(detail){
      const hint=document.createElement('small');
      hint.textContent=detail;b.append(hint);
    }
    b.disabled=locked;b.onclick=run;actions.append(b);
  }
  function open(avenue) {
    if(side.id!==-1) {
      panel(trips[side.id][0],link.textContent+'。'+trips[side.id][2]);
      choice('繼續任務',()=>dialog.close());
      choice('放棄支線，保留跑腿訂單',()=>{reset();dialog.close();});
      return;
    }
    const stamps=trips.filter((_,i)=>wallet.sideStamps&(1<<i)).length;
    panel('沿途任務　'+stamps+'/3','可與跑腿同時進行。重玩獎金減半，換地點會中止進行中的任務。');
    trips.forEach(([name,_,detail],i)=>{
      const locked=(i===2&&!avenue)||(i===0&&(!locals[0].station||!locals[1].station));
      const status=wallet.sideStamps&(1<<i)?'✓　':'';
      choice(status+name+'　+$'+side.reward(i),()=>{
        if(!side.start(i,avenue))return;
        offer='';dialog.close();sound.playAppNotification();
      },locked?'請切換到「信義路・台北 101」接取。':detail,locked);
    });
  }
  function reset(){side.reset();requested=false;offer='';nextOffer=100;framing.hidden=true;}
  function advance(event) {
    const title=trips[side.id]?.[0],reward=side.advance(event);
    if(!reward)return;
    framing.hidden=true;
    panel(title+'　+$'+reward,'任務完成，獎金已存入錢包。'+(wallet.job?' 你的跑腿訂單還在，可以繼續送件。':''));
    sound.playCash();
  }
  function target(){return side.id===0?locals[side.stage]:null;}
  function closeTo(p) {
    const a=target();
    return a?.active&&Math.hypot(a.x-p.x,a.z-p.z)*metres(p)<=3.2;
  }
  function interact(p) {
    if(!closeTo(p))return false;
    if(side.stage===0) {
      panel('阿春嬤','「添福伯剛才來吃冰，走了才發現桌上有個黑色小圓筒。他說裡頭有三十六張信義路的回憶，拜託你拿去給他！」');
      choice('收下小圓筒，去找添福伯',()=>{advance('clue');dialog.close();sound.playUiClick();});
    } else {
      panel('添福伯','「我拍了整條街的老店，東西沒送洗就弄丟了！阿春嬤說你幫我帶了什麼？」');
      for(const item of ['鏡頭蓋','一捲底片','記憶卡'])choice(item,()=>{
        if(item==='一捲底片')advance('film');
        else el('sideDetail').textContent='「是以前相機用的，拍完 36 張，還要去相館沖洗。再想想？」';
      });
    }
    return true;
  }
  function hud(p,heading,mounted,paused,travelled) {
    link.hidden=paused;
    if(side.id===0) {
      link.textContent=(mounted?'下車找':'找')+cast[side.stage]+' · '+(closeTo(p)?'互動 E':direction(p,target(),heading,metres(p)))+'　›';
    } else if(side.id===1)link.textContent='追焦小黃 · 停穩對準計程車 P　›';
    else if(side.id===2)link.textContent=['雙鐵 0/2 · 到車站搭車','雙鐵 1/2 · 轉台鐵快車','雙鐵 1/2 · 轉捷運'][side.stage]+'　›';
    else {
      if(travelled>=nextOffer) {
        offer=trips[Math.floor((nextOffer-100)/150)%2][0];
        nextOffer=travelled+150;until=performance.now()+8000;
        sound.playAppNotification();
      }
      link.textContent=offer&&performance.now()<until?'新邀請 · '+offer+' B　›':'沿途任務 B · 失物／街拍／雙鐵　›';
    }
  }
  function shoot(){if(side.id===1)requested=true;}
  function frame(camera,canvas,stopped) {
    framing.hidden=side.id!==1;
    if(framing.hidden)return;
    const aim=new T.Vector3();
    const ready=stopped&&neighbours.actors.some(a=>{
      if(!a.active||a.walk||a.kind!==0||!a.group.visible)return false;
      aim.copy(a.group.position);aim.y+=0.95;
      if(aim.distanceTo(camera.position)>45)return false;
      aim.project(camera);
      return Math.abs(aim.x)<=0.56&&Math.abs(aim.y)<=0.54&&Math.abs(aim.z)<1;
    });
    framing.classList.toggle('ready',ready);
    snap.textContent=!stopped?'先煞停':ready?'小黃入鏡！拍照 P':'等小黃進框 · P';
    if(!requested)return;
    requested=false;
    if(!ready){sound.playUiClick();return;}
    sound.playCameraShutter();
    advance('taxi');
    try {
      el('postcard').src=el('saveShot').href=canvas.toDataURL('image/png');
      el('postcard').hidden=el('saveShot').hidden=false;
    } catch {el('sideDetail').textContent+=' 瀏覽器無法匯出相片。';}
  }
  snap.onclick=shoot;
  el('closeSide').onclick=()=>dialog.close();
  dialog.onclose=()=>{brake();link.blur();snap.blur();};
  return {side,dialog,open,hud,interact,closeTo,target,advance,reset,frame,shoot};
}
