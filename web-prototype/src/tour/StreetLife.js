import { StreetStories, cast, titles, tasks, ingredients, hands, duel, friendLevel, canInvite } from './StreetStories.js';
import { portraits } from './Portraits.js';
import { blockHint } from './MarketBlock.js';

const $=id=>document.getElementById(id);
const greetings=[
  '老相館今天最後一天開門。想幫大家拍張照嗎？先來碗剉冰，吃完才有力氣啦！',
  '這間相館開了四十年。最後一格底片，我想留給每天在巷口見面的人。',
  '招牌明天就拆了。想帶豆花去拍照，結果牠一看到鏡頭就跑給我追。',
  '嗨，我叫小晴。在拍這條街收攤前的樣子。你也是來等夕陽的嗎？'
];
const chat=[
  '添福伯年輕時欠我三碗冰，說拿照片抵。你猜怎樣？我家現在掛了一整面牆。',
  '第一張照片拍的是阿春剉冰攤。她說拍得太瘦，我只好又去吃了一碗。',
  '豆花這名字是牠自己挑的。叫「阿財」沒反應，喊「豆花好了」就衝過來。',
  '我最喜歡雨剛停的時候，整條街像被洗過一遍。你看，路面還有另一座城市。'
];
const thanks=[
  '花生真香！這碗留給添福伯。我的傘不收喔，拍照才認得出來是我。',
  '清楚了！等一下拍照，我也要站到鏡頭前面去。終於輪到我了。',
  '你看，豆花在等你喊牠呢。好啦，我們也去合照！'
];
const retorts=['夭壽喔！嘴巴放乾淨。你阿嬤沒教你禮貌？','講話客氣點，大家都是街坊。','別嚇到豆花。你有話好好說。','這樣講很不尊重人。請你離我遠一點。'];
const labels=['初次見面','聊得來','熟面孔','好交情'];
export function streetLife(scene,factory,wallet,brake,onDay,sound,escape,visitMarket) {
  const stories=new StreetStories(wallet),s=stories.data;
  const dialog=$('conversation'),options=$('answers'),line=$('speech');
  let stage,id=0,mode='solo',items=[],gesture='',elapsed=0,timer,waiting=false;
  const bit=()=>1<<id;
  const count=()=>[0,1,2].filter(i=>s.stamps&(1<<i)).length;
  function say(text,choices,heading=cast[id]) {
    $('who').textContent=heading;
    $('role').textContent=mode==='team'?'巷口最後一張合照':titles[id];
    $('bond').textContent=mode==='team'?'全員到齊':(s.angry&bit()?'生氣中':labels[friendLevel(s,id)]);
    $('chapter').textContent='巷口最後一張合照　'+count()+' / 3';
    line.textContent=text;
    options.replaceChildren();
    $('focusBox').hidden=true;
    $('savePhoto').hidden=true;
    for(const [title,fn,style] of choices) {
      const b=document.createElement('button');b.textContent=title;
      if(style)b.className=style;
      b.onclick=fn;options.append(b);
    }
    $('storyCard').scrollTop=0;
    options.firstElementChild?.focus({preventScroll:true});
  }
  function leave() {
    clearTimeout(timer);waiting=false;
    $('view').style.filter='';dialog.classList.remove('overnight','photo');
    dialog.close();brake();
  }
  const back=['繼續聊',home],bye=['先走了',leave];
  function home(){
    mode='solo';gesture='';items=[];elapsed=0;
    if(s.report!==null){id=s.report;return incident(false);}
    if(s.angry&bit())return say(retorts[id],[
      ['剛才是我不對，對不起',()=>{stories.act(id,'sorry');say('好，這次就算了。下次好好講。',[back,bye]);},'good'],
      ['繼續嗆聲',()=>provoke('insult'),'risk'],bye]);
    const done=id<3&&!!(s.stamps&bit());
    const choices=[];
    if(s.stamps===7&&!(s.angry&7))choices.push([s.photo?'再拍張合照':'集合拍照 · +$60',groupPhoto,'good']);
    if(id<3)choices.push([done?'再玩一次 · '+tasks[id]:tasks[id],[ice,focus,dog][id],done?'':'good']);
    if(id===3&&s.date!==4&&wallet.block.result!=='sold')choices.push([['聊聊好感，邀她約會','繼續約會','聊聊今晚的安排','回味街拍'][s.date],date,'good']);
    if((id===2||id===3)&&visitMarket)choices.push(['一起去廟口夜市',()=>{leave();visitMarket();}]);
    choices.push(['聊聊近況',()=>{stories.act(id,'chat');say(chat[id],[back,bye]);}],['猜拳',play],['挑釁…',conflict,'risk']);
    const opening=done?thanks[id]:id===3&&s.date===4?'我想維持普通朋友的關係。街拍的事倒是可以聊聊。':greetings[id];
    say(id===3&&blockHint(wallet.block)||opening,choices);
  }
  function stamp() {
    if(id===1)sound?.playCameraShutter();
    else if(id===2)sound?.playDogBark();
    else sound?.playUiClick();
    stories.act(id,'stamp');
    const next=[0,1,2].find(i=>!(s.stamps&(1<<i)));
    const ready=next===undefined&&!(s.angry&7);
    const hint=ready?'大家都到齊了！':next==null?'先跟生氣的街坊和好吧。':'接著找'+cast[next]+'。';
    say(thanks[id]+'　'+hint,[...(ready?[[s.photo?'拍合照':'拍合照 · +$60',groupPhoto,'good']]:[]),back,bye]);
  }
  function ice() {
    mode='ice';items=[];
    const order=[1,2,0];
    function scoop(prompt) {
      say(prompt,ingredients.map((v,i)=>[v,()=>{
        if(i!==order[items.length]){items=[];scoop('哎呀，這碗我自己吃！再來一次，紅豆打底、粉圓放中間，最後撒花生。');return;}
        items.push(i);
        if(items.length===3)stamp();
        else scoop(items.map(j=>ingredients[j]).join(' ＋ ')+'　接著放'+ingredients[order[items.length]]+'。');
      }]).concat([back]));
    }
    scoop('添福伯的老口味，紅豆打底、粉圓放中間，最後撒花生。你來幫我加料吧。');
  }
  function focus() {
    const dial=$('lensDial'),marker=$('lensHint');
    const target=37+Math.floor(Math.random()*42);
    function adjust(){
      const diff=target-Number(dial.value);
      $('view').style.filter='blur('+Math.min(6,Math.max(0,Math.abs(diff)-3)*0.19)+'px)';
      marker.textContent=Math.abs(diff)<=3?'對焦完成，按快門':diff>0?'往右轉 →':'← 往左轉';
    }
    function undo(){$('view').style.filter='';}
    say('這台相機比你年紀還大。轉動對焦環，看清我的眼鏡再按快門，幫我試拍一張。',[
      ['按快門',()=>{
        if(Math.abs(target-Number(dial.value))>3){line.textContent='還有點糊，再轉一點點。沒關係，慢慢來。';return;}
        undo();stamp();
      },'good'],['放回相機',()=>{undo();home();}]]);
    $('focusBox').hidden=false;dial.value=12;dial.oninput=adjust;adjust();dial.focus();
  }
  function dog(){
    say('豆花有點怕生。想認識牠的話先蹲低，讓牠自己走過來。',[
      ['蹲下來等牠',()=>{
        gesture='pet';
        say('牠聞了聞你的鞋，尾巴開始搖囉！要怎麼讓牠看鏡頭？',[
          ['輕聲喊「豆花，看這邊！」',stamp,'good'],
          ['學狗叫',()=>{gesture='';say('汪！牠以為你在找隔壁的黑輪，轉頭盯著巷口。',[['重新試試',dog],back]);}]]);
      },'good'],['揮手叫牠過來',()=>say('牠躲到我後面了。別急，讓牠慢慢認識你。',[['試著蹲低',dog],back])],back]);
  }
  function play(){
    const other=Math.floor(Math.random()*3);
    say('來，剪刀石頭布！一局定勝負，輸的人要學豆花叫。',hands.map((name,i)=>[name,()=>{
      const result=duel(i,other);
      stories.act(id,'play');
      gesture='play';elapsed=0;
      say('你出'+name+'，我出'+hands[other]+'。'+(result===0?'平手！有默契喔。':result>0?'你贏了。好啦，汪！':'你輸了。欸，豆花在等你叫呢！'),[['再來一局',play,'good'],back,bye]);
    }]).concat([back]));
  }
  function conflict(){
    say('對方會記得你說過的話。動手可能引來警察，或讓對方不再接受邀約。',[
      ['「靠北喔，在衝啥啦！」',()=>provoke('insult'),'risk'],
      ['動手推人',()=>provoke('shove'),'risk'],['算了，聊別的',home]]);
  }
  function provoke(kind){
    stories.act(id,kind);
    if(s.report!==null)incident(kind==='shove');else home();
  }
  function incident(shove) {
    mode='conflict';gesture=shove?'shove':'';elapsed=0;
    const settle=apology=>{
      const charge=stories.settle(apology);
      gesture='';
      say((apology?'雙方和解，警員做完紀錄後離開。':'警員做了紀錄，對方還在生氣。')+'　遊戲幣扣除 $'+charge+'，餘額 $'+wallet.cash+'。',[bye],'糾紛處理');
      mode='solo';
    };
    say((shove?'對方推開你，退到一旁報警。':'街坊已經報警。')+'巡邏車趕來處理糾紛。',[
      ['道歉和解 · 最多扣 $20',()=>settle(true),'good'],['接受處分 · 最多扣 $50',()=>settle(false)],
      ...(escape?.ready()?[['騎車離開 · 觸發追逐',()=>{leave();escape.start();},'risk']]:[])],'街頭糾紛');
    for(const b of options.children)b.disabled=true;
    timer=setTimeout(()=>{for(const b of options.children)b.disabled=false;},1800);
  }
  function date(){
    mode='date';
    if(s.date===3)return say('早安。昨晚很開心！今天我們各拍一張這條街的清晨，好嗎？',[back,bye]);
    if(s.date===2)return say('我喜歡和你在一起。我想跟你去附近的汽車旅館過夜，你也想嗎？',[
      ['我也想，今晚一起過夜',()=>{
        dialog.classList.add('overnight');
        say('兩人牽著手走進旅館。窗外的霓虹慢慢暗了下來。',[],'一夜過去');
        timer=setTimeout(()=>{
          if(!dialog.open)return;
          stories.act(3,'stay');onDay();
          dialog.classList.remove('overnight');date();
        },2300);
      },'good'],['今晚先到這裡',()=>say('當然可以，謝謝你陪我散步。回家小心！',[bye])],['我想當朋友就好',friends]]);
    if(s.date===1)return say('好啊，陪我沿著騎樓走走。你剛才最想拍的是什麼？',[
      ['雨後的霓虹倒影',()=>{stories.act(3,'walk');say('你也有注意到！我們邊走邊拍，連隔壁冰攤都收了。',[['聊聊接下來的安排',date],bye]);}],
      ['偷拍路過的情侶',()=>{stories.act(3,'friends');say('我不喜歡偷拍。今天就到這裡吧，之後當普通朋友就好。',[bye]);}],['先回去',leave]]);
    say('你也喜歡街拍？兩個人逛夜市，好像會比自己一個人有趣。',[
      ['「跟你一起看，這條街更好看了。」',()=>{
        if(!canInvite(s))return say('謝謝，不過我們才剛認識。我想先聊聊、猜個拳，熟一點再說。',[back,bye]);
        stories.act(3,'invite');date();
      },'good'],['我們當朋友就好',friends],back]);
  }
  function friends(){stories.act(3,'friends');say('好，就當朋友。下次碰面再來猜拳！',[back,bye]);}
  function groupPhoto(){
    sound?.playCameraShutter();
    mode='team';gesture='';dialog.classList.add('photo');
    say('大家看鏡頭！把這一刻留在街角。',[['按快門',()=>{waiting=true;},'good'],bye],'巷口的朋友們');
  }
  function capture(canvas){
    waiting=false;
    const print=document.createElement('canvas');
    print.width=canvas.width;print.height=canvas.height+Math.round(canvas.width*0.088);
    const ctx=print.getContext('2d');
    ctx.fillStyle='#ffefd5';ctx.fillRect(0,0,print.width,print.height);
    ctx.drawImage(canvas,0,0);
    ctx.font='bold '+Math.round(print.width*0.033)+'px sans-serif';
    ctx.fillStyle='#15323c';ctx.fillText('島嶼騎行　 /　 巷口最後一張合照',print.width*0.035,print.height-print.width*0.03);
    const rewarded=stories.act(id,'photo');
    say((rewarded?'沖洗完成，街坊送你 $60 遊戲幣。':'照片洗好了！')+' 相館會關門，這張照片可以留下來。',[['再拍一次',groupPhoto],bye],'合照完成');
    const save=$('savePhoto');save.href=print.toDataURL('image/png');save.hidden=false;
  }
  function open(person) {
    if(dialog.open)return;
    id=s.report??person?.role;
    if(id==null)return;
    brake();stage??=portraits(scene,factory);
    dialog.showModal();home();
  }
  $('endChat').onclick=leave;
  dialog.oncancel=e=>{e.preventDefault();leave();};
  window.addEventListener('keydown',e=>{
    if(!dialog.open)return;
    e.stopImmediatePropagation();
    if(e.repeat)return;
    if(/^[1-9]$/.test(e.key))options.children[+e.key-1]?.click();
    if(e.key.toLowerCase()==='e')leave();
  },true);
  return {open,dialog,count,draw(renderer,heading,dt,now,hide){
    elapsed+=dt;
    const visible=hide.filter(o=>o.visible);
    visible.forEach(o=>o.visible=false);
    stage.render(renderer,mode,id,heading,now,elapsed,items,gesture);
    visible.forEach(o=>o.visible=true);
    if(waiting)capture(renderer.domElement);
  }};
}
