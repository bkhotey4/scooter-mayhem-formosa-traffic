import { SoundManager } from '../audio/SoundManager.js';
import { metres } from './Geo.js';

export function tourAudio(el) {
  const sound=new SoundManager();
  const button=el('sound'), test=el('testSound');
  const channels=['master','sfx','music'];
  function sync() {
    const v=sound.getVolumes();
    const playing=sound.ctx?.state==='running'&&!v.muted&&v.master>0;
    button.textContent=playing?'靜音':'開聲';
    button.title=playing?'關閉遊戲聲音':'開啟遊戲聲音';
    for(const key of channels)el('vol-'+key).value=Math.round(v[key]*100);
  }
  function unlock() {
    if(!sound.initialized) {
      sound.init();
      if(!sound.initialized){button.textContent='無音訊';return;}
      sound.ctx.addEventListener('statechange',sync);
      sound.startBGM();
      sound.playUiClick();
    } else if(sound.ctx.state!=='running')sound.resumeContext();
    sync();
  }
  for(const event of ['pointerdown','keydown','click'])window.addEventListener(event,e=>{
    if(e.isTrusted&&e.target!==button&&e.target!==test&&sound.ctx?.state!=='running')unlock();
  },true);
  function enable() {
    unlock();
    if(!sound.initialized)return;
    if(sound.muted)sound.toggleMute();
    const v=sound.getVolumes();
    if(!v.master)sound.setVolume('master',0.7);
    if(!v.sfx)sound.setVolume('sfx',0.8);
    sound.playStationChime();
    sync();
  }
  test.onclick=enable;
  button.onclick=()=>{
    if(button.textContent==='靜音'){sound.toggleMute();sync();}
    else enable();
    button.blur();
  };
  for(const key of channels)el('vol-'+key).oninput=e=>{
    sound.setVolume(key,Number(e.target.value)/100);
    sync();
  };
  sync();
  let walked=0,anchor,lastCart,lastStops,weather;
  function step(distance,run) {
    walked+=Math.abs(distance);
    if(walked>=0.76){walked%=0.76;sound.playFootstep(run);}
  }
  function update(dt,p,rider,vehicle,neighbours,cart,stops,active,busy,patrol) {
    if(!sound.initialized)return;
    if(!anchor||Math.hypot(p.x-anchor.x,p.z-anchor.z)>2) {
      anchor={...p,scale:metres(p)};
      lastStops=undefined;
    }
    const local=q=>({x:(q.x-anchor.x)*anchor.scale,z:(q.z-anchor.z)*anchor.scale});
    if(lastCart!==cart||lastStops!==stops) {
      const zones=(stops||[]).map(s=>({...local(s),id:'stop'+s.i,kind:'station',radius:23}));
      if(cart)zones.push({...local(cart),id:'food',kind:'market',radius:25});
      sound.setZones([],zones);
      lastCart=cart;lastStops=stops;
    }
    const light=el('light').value;
    if(weather!==light) {
      sound.setWeather({day:'DAY',sunset:'DUSK',night:'NIGHT'}[light]);
      weather=light;
    }
    const pos=local(p),heading=rider.heading,nearby=[],signals=[];
    if(active) {
      for(const a of neighbours.actors)if(a.active&&!a.walk) {
        const x=(a.x-p.x)*anchor.scale,z=(a.z-p.z)*anchor.scale,dist=Math.hypot(x,z);
        if(dist<60)nearby.push({ref:a,...local(a),dist,speed:a.speed,kind:a.scooter?'scooter':a.kind===1?'heavy':'car',
          side:(-x*Math.cos(heading)+z*Math.sin(heading))/Math.max(1,dist)});
      }
      nearby.sort((a,b)=>a.dist-b.dist);
      for(const c of neighbours.crowd.crossings)if(c.phase?.stop)signals.push({...local(c),state:'RED',timer:c.phase.seconds});
    }
    const speedKmH=vehicle?rider.getSpeedKmH():0;
    sound.tick(dt,{pos,heading,active,sirenPos:patrol?local(patrol):null,engineId:vehicle?.id,onFoot:!vehicle,speedKmH,nearby:nearby.slice(0,5),signals,
      hour:light==='night'?22:light==='day'?12:18,musicIntensity:patrol?1:busy?0.8:Math.min(0.6,speedKmH/120)});
    if(!vehicle||!active)sound.updateEngine(0,false);
  }
  return {sound,step,update};
}
