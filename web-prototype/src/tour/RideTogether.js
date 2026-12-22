import {NightFare,passengers,fareRoute} from './NightFare.js';
import {fareView} from './FareView.js';
import {stops} from './Transit.js';
import {direction} from './SideTrips.js';

const $=id=>document.getElementById(id);
function label(id,t){if($(id).textContent!==t)$(id).textContent=t;}
const rank=n=>'★'.repeat(n)+'☆'.repeat(3-n);

export function rideTogether(scene,factory,bike,wallet,sound,brake,context){
  const panel=$('fareDialog'),hud=$('fareHud'),link=$('fareLink');
  let city=null,route,run=null,index=0,view,tracked=false,cap=true,started=false,fade=0;
  function hide(){
    view?.hide();link.hidden=true;
    if(!run)hud.hidden=true;
  }
  function reset(){
    if(panel.open)panel.close();
    view?.leave();run=null;city=null;tracked=false;hide();
    document.body.classList.remove('carrying');
  }
  function bind(s){
    if(!s.city)return false;
    if(city!==s.city){
      reset();city=s.city;index=wallet.fares.count%3;
      route=fareRoute(city,city.region?.stops||stops);
    }
    return true;
  }
  const span=s=>Math.hypot(city.x(s.p)-route[0].x,city.z(s.p)-route[0].z);
  function near(){
    const s=context();
    return !!(s.ready&&city&&s.city===city&&!run&&span(s)<(s.mounted?10:4.7));
  }
  function track(i){
    const s=context();
    if(!bind(s))return;
    if(Number.isInteger(i))index=i;
    tracked=true;link.blur();s.focus();
    if(near())talk();
  }
  function talk(){
    const s=context();
    if(!near()||document.querySelector('dialog[open]'))return false;
    if(s.mounted&&Math.abs(s.rider.getSpeedKmH())>=3){s.note('停穩再跟乘客說話。');return true;}
    if(wallet.job){s.note('先完成外送，或按 F 取消委託再載人。');return true;}
    if(wallet.story.report!==null||s.busy)return false;
    view??=fareView(scene,factory,bike);
    const person=passengers[index],record=wallet.fares;
    const old=record.people&(1<<index)?'你就是上次撿到皮夾的人！我再多給 $25。':record.stars[index]?'又見面了！':'';
    const next=(index+1)%3;
    s.say(person.name+'　／　'+person.title+'　'+rank(record.stars[index]),
      old+person.hello+'　先到「'+route[1].name+'」。'+person.goal+'。',
      [['戴好安全帽，出發',board],['找'+passengers[next].name,()=>{index=next;talk();}],['我先逛逛',()=>{tracked=false;}]],
      null,view.guest(city,route,index));
    return true;
  }
  function board(){
    const s=context();
    if(!s.ready||s.city!==city||!s.mount(route[0].x)){s.note('候車亭旁暫時沒有空位，稍後再試。');return;}
    run=new NightFare(index,city.id,route);tracked=false;started=false;cap=true;fade=0;
    view.board(index);link.hidden=true;hud.hidden=false;
    document.body.classList.add('carrying');s.focus();brake();
    sound.playStationChime();update();
  }
  function finish(){
    const s=context();
    brake();view.leave();
    if(run.stage==='paid')view.goodbye(index,city.x(s.p)+1.7);
    run=null;hud.hidden=true;document.body.classList.remove('carrying');
    index=(index+1)%3;s.focus();
  }
  function ask(title,story,options,photo=''){
    if(!photo)brake();
    panel.classList.toggle('print',!!photo);$('farePic').hidden=!photo;
    if(photo)$('farePic').src=photo;
    label('fareTitle',title);label('fareText',story);
    const box=$('fareAnswers');box.replaceChildren();
    options.forEach(([name,act],i)=>{
      const b=document.createElement('button');b.textContent=(i+1)+'　'+name;
      b.onclick=()=>{panel.close();if(!photo)brake();sound.playUiClick();act();};box.append(b);
    });
    panel.showModal();
    box.firstChild.focus({preventScroll:true});
  }
  function takePhoto(){
    if(!run||run.stage!=='riding'||panel.open)return;
    const s=context(),kph=s.rider.speed*3.6;
    let image;
    try{image=view.snap(s.renderer,s,run);}catch{/* A lost render target should leave the trip playable. */}
    if(!image){run.say('這張沒拍到，再試一次。');return;}
    $('farePhoto').blur();sound.playCameraShutter();
    const bonus=kph>=25&&kph<=50&&run.comfort>=75;
    const tip=bonus?'穩騎入鏡，送達時加 $60。':'時速 25～50、舒適度至少 75，送達時可加 $60。';
    ask('雙載旅拍　／　'+run.person.name,tip+' 每位乘客保留最近選的一張，完成接送後可在手機查看。',
      [['留下這張',()=>{run.keepPhoto(image,kph);run.say('拍得真好！');}],['繼續騎，不換照片',()=>{}]],image);
  }
  function cashOut(){
    const r=run.settle(wallet);if(!r)return;
    const text=r.extra?run.person.ending:'就送到這裡，感謝你啦！';
    sound.playCash();
    ask(run.person.name+'　'+rank(r.stars)+'　+$'+r.pay,
      text+'\n'+(r.personal?'完成乘客心願':'下次挑戰乘客心願')+(r.first?'　／　首次在'+(city.region?.name||'台北')+'接送 +$50':'')+
      (r.reunion?'　／　還皮夾的謝禮 +$25':'')+(r.photo?'　／　穩騎旅拍 +$60':'')+
      (run.snapshot?'\n按 V 打開「深夜雙載」查看合照。':'')+'\n累計 '+wallet.fares.count+' 趟　／　錢包 $'+wallet.cash,
      [['回街上',finish],['再找一位乘客',()=>{finish();track(index);}]]);
  }
  function arrive(){
    sound.playConvenienceDoorbell();
    if(run.leg===2){cashOut();return;}
    ask('抵達'+run.target.name+'　／　'+run.person.name,run.person.next+'\n再騎 '+Math.round(route[2].x-route[1].x)+
      ' m 到「'+route[2].name+'」，基本報酬從 $75 變 $220。若舒適度歸零，整趟不計酬。',
      [['多載一段',()=>{run.extend();started=false;fade=0;sound.playStationChime();update();}],['就在這裡下車，結算',cashOut]]);
  }
  function quit(){
    if(!run||panel.open)return;
    ask('先讓乘客下車？','提前結束這一趟不會拿到報酬。',[['繼續騎',()=>{}],['結束接送',finish]]);
  }
  function switchCap(){cap=!cap;$('fareCap').blur();sound.playUiClick();update();}
  function recover(){
    if(!run||panel.open)return;
    const s=context();
    if(s.mount(city.x(s.p)))run.say('重新起步吧，注意前面的車。');
    brake();$('fareReset').blur();
  }
  function update(){
    if(!run)return;
    const s=context(),r=run,who=r.person;
    const to=city.at(r.target.x,r.target.z);
    label('fareWho',who.name+'　／　'+(r.leg===1?'第一站':'加碼行程'));
    label('fareDest',r.target.name+'　'+direction(s.p,to,s.rider.heading,city.scale));
    label('fareGoal',r.id===0?(r.remaining?'末班車倒數 '+r.remaining+' 秒':'錯過末班車，仍可送達'):
      r.id===1?'平穩送達　舒適度 ≥ 85':'時速 25～50　'+r.steady.toFixed(1)+' / '+r.need+' 秒');
    label('fareCalm','舒適 '+Math.ceil(r.comfort));
    $('fareMood').style.width=r.comfort+'%';
    hud.classList.toggle('rough',r.comfort<55);
    hud.classList.toggle('ready',s.rider.speed*3.6>=25&&s.rider.speed*3.6<=50&&r.comfort>=75);
    label('farePhoto',r.snapshot?'重拍 P':'旅拍 P');
    label('fareCue',!started?'W 或油門起步　／　停穩 0.8 秒送達':r.hold?'乘客正在確認站名…':r.range<8?'已到站，按住煞車':
      cap&&r.obstacle?'前方有人車，減速中　／　可按 R 換車道':
      r.message?'「'+r.message+'」':r.range<36?'前方黃標，準備靠邊停車':!r.snapshot&&r.steady>=2?'現在按 P 拍雙載照，可加 $60':'看小地圖黃點　／　C 換視角');
    label('fareCap',cap?'限速 45 ✓':'自由油門');
    $('fareCap').setAttribute('aria-pressed',String(cap));
  }
  function step(dt,impact){
    if(!run||panel.open)return;
    const s=context(),r=s.rider;
    if(!started&&Math.abs(r.speed)>.02)started=true;
    if(!started)return;
    fade+=dt;
    const state=run.advance(dt,{x:city.x(s.p),z:city.z(s.p),kph:r.speed*3.6,impact,
      braking:!!(r.keys[' ']||r.keys.s||r.keys.arrowdown)});
    if(impact&&run.cooldown===1.6)sound.playDeny();
    if(state==='arrived')arrive();
    else if(state==='refused'){
      sound.playDeny();
      ask(run.person.name+'　／　臨時下車','這樣坐太不舒服了。我自己回去，這趟就到這裡吧。',[['讓乘客下車',finish]]);
    }
  }
  function draw(now,dt){
    const s=context();
    if(!s.ready||!bind(s)){hide();return;}
    const d=span(s);
    if(!view&&d<127)view=fareView(scene,factory,bike);
    if(view)view.draw(s,route,index,run,now/1000,dt);
    if(run){update();return;}
    link.hidden=s.busy;
    const here=near();
    link.classList.toggle('near',tracked||here);
    label('fareLink',here?'深夜雙載 · '+passengers[index].name+' E':(tracked?'取消追蹤':'深夜雙載')+'　'+direction(s.p,city.at(route[0].x,route[0].z),s.rider.heading,city.scale));
  }
  function radar(ctx){
    if(!city||(!run&&!tracked&&link.hidden))return;
    const q=run?.target||route[0],s=context();
    const x=q.x-city.x(s.p),z=q.z-city.z(s.p);
    const f=Math.max(1,Math.abs(x)/154,Math.abs(z)/95);
    if(f>1&&!tracked&&!run)return;
    const a=x/f,b=z/f;
    if(run||tracked){
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(a,b);ctx.lineWidth=3;
      ctx.strokeStyle='#acffed';ctx.setLineDash([6,5]);ctx.stroke();ctx.setLineDash([]);
    }
    ctx.fillStyle=run?'#ffbd39':'#68f2e0';ctx.beginPath();ctx.arc(a,b,10,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#182434';ctx.font='bold 13px sans-serif';ctx.fillText(run?String(run.leg):'搭',a-6,b+5);
  }
  function frameCamera(camera,x,z,mode){
    if(mode)return;
    const farewell=view?.farewell;
    if(!run&&farewell&&city&&farewell.age<2.5){
      const s=context();
      if(s.mounted&&Math.abs(s.rider.speed)<.2){
        const gap=13.61-city.z(s.p);
        camera.position.set(-2.44,1.6,-1.67);
        camera.lookAt(1.1,1.12,gap*.63);
      }
    }
    if(!run)return;
    const side=panel.open?3.48:3.48*Math.max(0,1-fade/1.7)**2;
    const back=4.84-side*.74;
    camera.position.set(-x*back+z*side,2.6-side*.282,-z*back-x*side);
    camera.lookAt(x*(6.4-1.84*side),1.1,z*(6.4-1.84*side));
  }
  link.onclick=()=>{link.blur();if(near())talk();else tracked=!tracked;};
  $('fareCap').onclick=switchCap;$('fareQuit').onclick=quit;$('fareReset').onclick=recover;
  $('farePhoto').onclick=takePhoto;
  panel.oncancel=e=>e.preventDefault();
  window.addEventListener('keydown',e=>{
    if(!run||e.altKey||e.metaKey||e.ctrlKey)return;
    const k=e.key.toLowerCase();
    if(panel.open){
      e.stopImmediatePropagation();
      if(!e.repeat&&/^[12]$/.test(k))$('fareAnswers').children[Number(k)-1]?.click();
      return;
    }
    if(['w','a','s','d','arrowup','arrowdown','arrowright','arrowleft',' ','h','c'].includes(k))return;
    e.stopImmediatePropagation();
    if(e.repeat)return;
    if(k==='r')recover();
    if(k==='escape'||k==='g')quit();
    if(k==='e')switchCap();
    if(k==='p')takePhoto();
  },true);
  return {draw,hide,reset,step,talk,track,radar,near,frameCamera,
    get active(){return !!run;},get limited(){return run&&cap;},get trip(){return run;},
    get shelterZone(){return city&&view?(view.farewell?city.at(view.farewell.x,13.61):city.at(route[0].x,route[0].z)):null;},
    get stop(){return route?.[0];}};
}
