import * as T from 'three';
import {Pursuit,settlePursuit,contracts} from './Pursuit.js';
import {metres,nearest} from './Geo.js';
import {halo} from './NightCity.js';

const $=id=>document.getElementById(id);
const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};

// Render a low resolution rear view only while the player is in a chase.
// Its mirrored UVs leave culling and the main camera's projection untouched.
function mirrorView(){
  const target=new T.WebGLRenderTarget(448,112);
  const rear=new T.PerspectiveCamera(22,4,.2,120);
  const plane=new T.PlaneGeometry(2,2);
  plane.scale(-1,1,1);
  const panel=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const quad=new T.Mesh(plane,new T.MeshBasicMaterial({map:target.texture,side:T.DoubleSide,depthTest:false}));
  cam.position.z=1;panel.add(quad);
  const sky=new T.Color();
  let last=-Infinity;
  return (renderer,scene,yaw,now)=>{
    if(now-last>=65||now<last){
      last=now;
      const x=Math.sin(yaw),z=Math.cos(yaw);
      rear.position.set(-x*1.3,1.75,-z*1.3);
      rear.lookAt(-x*18,1.07,-z*18);
      const auto=renderer.shadowMap.autoUpdate,bg=scene.background;
      scene.background=sky.setHex($('light').value==='night'?0x17223a:0xa78092);
      renderer.shadowMap.autoUpdate=false;
      try{renderer.setRenderTarget(target);renderer.render(scene,rear);}
      finally{renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=auto;scene.background=bg;}
    }
    const r=$('pursuitCam').getBoundingClientRect();
    if(!r.width)return;
    renderer.setViewport(r.left,innerHeight-r.bottom,r.width,r.height);
    renderer.setScissor(r.left,innerHeight-r.bottom,r.width,r.height);
    renderer.setScissorTest(true);
    try{renderer.render(panel,cam);}
    finally{renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight);}
  };
}
function cruiser(factory){
  const car=factory.createPolicePatrolCar(),lens=halo();
  const glow=[0xff244b,0x237aff].map((color,i)=>{
    const light=new T.Sprite(new T.SpriteMaterial({map:lens,color,depthWrite:false,
      transparent:true,blending:T.AdditiveBlending}));
    light.position.set(i?.43:-.43,1.74,-.22);light.scale.setScalar(3.9);
    car.add(light);return light;
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(2.36,4.63),new T.MeshBasicMaterial({
    color:0x101322,transparent:true,opacity:.46,depthWrite:false}));
  shadow.position.y=.03;shadow.rotation.x=-Math.PI/2;car.add(shadow);
  const {lightbarRed:red,lightbarBlue:blue}=car.userData;
  return {car,blink(t){
    const on=Math.floor(t*3)%2===0;
    red.material.emissiveIntensity=on?4:.1;blue.material.emissiveIntensity=on?.1:4;
    glow[0].visible=on;glow[1].visible=!on;
  }};
}

export function patrol(scene,factory,wallet,rider,sound,brake,context){
  const stop=$('chaseStop'),hud=$('wanted');
  let run=null,anchor,scale,unit,mirror,siren=false;
  function world(q){return {x:anchor.x+q.x/scale,z:anchor.z+q.z/scale};}
  function audio(play){
    if(play&&!siren&&sound.initialized&&!sound.muted&&!sound.sirenStopping){
      sound.playPoliceSiren();siren=!!sound.sirenOsc;
    }else if(!play&&siren){sound.stopPoliceSiren();siren=false;}
  }
  function hide(){
    audio(false);brake();hud.hidden=true;unit.car.visible=false;
    rider.isNitro=false;rider.nitroTimer=0;
    document.body.classList.remove('pursuit');run=null;
  }
  function start(level){
    if(run||document.querySelector('dialog[open]'))return false;
    const c=context();
    if(!c.canRide||(level===-1)!==(wallet.story.report!==null))return false;
    if(level===-2&&!wallet.mart?.debt)return false;
    if(level!==-1&&level!==-2&&(!contracts[level]||level>wallet.pool.times.length))return false;
    if(!c.mount(level))return false;
    brake();
    const {p,roads,wall}=context();
    anchor={...p};scale=metres(p);
    const road=nearest(roads,p),h=road?.heading??rider.heading;
    const heading=h+(Math.cos(h-rider.heading)<0?Math.PI:0);
    let lead=21;
    for(let d=5;d<=21;d+=2){
      const q=world({x:-Math.sin(heading)*d,z:-Math.cos(heading)*d});
      if(wall(q)||!nearest(roads,q,28/scale,{scale,margin:1})){lead=Math.max(5,d-2);break;}
    }
    run=new Pursuit(level,heading,lead);
    if(!unit){unit=cruiser(factory);scene.add(unit.car);mirror=mirrorView();}
    unit.car.visible=true;
    hud.hidden=false;document.body.classList.add('pursuit');
    $('tools').open=false;
    $('callOff').blur();sound.playCountdownTick(0);
    draw();audio(true);
    return true;
  }
  function menu(title,copy,buttons){
    set('chaseHeading',title);set('chaseText',copy);
    const box=$('chaseChoices');box.replaceChildren();
    for(const [label,fn] of buttons){
      const button=document.createElement('button');
      button.textContent=label;button.onclick=()=>{stop.close();fn();};
      box.append(button);
    }
    stop.showModal();box.firstElementChild.focus();
  }
  function finish(reason){
    if(!run)return;
    if(reason)run.outcome=reason;
    const r=run,level=r.level,result=settlePursuit(wallet,r);
    hide();
    if(!result)return;
    const {amount,win,record,first}=result;
    if(win)sound.playCash();else sound.playDeny();
    const title=win?'成功甩開警車':r.outcome==='left'?'離開試車區':r.outcome==='timeout'?'追逐時間到':
      r.outcome==='caught'?'被警車攔下':'已靠邊停車';
    const summary=r.job.title+'　'+Math.floor(r.distance)+' m　／　'+r.time.toFixed(1)+' 秒';
    let copy=level===-2?(win?'警車跟丟了。下次到超商要先補繳 $'+wallet.mart.debt+'。':'商品已追回，扣除 $'+Math.abs(amount)+'。'):
      level===-1?(win?'這次沒被攔下，街坊仍在生氣。':'處理街坊糾紛，扣除 $'+Math.abs(amount)+'。'):
      win?'試車獎金 +$'+amount+(record?'　個人最佳！':''):'留意行人，切到空曠車道再衝刺。試車失敗不扣錢。';
    if(first&&level===contracts.length-1)copy+='\n美式巡航已入庫，按 Z 即可免費換車。';
    const choices=[];
    if(level>=0){
      if(win&&level<contracts.length-1)choices.push(['下一場　'+contracts[level+1].title,()=>start(level+1)]);
      if(win&&level===contracts.length-1)choices.push(['打開個人車庫',()=>context().depot('owned')]);
      choices.push(['再試一次',()=>start(level)]);
    }
    choices.push(['回到街上',brake]);
    menu(title,summary+'\n'+copy+'\n錢包　$'+wallet.cash,choices);
  }
  function pause(){
    if(!run||stop.open)return;
    audio(false);rider.keys={};
    if(rider.hornPressed){rider.hornPressed=false;sound.hornUp();}
    menu('暫停追逐',run.job.title+'　·　已騎 '+Math.floor(run.distance)+' m\n'+
      (run.level===-2?'停車將追回商品，最多扣 $'+(wallet.mart.debt+50)+'。':run.level===-1?'靠邊接受處分最多扣 $50。':'結束試車不扣錢。'),
      [['繼續騎乘',()=>audio(true)],[run.level<0?'靠邊接受處分':'結束試車',()=>finish('stopped')]]);
  }
  function boost(){
    if(run&&!stop.open&&run.boost(Math.abs(rider.speed))){
      rider.isNitro=true;rider.nitroTimer=run.dash;sound.playDriftBoost();
    }
  }
  function tick(dt){
    if(!run||stop.open)return;
    const {p,wall,traffic}=context(),pos={x:(p.x-anchor.x)*scale,z:(p.z-anchor.z)*scale};
    const c=run.car;
    let covered=false;
    if(run.gap>=14&&run.distance>=run.job.goal-2){
      for(let i=1;i<8;i++){
        if(wall(world({x:c.x+(pos.x-c.x)*i/8,z:c.z+(pos.z-c.z)*i/8}))){covered=true;break;}
      }
    }
    const blocked=traffic(world(c),world({x:c.x+Math.sin(c.heading)*2.8,z:c.z+Math.cos(c.heading)*2.8}));
    run.step(dt,pos,rider.speed,covered,blocked);
    if(run.outcome)finish();else{audio(true);draw();}
  }
  function draw(){
    const {p}=context(),j=run.job,c=run.car,range=Math.floor(run.gap);
    unit.car.position.set(c.x-(p.x-anchor.x)*scale,.02,c.z-(p.z-anchor.z)*scale);
    unit.car.rotation.y=c.heading;unit.blink(run.time);
    set('stars','★'.repeat(run.heat)+'☆'.repeat(3-run.heat));
    set('gapText','警車 '+range+' m');set('chaseTime',Math.max(0,j.limit-run.time).toFixed(1)+' s');
    const remaining=Math.ceil(j.goal-run.distance);
    const alert=run.hold>0;
    const bar=$('escapeBar');
    let label,progress,color;
    if(alert){
      label='警車逼近　'+(2.4-run.hold).toFixed(1)+' 秒後攔停';progress=run.hold/2.4;color='#ff6257';
    }else if(remaining>0){
      label=j.title+'　再騎 '+remaining+' m';progress=run.distance/j.goal;color='#ffcc51';
    }else{
      label=run.cooling?'脫離追蹤　再撐 '+(3-run.evade).toFixed(1)+' 秒':'拉開至 '+j.gap+' m 或轉彎離開視線';
      progress=run.evade/3;color='#63ffdb';
    }
    hud.classList.toggle('danger',alert);set('targetText',label);
    bar.style.width=progress*100+'%';bar.style.backgroundColor=color;
    $('jumpStart').classList.toggle('ready',run.charge>=100);
    set('charge',run.dash>0?'衝刺中':run.charge>=100?(Math.abs(rider.speed)<2?'先加速':'已就緒'):Math.floor(run.charge)+'%');
  }
  function radar(ctx){
    if(!run)return;
    const {x,z}=unit.car.position;
    ctx.fillStyle=Math.floor(run.time*3)%2?'#328aff':'#ff485d';
    ctx.beginPath();ctx.arc(x,z,8,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
  }
  stop.oncancel=e=>{e.preventDefault();stop.close();if(run)audio(true);else brake();};
  $('jumpStart').onclick=()=>{boost();$('jumpStart').blur();};$('callOff').onclick=pause;
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('keydown',e=>{
    if(!run&&!stop.open)return;
    const k=e.key.toLowerCase();
    if(!stop.open&&['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright',' ','h','c'].includes(k))return;
    e.stopImmediatePropagation();
    if(stop.open||e.repeat)return;
    if(k==='q')boost();
    if(k==='escape'){e.preventDefault();pause();}
  },true);
  return {start,tick,radar,finish,stop,get active(){return !!run;},get run(){return run;},
    get siren(){return run?world(run.car):null;},
    mirror(renderer,now){if(run)mirror(renderer,scene,rider.heading,now);}};
}
