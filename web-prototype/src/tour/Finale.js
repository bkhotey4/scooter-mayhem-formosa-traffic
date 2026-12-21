import * as T from 'three';
import {CountdownRun,length,deadline,track,heading,forks,finishRun} from './Countdown.js';
import {nightRider} from './NightRiders.js';
import {nightCity,randomSequence,halo} from './NightCity.js';
import {nightRoad} from './NightRoad.js';
import {paints} from './Tuning.js';
import {repaintRide} from '../models/RideModels.js';

const $=id=>document.getElementById(id);
const ink=(id,s)=>{const node=$(id);if(node.textContent!==s)node.textContent=s;};
const stars=n=>[1,2,4].map(i=>n&i?'★':'☆').join(' ');
function fireworks(world){
  const rand=randomSequence(101),bursts=[];
  for(let j=0;j<6;j++){
    const points=[],vel=[],count=125;
    for(let i=0;i<count;i++){
      const a=rand()*Math.PI*2,b=Math.acos(rand()*2-1),r=28+rand()*42;
      vel.push(Math.cos(a)*Math.sin(b)*r,Math.cos(b)*r,Math.sin(a)*Math.sin(b)*r);
      points.push(0,0,0);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    const m=new T.PointsMaterial({color:[0xffcc75,0x64ffed,0xff7096][j%3],transparent:true,
      blending:T.AdditiveBlending,size:11,depthWrite:false,map:halo(),fog:false});
    const p=new T.Points(g,m);
    p.frustumCulled=false;p.visible=false;world.add(p);
    bursts.push({vel,p});
  }
  return (time,title,aspect)=>{
    for(const [j,{vel,p}] of bursts.entries()){
      const t=(time+j*.68)%4.08;p.visible=time>=0&&t<1.8;
      if(!p.visible)continue;
      const x=title?(aspect<1?820:880):2335;
      const z=title?(aspect<1?87:Math.min(506,aspect*195)):-28;
      p.position.set(x-60,125+(j%3)*97,z+(j%2?-1:1)*(55+randOffset(j)));
      const attr=p.geometry.attributes.position,f=1-Math.exp(-t*2);
      for(let i=0;i<vel.length;i+=3)
        attr.setXYZ(i/3,vel[i]*f,vel[i+1]*f-18*t*t,vel[i+2]*f);
      attr.needsUpdate=true;p.material.opacity=1-t/1.8;
    }
  };
}
const randOffset=j=>j*21;
export function finale(renderer,factory,paint,wallet,rider,brake,sound,nightOrder){
  const city=nightCity(renderer,paint.road.map),cam=city.camera;
  const player=nightRider(factory,'bike_sport',0xff512d,'101',true),others=[];
  city.world.add(player.bike,player.shadow);
  const celebrate=fireworks(city.world);
  let scenery,run,phase='home',delay=0,toast='',until=0,fromHome=true,fresh=false;
  const touch=window.matchMedia('(pointer:coarse), (max-width:780px)');
  const home=$('arrival'),menu=$('raceDialog'),hud=$('nightHud');
  function state(next){
    phase=next;brake();
    menu.classList.toggle('finished',next==='result');
    hud.hidden=next!=='ride';
    document.body.classList.toggle('inFinale',next!=='home');
    document.body.classList.toggle('nightPlay',next==='ride');
    $('forward').textContent=next==='ride'?'油門':'前進';
    $('reverse').textContent=next==='ride'?'煞車':'後退';
    document.querySelector('#pads [data-key=" "]').textContent=next==='ride'?'衝刺':'煞車';
    if(next!=='ride')sound.setWorldActive(false);
  }
  function homeStats(){
    const t=wallet.countdown;
    ink('nightBest',t.best?'個人最佳 '+t.best.toFixed(2)+' 秒　'+stars(t.stars):'1.81 KM　 /　4 位車手　 /　76 秒');
    repaintRide(player.bike,paints[wallet.tuning.color][1]??0xff512d);
  }
  function page(title,description,options){
    ink('raceHeading',title);ink('raceCopy',description);
    const box=$('raceActions');box.replaceChildren();
    for(const [name,fn] of options){
      const b=document.createElement('button');b.textContent=name;b.onclick=fn;box.append(b);
    }
    if(!menu.open)menu.showModal();
    box.firstElementChild.focus();
  }
  function street(){
    menu.close();state('home');run=null;
    homeStats();
  }
  function back(){
    street();$('pickDistrict').hidden=true;$('homeMain').hidden=false;
    if(fromHome){$('resume').hidden=fresh;home.showModal();}
  }
  function intro(){
    if(phase!=='home'||(!home.open&&document.querySelector('dialog[open]')))return;
    fromHome=home.open;
    fresh=fromHome&&$('resume').hidden;
    if(fromHome)home.close();
    homeStats();state('brief');
    const controls=touch.matches?'按住油門，用左右鍵切線，滿半格按「衝刺」。':'W 加速，A、D 切線，S 煞車，滿半格按空白鍵衝刺。';
    page('信義倒數夜','小晴：「煙火前衝到 101，別讓我先到喔！」\n\n'+controls+'跟車或壓過青色箭頭蓄能。撞上紅白路障會失速。\n\n岔路靠左或靠右選路。快線自動衝刺，夜市金色箭頭每個加 $45。\n★ 限時完賽　★ 奪冠　★ 壓中 6 個箭頭',
      [['上車出發',start],['返回',back]]);
  }
  function start(){
    if(!scenery){
      scenery=nightRoad(city,factory,paint.display.map.image);
      for(const [id,color,num] of [['bike_naked',0x14ecd5,'07'],['cygnus',0xffc132,'28'],['wolf125',0xe55dca,'63']]){
        const r=nightRider(factory,id,color,num);
        city.street.add(r.bike,r.shadow);others.push(r);
      }
    }
    menu.close();state('ride');run=new CountdownRun();delay=3;until=0;
    sound.setWorldActive(true);sound.playCountdownTick(3);
  }
  function resume(){menu.close();state('ride');sound.setWorldActive(true);}
  function pause(){
    if(phase!=='ride')return;
    state('pause');
    page('暫停比賽','第 '+run.rank+' 名　·　剩餘 '+Math.ceil(length-run.distance)+' m',
      [['繼續騎乘',resume],['重新挑戰',start],['離開比賽',back]]);
  }
  function finish(){
    const r=finishRun(wallet,run);state('result');
    if(r.win){sound.playFirecrackers();sound.playCash();}else sound.playDeny();
    homeStats();
    const result=r.win?'第 '+run.rank+' 名　'+run.time.toFixed(2)+' 秒　+$'+r.reward+
      (r.record?'\n刷新個人最佳！':''):'距離終點還有 '+Math.ceil(length-run.distance)+' 公尺';
    page(r.win?run.rank===1?'搶下頭香！':'趕上煙火了！':'倒數結束',
      result+'\n'+stars(r.stars)+'　命中 '+run.hits+' 次　\n'+run.route.join(' → ')+
      '\n'+(r.win?'獎金已存入錢包，停車按 I 就能改裝。':'跟在對手正後方蓄能，壓過箭頭再衝刺。'),
      [...(fresh&&r.win?[['接散場宵夜單　+$160 起',()=>{street();nightOrder();}]]:[]),
       ['再跑一場',start],[fresh?'進入自由探索':'回到街上',street],...(fromHome?[['回主畫面',back]]:[])]);
  }
  function cue(kind){
    const labels={pad:'蓄能帶 × '+run.streak,boost:'衝刺！',expressPad:'快線加速',coin:'夜市加碼 +$45',hit:'撞上路障',market:'夜市線 · 撿金色箭頭',express:'快線 · 閃開路障'};
    toast=labels[kind];until=run.time+1.25;
    if(kind==='hit')sound.playCrashThud();
    else if(kind==='boost'||kind==='expressPad')sound.playDriftBoost();
    else if(kind==='coin')sound.playCoinPickup();
    else sound.playComboSound(run.streak);
  }
  function hudFrame(){
    const f=forks.find(f=>run.distance>=f.at-128&&run.distance<f.at);
    ink('nightClock',Math.max(0,deadline-run.time).toFixed(1));
    ink('nightRank',String(run.rank));ink('nightSpeed',Math.round(run.speed*3.6)+'');
    ink('nightDistance',Math.ceil(length-run.distance)+' m');
    ink('nightTags','× '+run.hits+'　+$'+run.coins);
    $('nightBar').style.width=run.distance/length*100+'%';
    $('nightPower').style.width=run.energy+'%';
    $('nightPower').parentElement.classList.toggle('ready',run.energy>=50);
    ink('nightTip',delay>0?(touch.matches?'按住油門　左右切線':'W 加速　A / D 切線　S 煞車'):run.time<until?toast:run.wake?'尾流蓄能中':run.energy>=50?(touch.matches?'衝刺就緒':'空白鍵衝刺'):'壓過箭頭蓄能');
    ink('nightFork',f?'↖ '+f.left+'　 '+Math.ceil(f.at-run.distance)+' m　 '+f.right+' ↗':'');
    ink('nightCount',delay>0?Math.ceil(delay)+'':run.time<.7?'GO':'');
    hud.classList.toggle('impact',run.flash>0);hud.classList.toggle('boost',run.burst>0);
  }
  function frame(dt,now){
    const title=phase==='home'||phase==='brief';
    const a=renderer.domElement.clientWidth/renderer.domElement.clientHeight;
    cam.aspect=a;
    if(title){
      const portrait=a<1;
      const z=portrait?-.13:-Math.min(1.48,a*.54);
      player.place(0,0,portrait?.57:.72,0,0);
      cam.fov=portrait?56:49;
      cam.position.set(portrait?-Math.max(4.6,2.77/a):-3.48,.83,z);
      cam.lookAt(0,portrait?1.32:1.19,z);
      for(const r of others)r.bike.visible=r.shadow.visible=false;
    }else{
      if(phase==='ride'){
        if(delay>0){
          const before=Math.ceil(delay);delay=Math.max(0,delay-dt);
          if(before!==Math.ceil(delay))sound.playCountdownTick(Math.ceil(delay));
        }else run.step(dt,rider.keys,cue);
        hudFrame();
        if(sound.initialized){
          sound.updateEngine(run.speed*3.6,!!(rider.keys.w||rider.keys.arrowup),false,run.burst>0,'bike_sport');
          sound.tick(dt,{active:true,musicIntensity:1,pos:{x:0,z:0},heading:Math.PI/2,speedKmH:run.speed*3.6});
        }
        if(run.done)finish();
      }
      const x=run.distance,z=track(x,run.side)+run.lane;
      scenery(x);
      player.place(x,z,heading(x,run.side)-run.steer*.12,-run.steer*.31*Math.min(1,run.speed/9),x);
      run.others.forEach((r,i)=>{
        const o=others[i],delta=r.distance-x,rz=track(r.distance,r.side)+r.lane;
        o.bike.visible=o.shadow.visible=delta>-4&&delta<185&&
          (Math.abs(delta)>1.75||Math.abs(rz-z)>.93);
        if(o.bike.visible)o.place(r.distance,rz,heading(r.distance,r.side),.05*Math.sin(run.time+i),r.distance);
      });
      const rear=a<1?6.6:5.55,back=track(x-rear,run.side);
      cam.position.set(x-rear,2.25+run.flash*.38,back+run.lane*.91);
      cam.fov=(a<1?73:63)+run.speed*.19+(run.burst?4:0);
      cam.lookAt(x+9,1.28+Math.max(0,(x-1620)/190)*1.62,track(x+9,run.side)+run.lane*.74);
      if(phase==='result'&&run.result.win){
        cam.position.set(x-6,.95,z-1.6);cam.lookAt(x+3,4.32,z-(a<1?1.6:4.8));
        cam.fov=73;
      }
    }
    cam.updateProjectionMatrix();
    celebrate(title||phase==='result'&&run.result.win?now/1000:-100,title,a);
    city.render(title,now,$('surface').value==='wet',title?0:run.distance/length);
  }
  $('nightStart').onclick=intro;$('nightPause').onclick=pause;$('nightLink').onclick=intro;
  $('freeMode').onclick=()=>{$('homeMain').hidden=true;$('pickDistrict').hidden=false;$('avenue').focus();};
  $('pickBack').onclick=()=>{$('homeMain').hidden=false;$('pickDistrict').hidden=true;$('freeMode').focus();};
  menu.oncancel=e=>{e.preventDefault();if(phase==='pause')resume();else back();};
  window.addEventListener('keydown',e=>{
    if(phase==='home')return;
    if(phase==='ride'){
      const key=e.key.toLowerCase();
      if(['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(key))return;
      if(!e.repeat&&(key==='escape'||key==='q')){e.preventDefault();pause();}
    }
    e.stopImmediatePropagation();
  },true);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  homeStats();
  return {frame,intro,homeStats,get active(){return phase!=='home';},get run(){return run;}};
}
