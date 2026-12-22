import {LostWallet,gap} from './Mart.js';
import {animate,witnesses} from './MartView.js';

export const clients=['趕末班車的林姨','下班的護理師','夜班運將阿成'];
const lines=['我正要去搭末班車，謝謝你還特地跑一趟！','呼！健保卡跟員工證都在裡面。謝謝你！','有夠感心！今晚的車錢差點全沒了。'];
const $=id=>document.getElementById(id);
const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};

export function lostAndFound(scene,wallet,sound,context){
  const panel=$('lostHud'),act=$('lostAct');
  let people,job,city,target,held=false,visible=false;
  const distance=(q,p)=>gap(q,p)*city.scale;
  function hide(){
    visible=held=false;panel.hidden=true;document.body.classList.remove('finding');
    if(people)for(const p of people)p.group.visible=p.ring.visible=p.sign.visible=false;
  }
  function reset(){hide();job=city=target=null;}
  function start(orders,names){
    const s=context();
    city=s.city;job=new LostWallet(orders,names);
    people??=witnesses(scene);
    const order=[0,1,2];
    for(const [i,x] of [59,91,119].entries()){
      const id=order.splice(Math.floor(Math.random()*order.length),1)[0];
      const candidates=[0,2,-2,4,-4].map(dx=>city.at(x+dx,15.6));
      const q=candidates.find(p=>!s.blocked(p)&&city.data.trees.every(t=>distance(p,t)>1.55));
      Object.assign(people[id],q||candidates[0]);
    }
    $('lostClue').textContent='皮夾裡的發票　'+job.receipt;
    sound.playAppNotification();draw();
  }
  function next(s){
    let best=null;
    for(const p of people){
      if(!job.excluded.has(p.id)&&(!best||distance(p,s.point)<distance(best,s.point)))best=p;
    }
    return best;
  }
  function near(){
    if(!job||!visible)return;
    const s=context();
    if(s.city!==city||s.mounted||!s.enabled||wallet.story.report!==null)return;
    const p=next(s);
    if(p&&distance(p,s.point)<=3.6)return p;
  }
  function talk(){
    const p=near();if(!p)return false;
    held=false;
    const i=p.id,s=context();
    // Keep the speaker on screen during the closing line, even if ruled out.
    const say=(line,answers)=>s.say(clients[i],line,answers,null,p);
    const hand=()=>{
      const cash=job.handOver(i,wallet);
      if(!cash){
        sound.playDeny();
        say('這個不是我的，還好你有問。去問問另外的人吧！這次謝禮少 $25。',[['繼續找']]);return;
      }
      sound.playCash();
      say(lines[i]+'　謝禮 +$'+cash+'　／　已歸還 '+wallet.mart.returns+' 次。下次在夜班候車亭見，搭你的車再加 $25！',
        [['帶我去找候車亭',()=>{reset();s.trackFare(i);}],['路上小心！']]);
    };
    function ask(){
      const goods=job.ask(i);
      const words=['我趕時間，只買了','我剛下班，拿了','我那袋裝了'][i]+goods+'。';
      if(i!==job.owner){
        say(words+'跟你手上那張發票對不起來耶。',[['去找下一位']]);return;
      }
      say(words+'咦，我的皮夾呢？裡面有一張剛結帳的發票！',[['確認明細，歸還皮夾',hand],['等我一下']]);
    }
    say('你是剛才幫我結帳的人吧？有什麼事嗎？　／　發票上寫著「'+job.receipt+'」。',
      [['問剛才買了什麼',ask],['直接交出皮夾',hand],['稍後再聊']]);
    return true;
  }
  function draw(){
    if(!job)return;
    const s=context();
    if(s.city!==city){reset();return;}
    if(!s.enabled||s.suspended||wallet.story.report!==null){hide();return;}
    if(job.done&&!s.talking){reset();return;}
    visible=true;panel.hidden=s.talking;document.body.classList.add('finding');
    const t=performance.now()*.003;
    target=next(s);
    for(const p of people){
      const d=distance(p,s.point),speaker=s.guest===p;
      const show=speaker||(!job.done&&!job.excluded.has(p.id)&&d<110);
      p.group.visible=show;p.ring.visible=p.sign.visible=show&&!s.talking;
      if(!show)continue;
      const x=(p.x-s.point.x)*city.scale,z=(p.z-s.point.z)*city.scale;
      p.group.position.set(x,.016,z);p.group.rotation.y=d<9?Math.atan2(-x,-z):-2.14;
      animate(p.group,t*.73+p.id,0,speaker?.21+.13*Math.sin(1.6*t):.04);
      p.group.userData.head.rotation.x=speaker?.042*Math.sin(2*t):0;
      p.ring.position.set(x,.12,z);p.sign.position.set(x,2.42+.1*Math.sin(t),z);p.sign.rotation.y=t;
      p.sign.scale.setScalar(p===target?1.25:.76);
    }
    if(!target||s.talking)return;
    const d=distance(target,s.point);
    const angle=Math.atan2(target.x-s.point.x,target.z-s.point.z)-s.heading;
    const dir=Math.cos(angle)<-.7?'↶':Math.cos(angle)>.9?'↑':Math.sin(angle)>0?'←':'→';
    set('lostGuide',clients[target.id]+'　'+dir+' '+Math.ceil(d)+' m');
    set('lostAct',s.mounted?'停穩按 G 下車':near()?'核對身分 E':'按住跑向客人');
    act.disabled=s.mounted;
  }
  function steer(dt){
    if(!visible||!job||!target)return false;
    const s=context();
    if(s.mounted||s.talking||!s.enabled)return false;
    const k=s.keys;
    if(!held&&!((k.w||k.arrowup)&&(k.shift||k[' '])))return false;
    if(k.a||k.d||k.s||k.arrowleft||k.arrowright||k.arrowdown)return false;
    if(distance(target,s.point)<2.2)return 'stop';
    const delta=Math.atan2(target.x-s.point.x,target.z-s.point.z)-s.heading;
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
    s.turn(Math.max(-dt*7,Math.min(dt*7,turn)));
    return Math.abs(turn)>.85?'stop':'run';
  }
  function radar(ctx){
    if(!visible||!job)return;
    const s=context();
    for(const p of people)if(!job.excluded.has(p.id)){
      const x=(p.x-s.point.x)*city.scale,z=(p.z-s.point.z)*city.scale;
      const f=Math.max(1,Math.abs(x)/151,Math.abs(z)/95);
      ctx.fillStyle=p===target?'#ffcd42':'#63ffef';
      ctx.beginPath();ctx.arc(x/f,z/f,p===target?7:5,0,2*Math.PI);ctx.fill();
    }
  }
  act.onpointerdown=e=>{act.setPointerCapture(e.pointerId);held=true;};
  act.onlostpointercapture=()=>{held=false;};
  window.addEventListener('blur',()=>{held=false;});
  act.onclick=talk;
  $('lostStop').onclick=()=>{
    held=false;
    context().say('夜貓商店　／　店員阿良','要把皮夾交給我保管嗎？已領的工資會保留。',[
      ['繼續找失主'],['交給店員，結束尋人',reset]]);
  };
  return {start,hide,reset,near,talk,draw,steer,radar,get active(){return !!job;}};
}
