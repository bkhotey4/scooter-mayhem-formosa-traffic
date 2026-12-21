import {Exposure,booth,aunt,lift,gap,burst,palette,titles} from './Exposure.js';
import {photoCorner} from './PhotoCorner.js';
import {skyDeck} from './SkyDeck.js';
import {district} from './IslandRoad.js';

const $=id=>document.getElementById(id);
const city=district(0);
const local=p=>({x:city.x(p),z:city.z(p)});
const offset=(el,p)=>{el.style.left=p.x*100+'%';el.style.top=p.y*100+'%';};
const clamp=v=>Math.max(.03,Math.min(.97,v));

export function photoStory(scene,renderer,wallet,sound,rider,brake,street){
  const panel=$('filmTalk'),finder=$('finder'),banner=$('filmHud');
  let m=new Exposure(),corner,deck,focus,following=false,inside=false,progress=0,descending=false;
  let centres=[],album=[],aim={x:.5,y:.5},flash=0,wait=0,keys={},note='',hintTime=0;
  const get=()=>{const s=street();return {...s,p:local(s.point)};};
  function reset(){
    following=false;m=new Exposure();focus=null;hide();
  }
  function track(){
    if(m.stage==='done')m=new Exposure();
    following=true;
    const s=get();
    if(gap(s.p,booth)<=3.35&&m.stage==='meet'&&!s.mounted)interact();
  }
  function hide(){
    if(corner)corner.root.visible=false;
    document.body.classList.remove('onFilm');
    banner.hidden=true;
  }
  let guest=null;
  function say(who,line,options,at=null,person=null){
    brake();keys={};focus=at;guest=person;
    $('filmWho').textContent=who;$('filmLine').textContent=line;
    const buttons=$('filmAnswers');buttons.replaceChildren();
    options.forEach(([name,act],i)=>{
      const button=document.createElement('button');button.textContent=(i+1)+'　'+name;
      button.onclick=()=>{panel.close();focus=guest=null;brake();sound.playUiClick();act?.();};
      buttons.append(button);
    });
    panel.showModal();
  }
  panel.oncancel=e=>{e.preventDefault();if(!inside){panel.close();focus=guest=null;brake();}};
  function inform(text){note=text;hintTime=3.2;sound.playAppNotification();}
  function recover(){
    const missed=m.stage==='miss';
    if(!m.recover(get().p,get().mounted))return;
    sound.playCoinPickup();
    say(missed?'春姨　／　豆花攤':'小凱　／　實習攝影',
      missed?'紅帽仔剛才衝過來，把證件託我還你。他說自己拿錯了。快去搭電梯，煙火要開始了！':
      (m.assist?'春姨叫我站住，我才發現⋯⋯':'欸，等一下！')+'我們兩個的採訪證拿反了啦！這張才是你的。快上 89 樓，拍到三種煙火就能交稿。',
      [['收下採訪證，前往 101',()=>{rider.heading=Math.PI/2;}]],missed?aunt:m.runner);
  }
  function interact(){
    const s=get();
    if(!s.enabled||panel.open||inside)return false;
    const {p,mounted}=s;
    if(!following&&gap(p,booth)<3.4&&m.stage==='done')m=new Exposure();
    if(!following&&gap(p,booth)>3.35)return false;
    if(gap(p,m.target)>3.35){
      if(m.stage==='run'&&m.call(p)){inform('春姨「小凱，你給我站住！」');return true;}
      return false;
    }
    following=true;
    if(mounted){inform('停穩後按 G 下車，再按 E 互動');return true;}
    if(m.stage==='meet'){
      const greeting=wallet.album.last===1?'上次那張街坊聯展的照片，春姨還拿來當手機桌布！':wallet.album.last===2?'上次那期封面賣光啦。':'你就是來代班的攝影師吧？';
      say('阿哲　／　日光照相館',greeting+' 等等，紅帽仔拿走你的 101 採訪證了！快追，豆花攤的春姨認識他。',
        [['我去追',()=>{m.begin();rider.heading=Math.PI/2;sound.playAppNotification();}],['等一下再來',()=>{following=false;}]],booth);
    }else if(m.stage==='run'||m.stage==='miss')recover();
    else if(m.stage==='lift')enter();
    else return false;
    return true;
  }
  function enter(){
    brake();keys={};m.stage='deck';m.clock=0;m.shots=[];album=[];
    inside=true;descending=false;progress=0;wait=flash=0;aim={x:.5,y:.5};
    finder.hidden=false;document.body.classList.add('inDeck');sound.setWorldActive(false);
    $('proofs').replaceChildren();sound.playStationChime();
    deck??=skyDeck();
  }
  function leave(){
    if(descending)return;
    descending=true;keys={};sound.playStationChime();
    if(m.stage!=='done')m.stage='lift';
  }
  function publish(choice){
    const win=album.reduce((best,item)=>item.score>best.score?item:best);
    const pay=m.publish(wallet,choice,win.src);
    sound.playCash();
    const end=choice===1?'春姨把你的作品掛上了街角看板。以後每趟外送，街坊多給你 $8。':'編輯選了你的作品當封面。電梯旁已經換上這期的獨家廣告！';
    say(choice===1?'街坊聯展　／　入選':'城市週刊　／　封面',end+'　得分 '+m.score+' / 300　報酬 +$'+pay,
      [['下樓看作品',leave]]);
  }
  function choose(){
    const bonus=Math.round(m.score/3),a=wallet.album.covers;
    say('總編來電　／　'+m.score+' 分','三張都收到了。最高分那張，留給信義路的鄰居辦展，還是授權給週刊當獨家封面？',
      [['街坊聯展 $'+((a&1?60:190)+bonus)+' · 外送加碼',()=>publish(1)],
      ['賣給週刊 $'+((a&2?60:350)+bonus),()=>publish(2)],['重拍一輪',()=>{m.stage='deck';m.shots=[];album=[];$('proofs').replaceChildren();}]]);
  }
  const radius=()=>Math.min(innerWidth*.126,innerHeight*.115);
  const error=pt=>Math.hypot((pt.x-aim.x)*innerWidth,(pt.y-aim.y)*innerHeight)/radius();
  function shutter(){
    const i=m.shots.length;
    if(!inside||progress<1||descending||m.stage!=='deck'||panel.open||!centres[i]||wait>0)return;
    const score=m.snap(i,error(centres[i]));
    if(!score){sound.playDeny();wait=.29;return;}
    sound.playCameraShutter();flash=.21;wait=.38;
    // Read the WebGL drawing buffer immediately after rendering, without
    // enabling preserveDrawingBuffer or capturing the HUD.
    deck(renderer,innerWidth/innerHeight,1,m.clock,i);
    const src=renderer.domElement,c=document.createElement('canvas');c.width=384;c.height=216;
    const w=Math.min(src.width,src.height*16/9),h=w*9/16;
    const crop=(n,span,pos)=>Math.min(n-span,Math.max(0,n*pos-span/2));
    c.getContext('2d').drawImage(src,crop(src.width,w,aim.x),crop(src.height,h,aim.y),w,h,0,0,c.width,c.height);
    const image=c.toDataURL('image/jpeg',.84);
    album.push({src:image,score});
    const frame=document.createElement('span'),img=new Image();img.src=image;img.alt=titles[i]+'煙火';
    frame.append(img,'+'+score);$('proofs').append(frame);
    if(i===2)choose();
  }
  function deckFrame(dt){
    if(document.hidden)return;
    if(!panel.open){
      progress=Math.min(1,Math.max(0,progress+dt*(descending?-.57:.38)));
      if(descending&&progress===0){
        inside=false;finder.hidden=true;document.body.classList.remove('inDeck');brake();
        if(m.stage==='done'){following=false;inform('電梯旁就是你的作品');rider.heading=-2.1;}
        return;
      }
      m.clock+=dt;wait=Math.max(0,wait-dt);flash=Math.max(0,flash-dt);
      aim.x=clamp(aim.x+dt*.47*((keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)));
      aim.y=clamp(aim.y+dt*.47*((keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)));
    }
    const i=m.shots.length,ready=progress===1&&!descending&&i<3;
    centres=deck(renderer,innerWidth/innerHeight,progress,m.clock,i);
    finder.classList.toggle('aiming',ready);
    $('filmFlash').style.opacity=flash*3;
    $('deckFloor').textContent=(descending?'↓ ':progress<1?'↑ ':'')+Math.round(1+88*progress)+' F';
    $('deckHint').textContent=descending?'返回信義路':progress<1?'觀景電梯　／　上行':i===3?'底片沖印完成':(i+1)+' / 3　'+titles[i]+'煙火';
    if(!ready)return;
    const pt=centres[i],lit=burst(i,m.clock).lit,aligned=error(pt)<=1;
    finder.style.setProperty('--shot',palette[i]);
    offset($('shotRing'),pt);offset($('crosshair'),aim);
    $('shotRing').classList.toggle('lit',lit);
    $('fire').disabled=wait>0;
    $('shootHint').textContent=wait>0&&!flash?'再試一次':!lit?'等待下一發':aligned?'現在拍！':'點煙火拍照，或用方向鍵瞄準';
  }
  function aimAt(e){aim={x:clamp(e.clientX/innerWidth),y:clamp(e.clientY/innerHeight)};}
  $('shotArea').onpointerdown=e=>{e.preventDefault();aimAt(e);shutter();};
  $('shotArea').onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)aimAt(e);};
  $('fire').onclick=shutter;$('descend').onclick=leave;

  window.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if(panel.open){
      e.stopImmediatePropagation();
      if(!e.repeat&&/^[1-5]$/.test(k))$('filmAnswers').children[Number(k)-1]?.click();
      return;
    }
    if(!inside)return;
    e.stopImmediatePropagation();e.preventDefault();keys[k]=true;
    if(e.repeat)return;
    if(k==='escape')leave();
    if(k===' '||k==='e'||k==='enter')shutter();
  },true);
  window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
  window.addEventListener('blur',()=>{keys={};rider.keys={};});
  function draw(now){
    const {enabled,p,mounted}=get();
    if(!enabled){hide();return;}
    if(!corner&&gap(p,aunt)<148)corner=photoCorner(scene);
    corner?.draw(p,m,now,wallet.album);
    const close=gap(p,booth)<6;
    const show=following||close;
    banner.hidden=!show;document.body.classList.toggle('onFilm',show);
    if(!show)return;
    const stage=m.stage==='done'?'meet':m.stage;
    const goal=stage==='meet'?booth:m.target;
    const d=gap(p,goal),theta=Math.atan2(goal.x-p.x,goal.z-p.z)-rider.heading;
    const dir=Math.cos(theta)<-.7?'↶':Math.cos(theta)>.92?'↑':Math.sin(theta)>0?'←':'→';
    const who={meet:'照相館・阿哲',run:'追上紅帽仔',miss:'跟丟了，回去問春姨',lift:'101 觀景電梯'}[stage];
    const call=stage==='run'&&!m.assist&&gap(p,aunt)<=12&&m.runner.x<=1096;
    $('filmGoal').textContent=who+'　'+(d<3.35?'●':dir+' '+Math.ceil(d)+' m');
    $('filmTip').textContent=hintTime>0?note:mounted?'停穩按 G 下車':stage==='run'?(m.assist?'春姨攔住他了，靠近按 E':call?'按 E 喊春姨幫忙':'按住 W ＋ Shift 追人，靠近按 E'):
      d<=3.35?'按 E 或點下方按鈕':stage==='lift'?'沿人行道前往綠色入口':'靠近金色標記';
    $('filmAct').hidden=mounted||d>3.35&&!call;
    $('filmAct').textContent=(d>3.35?'呼叫春姨':{meet:'找阿哲',run:'攔下他',miss:'問春姨',lift:'上 89 樓'}[stage])+'　E';
    $('filmSkip').textContent=following?'暫停追蹤':'追蹤';
    $('filmSprint').hidden=mounted||d<=3.35||d>100||!following;
  }
  $('filmAct').onclick=interact;
  $('filmSkip').onclick=()=>{if(following){following=false;brake();}else track();};
  let held=false;
  $('filmSprint').onpointerdown=e=>{
    e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);held=true;
  };
  $('filmSprint').onlostpointercapture=()=>{held=false;};
  function steer(dt){
    const k=rider.keys;
    if(!following||!get().enabled)return false;
    if(!held&&!((k.w||k.arrowup)&&(k.shift||k[' '])))return false;
    if(k.a||k.d||k.arrowleft||k.arrowright||k.s||k.arrowdown)return false;
    const p=get().p,g=m.target;
    if(gap(p,g)>100)return false;
    if(gap(p,g)<1.9)return 'stop';
    const delta=Math.atan2(g.x-p.x,g.z-p.z)-rider.heading;
    const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
    rider.heading+=Math.sign(angle)*Math.min(Math.abs(angle),dt*6.8);
    return Math.abs(angle)<.58?'run':'stop';
  }
  function advance(dt){
    hintTime-=dt;
    if(!following||!get().enabled)return;
    const stage=m.stage;
    m.advance(dt);
    if(stage==='run'&&m.stage==='miss')inform('他拐進巷子了！春姨好像有話要說。');
  }
  function radar(ctx){
    const s=get();
    if(!s.enabled||!following)return;
    const x=m.target.x-s.p.x,z=m.target.z-s.p.z,f=Math.max(1,Math.abs(x)/161,Math.abs(z)/98);
    ctx.strokeStyle='#ffcd54';ctx.lineWidth=4;ctx.beginPath();ctx.arc(x/f,z/f,10,0,Math.PI*2);ctx.stroke();
  }
  function portrait(camera){
    if(panel.open&&guest){
      const {point,scale}=street();
      const x=(guest.x-point.x)*scale,z=(guest.z-point.z)*scale;
      const angle=Math.atan2(-x,-z)-.4;
      if(guest.group)guest.group.rotation.y=angle;
      else {guest.heading=angle;guest.moving=false;}
      camera.position.set(x+Math.sin(angle)*2.45,1.48,z+Math.cos(angle)*2.45);
      camera.lookAt(x,1,z);
      return;
    }
    if(!panel.open||!focus)return;
    const p=get().p,x=focus.x-p.x,z=focus.z-p.z;
    camera.position.set(x-1.84,1.66,z+2.44);
    camera.lookAt(x,1.04,z);
    if(corner)corner.mark.visible=false;
  }
  return {track,reset,interact,draw,advance,steer,radar,portrait,deckFrame,hide,say,
    get guest(){return guest;},
    get inside(){return inside;},get talking(){return panel.open;},get root(){return corner?.root;},
    get following(){return following;},get running(){return following&&m.stage==='run';},
    get clearZone(){return focus?city.at(focus.x,focus.z):null;},
    get bubble(){return following&&m.stage==='run'?city.at(m.runner.x,m.runner.z):null;}};
}
