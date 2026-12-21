import {loop,names,mode,segment,islands,district} from './IslandRoad.js';
import {intercityView} from './IntercityView.js';

const $=id=>document.getElementById(id);
const distances=m=>m>999?(m/1000).toFixed(1)+' km':Math.round(m)+' m';
const duration={高鐵:8,火車:11,渡輪:12};

export function connections(wallet,sound,brake,state,arrive){
  const panel=$('connections'),hud=$('roadLink'),route=$('crossScene');
  let aim=0,trip=null,draw=null,notice='',until=0;
  function message(msg){
    notice=msg;until=performance.now()+5200;
  }
  function guide(city,p,yaw){
    hud.hidden=!city;
    if(!city)return;
    const dir=aim||(Math.sin(yaw)<0?-1:1);
    const gate=city.gates.find(g=>g.dir===dir);
    let hint='渡輪接駁';
    if(gate){
      const lateral=Math.abs(city.z(p));
      hint=lateral>17?'回主幹道 '+distances(lateral):
        (aim&&Math.sin(yaw)*aim<-.2?'迴轉往':Math.abs(Math.sin(yaw))<.55?'往':'前往')+names[gate.target]+' '+distances(Math.abs(city.x(p)-gate.edge));
    }
    hud.textContent=performance.now()<until?notice:'跨城 K　'+names[city.id]+' · '+hint;
  }
  function travel(id) {
    const {city}=state();
    if(!panel.open||!city||city.id===id||trip)return;
    const service=mode(city.id,id);
    trip={id,service,seconds:duration[service],elapsed:0};
    draw??=intercityView();
    brake();panel.close();
    document.body.classList.add('aboard');route.hidden=false;
    $('tripLabel').textContent=service+'　'+names[city.id]+' → '+names[id];
    $('tripTimer').textContent=trip.seconds+' 秒';$('tripMeter').value=0;
    if(service==='渡輪')sound.playFerryHorn();else sound.playTrainRide(trip.seconds);
  }
  function open(){
    const {city,p}=state();
    if(!city||trip||document.querySelector('dialog[open]'))return;
    brake();$('tools').open=false;
    $('connectionCity').textContent=names[city.id]+'出發';
    const n=wallet.links.filter(Boolean).length;
    $('roadCount').textContent='公路 '+n+' / 19';
    $('roadMeter').value=n;
    const lanes=$('roadLanes');lanes.replaceChildren();
    for(const gate of city.gates){
      const b=document.createElement('button'),dir=gate.dir;
      const id=segment(city.id,gate.target);
      b.textContent=(dir===1?'順行 → ':'← 逆行 ')+names[gate.target]+'　'+distances(Math.abs(gate.edge-city.x(p)));
      const small=document.createElement('small');
      small.textContent=wallet.links[id]?'✓ 已走過 · 顯示方向':'首次通行 +$120 · 顯示方向';
      b.append(small);
      b.onclick=()=>{
        panel.close();
        const east=dir===1;
        message('沿主幹道往小地圖'+(east?'右':'左')+'側，穿隧道到'+names[gate.target]);
        aim=aim===dir?0:dir;
        if(!aim)message('已解除方向提示');
      };
      lanes.append(b);
    }
    $('roadNote').textContent=city.gates.length?
      '沿主幹道穿過隧道，順逆向共用路段紀錄。走完 19 段另得 $1,500。':
      '離島沒有公路隧道。選一班渡輪回本島，或前往另一座島。';
    const list=$('tickets');list.replaceChildren();
    const destinations=[...loop,...islands].filter(id=>id!==city.id);
    for(const service of ['高鐵','火車','渡輪']){
      const routes=destinations.filter(id=>mode(city.id,id)===service);
      if(!routes.length)continue;
      const section=document.createElement('section');
      const title=document.createElement('h3');title.textContent=service+'　'+duration[service]+' 秒';
      section.append(title);
      for(const id of routes){
        const b=document.createElement('button');
        b.textContent=names[id];b.dataset.city=id;b.onclick=()=>travel(id);
        section.append(b);
      }
      list.append(section);
    }
    panel.showModal();panel.scrollTop=0;
  }
  function frame(renderer,aspect,dt){
    if(!trip)return;
    const t=trip;t.elapsed=Math.min(t.seconds,t.elapsed+dt);
    $('tripMeter').value=t.elapsed/t.seconds;
    $('tripTimer').textContent=Math.ceil(t.seconds-t.elapsed)+' 秒';
    draw(renderer,t.service,t.elapsed/t.seconds,aspect,$('light').value);
    if(t.elapsed>=t.seconds){
      if(wallet.job)wallet.job.elapsed+=t.seconds;
      trip=null;route.hidden=true;document.body.classList.remove('aboard');
      const to=district(t.id);
      arrive({to,point:to.at(0,5),dir:1,service:t.service});
      sound.playStationChime();
    }
  }
  function clear(){aim=0;until=0;notice='';}
  hud.onclick=open;
  $('closeLinks').onclick=()=>panel.close();
  panel.onclose=()=>{brake();hud.blur();};
  window.addEventListener('keydown',e=>{
    if(!trip&&!panel.open)return;
    e.stopImmediatePropagation();
    if(panel.open&&e.key.toLowerCase()==='k'&&!e.repeat){e.preventDefault();panel.close();}
  },true);
  return {panel,open,guide,frame,message,clear,get riding(){return !!trip;}};
}
