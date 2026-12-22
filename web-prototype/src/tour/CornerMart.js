import {Mart,FootPatrol,stock,price,effect,points,doorFor,gap,stampCount,settleMart} from './Mart.js';
import {martView,facade,clerk,animate} from './MartView.js';
import {regions} from './Regions.js';
import {clients,lostAndFound} from './LostAndFound.js';
const $=id=>document.getElementById(id);
const write=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
const distance=(s,q)=>gap(s.point,q)*s.city.scale;
export function cornerMart(scene,renderer,wallet,sound,brake,context){
  const lost=lostAndFound(scene,wallet,sound,context);
  const panel=$('mart'),card=$('martCard'),link=$('martLink'),keys=new Set();
  let m,render,building,city,door,tracked=false,elapsed=0,reach=0,steps=0,shown='',hint='',until=0;
  let alert=null,officer=null;
  const pins={},buttons={},actions=[...stock,'till','door'];
  const sections=['martTop','martPins','martTray'].map($);
  const close=()=>{card.hidden=true;keys.clear();for(const group of sections)group.inert=false;};
  const reply=(title,line,choices)=>{
    keys.clear();m.path=[];m.goal='';
    for(const group of sections)group.inert=true;
    write('martTitle',title);write('martSpeech',line);
    const box=$('martChoices');box.replaceChildren();
    choices.forEach(([label,action],i)=>{
      const b=document.createElement('button');b.textContent=(i+1)+'　'+label;
      b.onclick=()=>{close();sound.playUiClick();action?.();};
      box.append(b);
    });
    card.hidden=false;box.firstChild.focus({preventScroll:true});
  };
  function notify(line){hint=line;until=elapsed+2.7;write('martNote',line);}
  function waypoint(key){
    if(!card.hidden||!panel.open)return;
    keys.clear();m.aim(key);sound.playUiClick();
  }
  for(const [i,id] of actions.entries()){
    const pin=document.createElement('button');
    pin.onclick=()=>waypoint(id);pin.className='martPin';
    $('martPins').append(pin);pins[id]=pin;
    if(i===5)continue;
    const b=document.createElement('button');b.onclick=pin.onclick;
    b.innerHTML='<kbd>'+(i+1)+'</kbd><span></span><small></small>';
    $('martStock').append(b);buttons[id]=b;
  }
  function selectCity(s){
    if(city!==s.city){
      city=s.city;door=doorFor(city);tracked=false;
    }
  }
  function enter(){
    const s=context();selectCity(s);
    if(!s.enabled||!door||distance(s,door)>3.35||alert||panel.open||document.querySelector('dialog[open]')||wallet.story.report!==null)return false;
    if(s.mounted){s.message('請先停穩按 G 下車，再進夜貓商店。');return false;}
    brake();keys.clear();tracked=false;close();
    m=new Mart(wallet,regions[city.id]);shown='';reach=elapsed=steps=0;
    render??=martView(renderer);
    for(const k of actions){
      pins[k].textContent=m.names[k];
      if(buttons[k]){
        buttons[k].querySelector('span').textContent=m.names[k];
        buttons[k].title=effect[k]||'找店員結帳或接班';
      }
    }
    document.body.classList.add('atMart');panel.showModal();
    sound.setWorldActive(false);sound.playConvenienceDoorbell();
    notify(wallet.mart.debt?'店員「上次還有 $'+wallet.mart.debt+' 沒結，可以接班抵帳。」':'歡迎光臨！點商品去拿，或按「接大夜班」賺錢。');
    hud();return true;
  }
  function exit(){
    close();keys.clear();panel.close();brake();
    document.body.classList.remove('atMart');sound.playDoorOpen();
    context().faceStreet();
  }
  function leave(){
    if(m.shift){
      reply('提前下班？','已交付的訂單會照付，手上的商品要放回去。',[
        ['繼續上班'],['結束這一班',()=>{m.stop();notify('已下班，現在可以購物。');}]]);return;
    }
    if(!m.total){exit();return;}
    reply('店員阿良　／　這袋還沒結帳','還差 $'+m.total+'。直接離開會觸發警報，商品不會生效，警察也會追過來。',[
      ['去櫃檯',()=>waypoint('till')],['放回商品離店',exit],['帶著商品衝出去',()=>{
        if(!m.leaveUnpaid()){notify('請先處理之前的帳款。');return;}
        exit();beginAlert();
      }]]);
  }
  function clockIn(){
    if(!card.hidden)return;
    if(m.shift){leave();return;}
    if(m.bag.length){reply('要接大夜班嗎？','先把購物籃的東西放回架上。',[
      ['放回去並接班',()=>{m.stop();clockIn();}],['繼續逛']]);return;}
    if(m.begin()){
      m.path=[];m.goal='';sound.playStationChime();
      notify('照上方清單拿貨，再點櫃檯。交錯扣 2 秒！');
    }
  }
  function till(){
    if(m.shift){
      if(!m.bag.length){notify('先拿齊客人要的商品。');return;}
      const receipt=m.serve();
      if(!receipt){sound.playDeny();notify('商品不符，扣 2 秒。再點一次就能放回去。');return;}
      sound.playCash();
      if(receipt.complete){
        const offer=!lost.active&&!context().suspended;
        const result='本班實領 $'+receipt.paid+'　／　最高 $'+wallet.mart.best+'　／　累計 '+wallet.mart.shifts+' 班';
        reply(offer?'阿良　／　誰掉了皮夾？':'三位客人都拿到商品了！',
          result+(offer?'\n櫃檯下有個皮夾，裡面還夾著發票。三位客人剛走，幫我去核對一下好嗎？謝禮最高 $120。':''),
          [offer?['拿發票去找失主',()=>{exit();lost.start(receipt.orders,m.names);}]:['回到街上',exit],
            ['繼續逛'],['再接一班',clockIn]]);
      }
      else notify('交貨成功 +$'+receipt.pay+'，下一位！');
      return;
    }
    if(wallet.mart.debt){
      const due=wallet.mart.debt;
      reply('上次的帳還沒結','尚欠 $'+due+'，結清後才能買東西。',[
        ...(wallet.cash>=due?[['補繳 $'+due,()=>{if(m.payDebt()){sound.playCash();notify('帳款已結清。');}}]]:[]),
        ['接大夜班',clockIn],['等一下']]);return;
    }
    if(!m.total){
      reply('店員阿良　／　'+m.city.name+'店','缺一個人幫忙。48 秒服務三位客人，一單 $25，全交完還有時間獎金。',[
        ['接大夜班',clockIn],['我先逛逛']]);return;
    }
    if(m.total>wallet.cash){
      reply('還差 $'+(m.total-wallet.cash),'可以先接班賺點錢，或把部分商品放回去。',[
        ['放回商品並接班',()=>{m.stop();clockIn();}],['再想想']]);return;
    }
    const bill=m.bag.map(k=>m.names[k]+' $'+price[k]).join('　');
    reply('夜貓商店　／　合計 $'+m.total,bill,[
      ['付款 $'+m.total,()=>{
        const products=m.bag.map(k=>k==='special'?'':effect[k]).filter(Boolean);
        const r=m.buy();if(!r)return;
        sound.playCash();
        if(r.fresh)products.push(m.city.name+'特產章 '+r.count+'/22');
        if(r.bonus)products.push('集章獎金 +$'+r.bonus);
        reply('結帳完成　／　餘額 $'+wallet.cash,products.join('　')||'謝謝光臨，這枚特產章已經收集過囉。',[
          ['回到街上',exit],['繼續逛']]);
      }],['繼續逛']]);
  }
  function use(k){
    if(!k||gap(m.p,points[k])>1.28){notify('走近貨架，或點下方的商品。');return;}
    m.path=[];m.goal='';reach=.44;m.yaw=k==='door'?0:Math.PI;
    if(k==='till'){till();return;}
    if(k==='door'){leave();return;}
    if(wallet.mart.debt&&!m.shift){notify('先去櫃檯補繳，或接大夜班。');sound.playDeny();return;}
    const picked=m.pick(k);sound.playCoinPickup();
    notify((picked?'拿了':'放回')+m.names[k]+(picked&&!m.shift?'　／　'+effect[k]:''));
  }
  function hud(){
    const s=m.shift,needs=s?s.list[s.n]:[],next=needs.find(k=>!m.bag.includes(k));
    const active=s?(next||'till'):m.near();
    const signature=[s?.n,m.bag.join(),m.goal,active,wallet.cash,wallet.mart.debt,wallet.mart.stamps].join('/');
    if(signature!==shown){
      shown=signature;
      write('martTotal','$'+wallet.cash);
      write('martBranch',m.city.name+'店　／　特產 '+stampCount(wallet.mart)+'/22');
      write('martShift',s?'提前下班':'接大夜班');
      write('martOrder',s?(s.n+1)+' / 3　'+clients[s.n]:'購物籃　'+m.bag.length+' 件　$'+m.total);
      write('martList',s?needs.map(k=>(m.bag.includes(k)?'✓ ':'')+m.names[k]).join(' ＋ '):
        m.bag.map(k=>m.names[k]).join('、')||(wallet.mart.debt?'待補繳 $'+wallet.mart.debt:'點選貨架取貨'));
      $('martTime').hidden=!s;
      for(const k of actions){
        const want=s&&needs.includes(k)&&!m.bag.includes(k);
        const held=m.bag.includes(k);
        pins[k].classList.toggle('wanted',!!want||k==='till'&&!!s&&!next);
        pins[k].classList.toggle('goal',m.goal===k);
        const b=buttons[k];if(!b)continue;
        b.classList.toggle('held',held);b.classList.toggle('want',!!want);
        b.querySelector('small').textContent=k==='till'?(s?'交貨':'結帳'):held?'✓ 放回':s?(want?'要拿':'貨架'):'$'+price[k];
      }
    }
    if(s){
      write('martTime',Math.ceil(s.time)+' 秒');
      $('martTime').classList.toggle('urgent',s.time<10);
    }
    write('martNote',elapsed<until?hint:s?'點貨架取貨，拿齊後點櫃檯交貨':'WASD 移動　E 互動　／　也可直接點商品');
    return active;
  }
  function frame(delta){
    if(document.hidden)return;
    const dt=Math.min(.25,delta);elapsed+=dt;
    let walking=0;
    if(card.hidden){
      const s=m.shift;
      if(s&&(s.time-=dt)<=0){
        const paid=s.paid;m.stop();sound.playDeny();
        reply('本班時間到','完成 '+s.n+' 單，已領 $'+paid+'。待交商品已歸位。',[['再挑戰',clockIn],['先逛逛']]);
      }else{
        const {x,z}=m.p;
        const go=(a,b)=>Number(keys.has(a)||keys.has(b));
        const dx=go('d','arrowright')-go('a','arrowleft'),dz=go('s','arrowdown')-go('w','arrowup');
        let goal='';
        // Simulate long frames in small increments to avoid cutting through shelf corners.
        for(let rest=dt;rest>0&&!goal;rest-=.05)goal=m.step(Math.min(rest,.05),dx,dz,keys.has('shift'));
        const d=Math.hypot(m.p.x-x,m.p.z-z);
        walking=Math.min(1,d/Math.max(.001,dt*3));steps+=d;
        if(steps>.84){sound.playFootstep(false);steps=0;}
        if(goal)use(goal);
      }
    }
    if(!panel.open)return;
    reach=Math.max(0,reach-dt);
    const active=hud(),project=render(m,elapsed,walking,Math.sin(reach/.44*Math.PI),dt,active);
    for(const k of actions){
      const p=points[k],pin=pins[k],q=k==='till'?project(-3.33,-2,1.32):project(p.x,p.z,k==='door'?.09:.16);
      pin.style.left=Math.max(.08,Math.min(.92,q.x))*100+'%';
      pin.style.top=q.y*100+'%';pin.hidden=q.x<0||q.x>1||q.y>.824||q.y<.15;
    }
  }

  function endAlert(result){
    if(!alert)return;
    alert=null;officer.visible=false;document.body.classList.remove('martAlert');
    $('martWanted').hidden=true;
    if(result==='mount')return;
    brake();
    const escaped=result==='escaped';
    const amount=settleMart(wallet,escaped);
    context().message(escaped?'甩開了警員，下次購物先補繳 $'+wallet.mart.debt:'警員追回商品，扣除 $'+amount+'。');
    if(escaped)sound.playAppNotification();else sound.playDeny();
  }
  function beginAlert(){
    if(!officer){
      officer=clerk(0x172d54,0x162f52);scene.add(officer);
    }
    const s=context();
    alert=new FootPatrol();alert.origin={...s.point};alert.scale=s.city.scale;
    sound.playPoliceWhistle();$('martWanted').hidden=false;document.body.classList.add('martAlert');
    tick(0);
  }
  function tick(dt){
    if(!alert)return;
    const s=context(),r=alert;
    const pos={x:(s.point.x-r.origin.x)*r.scale,z:(s.point.z-r.origin.z)*r.scale};
    r.tick(dt,pos);
    if(r.outcome){endAlert(r.outcome);return;}
    officer.visible=true;officer.position.set(r.x-pos.x,.02,r.z-pos.z);
    officer.rotation.y=r.yaw;animate(officer,r.elapsed*4,r.elapsed>2.5?1:0,.13);
    write('martRange','★ 店員報警　'+Math.max(0,Math.ceil(23-r.elapsed))+' 秒');
    write('martEscape','跑離店門還差 '+Math.ceil(r.remaining)+' m　／　警員 '+gap(r,pos).toFixed(1)+' m');
    $('martGetOn').hidden=!s.bike;
  }
  function mount(){
    if(alert&&context().chase())endAlert('mount');
  }
  function handleLink(){
    const s=context();selectCity(s);
    if(!s.enabled||alert||!door)return;
    if(distance(s,door)<=3.35){
      if(wallet.story.report!==null)s.message('先按 E 處理街坊糾紛。');
      else enter();
    }else tracked=!tracked;
    link.blur();
  }
  function draw(){
    const s=context();selectCity(s);
    const d=door?distance(s,door):Infinity;
    if(building)building.visible=false;
    if(!s.enabled||!door){link.hidden=true;return;}
    if(d<130){
      building??=facade(scene);building.visible=true;
      building.position.set((door.x-s.point.x)*city.scale,0,(door.z-s.point.z)*city.scale+2.73);
    }
    link.hidden=!!alert;
    link.classList.toggle('near',d<=7||tracked);
    const angle=Math.atan2(door.x-s.point.x,door.z-s.point.z)-s.heading;
    const way=Math.cos(angle)<-.7?'↶':Math.cos(angle)>.84?'↑':Math.sin(angle)>0?'←':'→';
    write('martLink',d<=3.35?(s.mounted?'超商 · 停穩下車 G':'進入夜貓商店 E'):
      (tracked?'取消導航':'夜貓商店')+'　'+way+' '+Math.ceil(d)+' m');
  }
  function radar(ctx){
    const s=context();selectCity(s);
    if(!s.enabled||!door)return;
    if(alert){
      const p=officer.position;
      ctx.fillStyle=Math.floor(alert.elapsed*4)%2?'#4598ff':'#ff4d37';
      ctx.beginPath();ctx.arc(p.x,p.z,7,0,Math.PI*2);ctx.fill();return;
    }
    const x=(door.x-s.point.x)*city.scale,z=(door.z-s.point.z)*city.scale;
    const f=Math.max(1,Math.abs(x)/157,Math.abs(z)/96);
    if(f>1&&!tracked)return;
    ctx.fillStyle='#faad37';ctx.fillRect(x/f-12,z/f-10,24,20);
    ctx.fillStyle='#122537';ctx.font='900 15px system-ui';ctx.fillText('24',x/f-9,z/f+6);
  }
  $('martShift').onclick=clockIn;$('martLeave').onclick=()=>waypoint('door');
  $('martGetOn').onclick=mount;$('martSurrender').onclick=()=>endAlert('caught');
  link.onclick=handleLink;
  panel.oncancel=e=>{e.preventDefault();if(card.hidden)leave();else close();};
  window.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if(alert){
      if(['w','a','s','d','shift','arrowleft','arrowright','arrowup','arrowdown',' '].includes(k))return;
      e.stopImmediatePropagation();if(e.repeat)return;
      if(k==='g')mount();
      if(k==='escape')endAlert('caught');
      return;
    }
    if(!panel.open)return;
    e.stopImmediatePropagation();
    if(e.ctrlKey||e.metaKey||e.altKey||k==='tab'||k==='escape'||k==='enter'&&e.target.tagName==='BUTTON')return;
    e.preventDefault();if(e.repeat)return;
    if(!card.hidden){
      if(/^[1-3]$/.test(k))$('martChoices').children[Number(k)-1]?.click();
      return;
    }
    if(/^[1-5]$/.test(k))waypoint(actions[Number(k)-1]);
    else if(k==='e')use(m.near());
    else if(k==='b')clockIn();
    else if(k==='x')waypoint('door');
    else keys.add(k);
  },true);
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()),true);
  window.addEventListener('blur',()=>{keys.clear();});
  function hide(){if(building)building.visible=false;link.hidden=true;lost.hide();}
  return {enter,frame,draw,radar,tick,hide,lost,
    get active(){return panel.open;},get wanted(){return !!alert;},
    get door(){return door;},get near(){return door&&context().enabled&&distance(context(),door)<=3.35;}};
}
