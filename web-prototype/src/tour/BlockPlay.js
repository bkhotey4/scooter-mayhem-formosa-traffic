import {MarketBlock,stops,directions,distance,standing,inShop,clamp} from './MarketBlock.js';
import {blockView} from './BlockView.js';

const $=id=>document.getElementById(id);
const ink=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s;};
const keys={w:[0,-1],s:[0,1],a:[-1,0],d:[1,0],arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]};
const captions={sunny:'小晴',coach:'拳館阿龍',till:'結帳',tea:'拿冬瓜茶',pal:'阿哲和豆花',runner:'攔下黃衣人',exit:'夜市出口'};
const hits={hit:'命中',counter:'反擊！扣 2 點',guard:'對手防住了',block:'擋住了，快出拳！',miss:'太遠了，再靠近一點',
  parry:'完美格擋！反擊加倍',hurt:'中招！注意紅色提示',dodge:'閃過了，現在反擊！'};
export function blockPlay(renderer,factory,map,wallet,brake,sound,returnHome){
  const panel=$('bazaar'),card=$('blockCard'),home=$('arrival'),stick=$('stick');
  const data=wallet.block,held=new Set(),pins={};
  let model,view,fresh,fromHome,focus='',time=0,toast=0,tip='',hitUntil=0,joystick,way='',path=[],foot=0,menu='',hitQueued=false;
  function reset(){
    held.clear();joystick=null;hitQueued=false;
    stick.firstElementChild.style.transform='none';way='';path=[];
  }
  function open(){
    if(panel.open||(!home.open&&document.querySelector('dialog[open]')))return;
    fromHome=home.open;fresh=$('resume').hidden;
    if(fromHome)home.close();
    brake();reset();view??=blockView(renderer,factory,map);
    model=new MarketBlock(wallet);time=0;toast=0;foot=0;$('waypoints').replaceChildren();ink('blockNote','');
    card.hidden=true;focus='';menu='';
    panel.className='';panel.showModal();sound.playTempleGong();
    if(!data.result)note('靠近按 E，或點小晴的名字',2.9);
  }
  function leave(){
    reset();panel.close();brake();sound.setWorldActive(false);
    if(fromHome)returnHome(fresh);
  }
  function note(message,seconds=2.35){
    toast=time+seconds;ink('blockNote',message);
  }
  function close(){
    card.hidden=true;focus='';panel.classList.remove('speaking');reset();
    document.activeElement?.blur();
  }
  const bye=['繼續逛',close];
  function say(person,line,actions,name){
    reset();focus=person;toast=0;ink('blockNote','');
    panel.classList.add('speaking');card.hidden=false;
    ink('blockWho',name||captions[person]);ink('blockLine',line);
    const answers=$('blockAnswers');answers.replaceChildren();
    for(const [label,fn,style] of actions){
      const b=document.createElement('button');
      b.textContent=label;b.className=style||'';b.disabled=!fn;
      b.onclick=()=>{sound.playUiClick();fn();};answers.append(b);
    }
    card.scrollTop=0;
    answers.querySelector('button:enabled')?.focus({preventScroll:true});
  }
  function pause(){
    if(!panel.open||!card.hidden)return;
    const busy=model.busy;
    say('',busy?'時間已暫停。離開會放棄這次行動，已經記帳的欠款會保留。':
      '走近人或店面按 E，也可以點地名自動走過去。拳館能賺獎金，冬瓜茶可以延長跑步時間。',[
      ['繼續',close,'accent'],
      [busy?'放棄並離開':fromHome?'回主選單':'回到街上',leave,busy?'warn':'']
    ],'廟口夜市　／　暫停');
  }
  function run(){
    if(!model.act('run'))return;
    close();sound.playPoliceWhistle();
    note(model.guide?'豆花會拖慢他，跑過去攔人！':'按住跑步追人，距離 2 公尺內攔下',1.65);
  }
  function talkSunny(){
    if(model.phase==='return'){
      if(!model.act('deliver'))return;
      sound.playCash();
      say('sunny','還好底片都在！這是我幫廟口拍的最後一卷。這 $180 你收下，我也跟阿美講好了，以後冬瓜茶算你半價。',[
        ['約阿哲再練一次追人',run,'accent'],bye],'小晴　／　相機包歸還　＋$180');return;
    }
    if(data.result==='sold'){
      say('sunny','阿美看到你拿了他的錢。我不想再被騙一次。先把那筆錢交回來，我們再一起找底片。',[
        ['交回 $300，重新找包',wallet.cash>=300?()=>{model.act('apologise');talkSunny();}:null,'accent'],bye]);
    }else if(wallet.story.angry&8){
      say('sunny','上回那件事我還記得。先回街上處理我們的糾紛，再來找我。',[bye]);
    }else if(data.result==='returned'){
      say('sunny','那張照片我洗好了，阿春嬤說要裱起來。今天跟陪跑員練習嗎？你最快只花了 '+data.best.toFixed(2)+' 秒。',[
        ['追逐練習',run,'accent'],bye]);
    }else say('sunny','那個穿黃衣服的，拿走我的紅色相機包！裡面有整條街的老照片。他正往廟那邊跑。',[
      ['追上去',run,'accent'],['找阿哲和豆花幫忙',()=>{close();go('pal');}],['先逛逛',close]]);
  }
  function coach(){
    say('coach','上來試試？看到紅字就格擋，等我出完拳再反擊。最後一刻擋住可以打兩點。35 秒內打完，時間到算你輸。',[
      [data.wins?'進階對練　＋$50':'第一場　＋$160',()=>{
        if(!model.act('box'))return;
        close();hitUntil=0;tip='';sound.playGongDrum();
      },'accent'],bye],'阿龍　／　'+data.wins+' 勝　'+data.losses+' 敗');
  }
  function holdUp(){
    if(!model.act('stop'))return;
    if(model.practice){
      const best=!data.best||model.clock<data.best;
      model.act('record');sound.playCelebrationChime();
      say('','花了 '+model.clock.toFixed(2)+' 秒。'+(best?'刷新個人紀錄了！':'最快紀錄 '+data.best.toFixed(2)+' 秒。'),[
        ['再跑一次',run,'accent'],bye],'陪跑員　／　追逐練習');return;
    }
    say('runner','你跑這麼快幹嘛！底片我可沒動。你就說沒追到，我給你三百，怎樣？',[
      ['拿回相機包，交還小晴',()=>{model.act('take');close();note('相機包到手！往回走找小晴');},'accent'],
      ['拿 $300 封口費',()=>{model.act('sell');close();sound.playCash();note('阿美看見了　／　小晴暫時不會跟你約會',4);},'warn']
    ],'黃衣人　／　巷口交涉');
  }
  function cafe(){
    if(data.debt)return say('till','上回你拿了就跑。補 $40，咱們就算扯平。沒帶錢的話，對面拳館能打工。',[
      ['補繳 $40',wallet.cash>=40?()=>{model.act('repay');sound.playCash();close();note('已結清，阿美又願意賣你飲料了');}:null,'accent'],bye],'店員阿美');
    if(!model.carry)return say('till',data.result==='sold'?'我都看到了。做人不是只看錢。你要找小晴，她還在入口那邊。':
      '要喝冬瓜茶就到右手邊的冰櫃拿，記得回來結帳。沒帶錢？對面阿龍正在找人陪練。',[
      ['去冰櫃',()=>{close();go('tea');},'accent'],bye],'店員阿美');
    say('till','這杯 $'+model.price+'。喝完 55 秒內跑步更省力。'+(wallet.cash<model.price?'錢不夠，先放回來也沒關係。':''),[
      ['結帳喝掉　$'+model.price,wallet.cash>=model.price?()=>{if(model.act('buy')){close();sound.playDrinkSlurp();note('冰冬瓜茶　／　跑步消耗降低 55 秒');}}:null,'accent'],
      ['還給店員',()=>{model.act('put');close();}],['先拿著',close]
    ],'店員阿美');
  }
  function interact(key){
    if(key==='exit'||!key)return;
    if(key==='runner')return holdUp();
    if(key==='local'&&view.passer){
      const a=view.passer.actor;
      const name=['上班族','花店店員','夜跑客','攝影同好','買菜阿姨','夜班大哥'][a.style];
      const hint=['阿龍快出手的時候才擋，等他手一收馬上出拳。','阿哲的狗鼻子很靈，找失物可以找牠。','追人的話從第一攤水果右邊切，比他跑得快。','小晴有卷底片比相機還寶貝。','阿美家的冬瓜茶有夠退火，拿了記得給錢。','沿著燈籠走到盡頭，就是天福宮。'][a.style];
      const message=data.debt?'阿美到處找人呢，你是不是忘了付錢？':data.result==='sold'?'拿錢的事都傳開了。去找小晴說清楚吧。':hint;
      return say('local',message,[
        ['跟對方道謝',()=>{view.react('hi');close();note(name+'轉身向你打招呼');},'accent'],
        ['嗆他「借過啦！」',()=>{view.react('flee');close();note(name+'「凶什麼啦！」');},'warn'],bye
      ],name);
    }
    if(key==='sunny')return talkSunny();
    if(key==='coach')return coach();
    if(key==='till')return cafe();
    if(key==='tea'){
      if(data.debt){note('店員拒絕交易，請先到櫃檯補款。');return;}
      if(model.carry){model.act('put');note('冬瓜茶已放回冷藏櫃');return;}
      if(model.act('pick')){sound.playUiClick();note('手上有飲料　／　沒付錢出店會被追！');}
      return;
    }
    if(key==='pal'){
      if(wallet.story.angry&4)return say('pal','豆花還在怕，先回街上把我們的事處理好。',[bye]);
      const had=model.guide;
      return say('pal',had?'豆花一直盯著你的鞋。要牠先回去休息嗎？':'豆花聞過小晴的包，可以幫你拖住那傢伙。要我們跟你一起走嗎？',[
        [had?'讓豆花休息':'一起走，幫我追人',()=>{
          model.act('friend');sound.playDogBark();close();
          if(!had)note('阿哲和豆花加入了　／　找小晴開始追逐');
        },'accent'],['摸摸豆花',()=>{sound.playDogBark();say('pal','汪！牠把鼻子湊過來，聞了兩下，又去蹭你的褲腳。',[['跟阿哲說話',()=>interact('pal')],bye]);}],bye]);
    }
  }
  const loc=key=>key==='runner'?model.runner:key==='pal'?model.pal:key==='local'?view.passer:stops[key];
  const choices=()=>model.phase==='run'?['runner']:model.phase==='escape'?['exit']:
    model.phase==='return'?['sunny']:model.carry?['till','tea']:['sunny','coach','pal','till','tea'];
  function near(){
    let n,gap=2;
    for(const key of choices()){
      const d=distance(model.p,loc(key));
      if(d<=gap&&(key!=='tea'||inShop(model.p))&&key!=='exit'&&(key!=='runner'||d<=1.95)){gap=d;n=key;}
    }
    return n||(!model.busy&&view.passer?'local':null);
  }
  function go(key){
    reset();
    if(key==='local'&&view.passer&&!model.busy)return interact('local');
    if(!choices().includes(key))return;
    if(distance(model.p,loc(key))<=(key==='runner'?1.95:2)&&key!=='exit'&&(key!=='tea'||inShop(model.p)))return interact(key);
    if(key==='runner'){note('跑近對方，再按 E 攔人',1.1);return;}
    way=key;path=directions(model.p,loc(key));
  }
  function buttonLabel(k){
    if(k==='local')return '跟路人搭話';
    return k==='sunny'&&model.phase==='return'?'歸還相機包':k==='tea'&&model.carry?'放回飲料':k==='till'&&data.debt?'補繳欠款':captions[k];
  }
  function tap(){
    if(model.phase==='box'){hitQueued=true;return;}
    if(!card.hidden)return;
    const key=near();if(key)go(key);
    else if(model.phase==='return')go('sunny');
    else if(model.carry)go('till');
    else if(model.phase==='run')note('再靠近黃衣人一點！',.7);
  }
  function handle(e){
    if(e==='alarm'){way='';path=[];sound.playPoliceWhistle();note('保全追來了！往下方跑到出口',1.8);}
    if(e==='escaped'){sound.playDrinkSlurp();note('甩開了！店裡記了 $40 欠款，補繳前不能買飲料',4);}
    if(e==='caught'){sound.playDeny();note('被攔下　／　飲料退回，扣 $'+model.fine,3);}
    if(e==='door')sound.playConvenienceDoorbell();
    if(e==='lost')say('','黃衣人混進廟前的人群了。繞過水果攤，靠近他時按 E。也能先找阿哲幫忙。',[
      ['再追一次',run,'accent'],['先回入口',()=>{model.p={x:0,z:5.22,heading:Math.PI};close();}]],'沒追上');
  }
  function step(dt){
    let x=joystick?.x||0,z=joystick?.z||0;
    for(const key of held)if(keys[key]){x+=keys[key][0];z+=keys[key][1];}
    if(way){
      if(distance(model.p,loc(way))<1.31){reset();return;}
      while(path.length&&distance(model.p,path[0])<.22)path.shift();
      if(!path.length){reset();return;}
      const next=path[0],d=distance(model.p,next);
      x=(next.x-model.p.x)/d;z=(next.z-model.p.z)/d;
    }
    const norm=Math.max(1,Math.hypot(x,z));
    const evt=model.step(dt,{x:x/norm,z:z/norm,sprint:held.has('shift'),block:held.has('f'),hit:hitQueued});
    hitQueued=false;
    if(model.phase==='box'){
      const f=model.fight;
      if(evt){
        if(evt==='hurt'||evt==='hit'||evt==='counter')sound.playCrashThud();
        else if(evt==='parry'||evt==='block')sound.playRingTossClink();
        else sound.playNearMissWhoosh();
        tip=hits[evt];hitUntil=time+.42;
      }
      if(f.result){
        model.act('result');const win=f.result==='win';
        if(win)sound.playCash();else sound.playGongDrum();
        say('coach',win?'有一套！這是你的獎金。下次我會換個節奏。':'出拳別太急，看我抬手就擋，收手再反打。再來？',[
          ['再戰一場',()=>{model.act('box');close();hitUntil=0;},'accent'],bye],
          win?'對練勝利　／　+$'+(data.wins===1?160:50):'阿龍獲勝　／　不扣錢');
      }
    }else{
      if(model.odo-foot>.82){foot=model.odo;sound.playFootstep(model.speed>4);}
      if(evt)handle(evt);
    }
  }
  function hud(){
    const {phase,p,energy,boost,carry,fight:f}=model,box=phase==='box',key=near();
    panel.classList.toggle('boxing',box);panel.classList.toggle('pain',box&&f.flash>0);
    $('bout').hidden=!box;
    ink('blockCash','$'+wallet.cash);const rep=standing(data);
    ink('blockRep','街坊 '+(rep>0?'+':'')+rep);
    const gap=model.target?Math.ceil(distance(model.target,p))+' m':'';
    const goal=phase==='run'?'攔下黃衣人　'+gap:phase==='return'?'歸還相機包　'+gap:
      phase==='escape'?'出口 ↓ '+gap+'　保全 '+Math.ceil(distance(model.guard,p))+' m　'+Math.ceil(10-model.clock)+' 秒':box?'龍虎拳館　／　'+(f.pro?'進階':'對練'):
      carry?'拿著冬瓜茶　去結帳':inShop(p)?'好鄰居商店':boost?'冬瓜茶　'+Math.ceil(boost)+' 秒':
      data.result==='sold'?'小晴在等你解釋':data.result==='returned'?'自由逛街':model.guide?'豆花同行　找小晴':'相機包失竊　找小晴';
    ink('blockGoal',goal);
    if(time>toast)ink('blockNote','');
    $('energyFill').style.transform='scaleX('+energy+')';
    $('stamina').hidden=box;
    ink('blockHold',box?'格擋':'跑步');
    ink('blockKeys',box?'WASD 移動　F 格擋　空白鍵出拳　Esc 暫停':'WASD 移動　Shift 跑步　E 互動　Esc 暫停');
    if(box){
      $('myHp').value=f.hp;$('hisHp').max=f.max;$('hisHp').value=f.foe;
      ink('boutTime',String(Math.ceil(f.clock)));
      $('tell').classList.toggle('red',f.wind>0);
      ink('tell',f.wind?'對手出拳！按住格擋':time<hitUntil?tip:f.stun?'反擊時機！':f.block?'格擋中，鬆手反擊':'靠近出拳');
    }
    $('useBlock').hidden=!key&&phase!=='run'&&phase!=='return'&&!carry;
    ink('useBlock',(key?buttonLabel(key):carry?'走去結帳':phase==='return'?'走回小晴身邊':'靠近攔下')+' E');
    const next=box||model.busy?'':inShop(p)?'tea,till,coach,sunny':'sunny,pal,coach,tea';
    if(menu!==next){
      menu=next;$('waypoints').replaceChildren();
      for(const k of next?next.split(','):[]){
        const b=document.createElement('button');b.textContent=({pal:'豆花',tea:'商店',coach:'拳館',sunny:'小晴',till:'櫃檯'})[k];
        b.onclick=()=>{go(k);b.blur();};$('waypoints').append(b);
      }
    }
    for(const b of Object.values(pins))b.hidden=true;
    if(box||!card.hidden)return;
    const occupied=[];
    for(const k of choices()){
      const a=loc(k),pt=view.project(k==='till'?{x:4,z:-5.8}:a,k==='tea'?1.48:k==='till'?2.05:2.06);
      if((k==='tea'||k==='till')&&!model.carry&&distance(p,a)>7.7)continue;
      const target=a===model.target;
      if(!target&&p.z< -6.65&&['coach','tea','till'].includes(k))continue;
      if(!target&&(pt.behind||pt.x<23||pt.x>innerWidth-23||pt.y<95||pt.y>innerHeight-105))continue;
      if(!pins[k]){
        const b=pins[k]=document.createElement('button');b.onclick=()=>go(k);$('blockPins').append(b);
      }
      const b=pins[k],left=clamp(pt.behind?innerWidth*.5:pt.x,61,innerWidth-61);
      let top=clamp(pt.behind?innerHeight:pt.y,122,innerHeight-116);
      while(occupied.some(q=>Math.abs(q.x-left)<102&&Math.abs(q.y-top)<34))top-=35;
      occupied.push({x:left,y:top});b.hidden=false;
      b.className=k==='runner'?'danger':target||k===key?'aim':'';
      b.style.left=left+'px';b.style.top=top+'px';
      b.textContent=(pt.behind?'↓ ':'')+buttonLabel(k)+(target?' '+gap:'');
    }
  }
  function frame(dt){
    if(document.hidden)return;
    if(card.hidden){
      time+=dt;
      let remaining=dt;
      while(remaining>1e-6&&card.hidden){const d=Math.min(remaining,1/45);step(d);remaining-=d;}
    }
    if(sound.initialized){
      sound.updateEngine(0,false);
      sound.tick(dt,{pos:model.p,heading:model.p.heading,onFoot:true,active:card.hidden,speedKmH:0,musicIntensity:model.busy?.94:.32});
    }
    view.frame(model,time,dt,focus);hud();
  }
  $('bazaarStart').onclick=open;$('blockPause').onclick=pause;$('useBlock').onclick=tap;
  $('blockHit').onpointerdown=e=>{e.preventDefault();hitQueued=true;};
  $('blockHold').onpointerdown=e=>{
    e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);held.add(model.phase==='box'?'f':'shift');
  };
  $('blockHold').onlostpointercapture=()=>{held.delete('shift');held.delete('f');};
  function steer(e){
    const r=stick.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2),dz=(e.clientY-r.top-r.height/2);
    const m=Math.max(1,Math.hypot(dx,dz)/(r.width*.31));
    joystick={x:dx/m/(r.width*.31),z:dz/m/(r.width*.31)};
    stick.firstElementChild.style.transform='translate('+dx/m+'px,'+dz/m+'px)';
  }
  stick.onpointerdown=e=>{e.preventDefault();way='';stick.setPointerCapture(e.pointerId);steer(e);};
  stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))steer(e);};
  stick.onlostpointercapture=()=>{joystick=null;stick.firstElementChild.style.transform='none';};
  panel.oncancel=e=>{e.preventDefault();pause();};
  window.addEventListener('keydown',e=>{
    if(!panel.open)return;
    e.stopImmediatePropagation();
    const k=e.key.toLowerCase();
    if(!card.hidden){
      if(!e.repeat&&/^[1-9]$/.test(k))$('blockAnswers').children[Number(k)-1]?.click();
      if(k==='escape'){e.preventDefault();if(model.phase!=='deal')close();}
      return;
    }
    if(k==='tab'||e.ctrlKey||e.metaKey||e.altKey)return;
    if(k==='enter'&&e.target.tagName==='BUTTON')return;
    e.preventDefault();if(e.repeat)return;
    if(keys[k])way='';
    held.add(k);
    if(k==='e'&&model.phase!=='box')tap();
    if(k===' '&&model.phase==='box')hitQueued=true;
    if(k==='escape')pause();
  },true);
  window.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()),true);
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  return {open,frame,get active(){return panel.open;}};
}
