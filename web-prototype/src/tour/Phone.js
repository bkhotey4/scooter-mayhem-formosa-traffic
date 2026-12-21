import { duels } from './NightCrew.js';
import { orders, teas, toppings, remembers, sweetness, TeaOrders } from './TeaOrders.js';
import { friendLevel } from './StreetStories.js';
import { metres } from './Geo.js';
import { direction } from './SideTrips.js';

const $=id=>document.getElementById(id);
const names=['阿春嬤','添福伯','阿哲','小晴'];
const colors=['#b94935','#315b87','#24705b','#9f4f74'];
const count=v=>orders.filter((_,i)=>v&(1<<i)).length;
const recipe=o=>teas[o.tea]+'加'+toppings[o.extra]+' · '+o.sugar/10+' 分糖';
const node=(type,cls,label)=>{
  const n=document.createElement(type);n.className=cls;n.textContent=label;return n;
};

export function streetPhone(wallet,locals,sound,brake,context) {
  const shop=new TeaOrders(wallet);
  const dialog=$('mobile'),feed=$('phoneFeed'),foot=$('phoneFoot'),route=$('phoneRoute');
  let tracked=null,incoming=shop.unread(),until=0,toast='',timer=null;
  let tea=-1,extra=-1;
  function target(){return locals[shop.target??tracked]??null;}
  function distance(a) {
    const {p}=context();
    return a?.station?Math.hypot(a.x-p.x,a.z-p.z)*metres(p):Infinity;
  }
  function blocked(){
    return shop.order&&(shop.locked(shop.active)||!locals[shop.order.id].station||!locals[0].station);
  }
  function nearby(){
    return !context().mounted&&distance(target())<=4.5;
  }
  function routeText(){
    const {p,heading,mounted}=context(),a=target();
    if(!a?.station)return '街坊不在附近';
    const name=names[a.role],near=distance(a)<=4.5;
    const action=shop.order&&!blocked()?(shop.ready?'交茶':'調飲'):'交談';
    return name+' · '+(near?(mounted?'停穩按 G 下車':action+(action==='交談'?' E':' V')):direction(p,a,heading,metres(p)));
  }
  function hud(now) {
    const unread=shop.unread(),fresh=unread&~incoming;
    if(fresh){
      const o=orders.find((_,i)=>fresh&(1<<i));
      toast=names[o.id]+' 傳來新訊息';until=now+5500;
      sound.playAppNotification();
    }
    incoming=unread;
    $('unread').hidden=!unread;
    $('unread').textContent=count(unread);
    route.hidden=context().paused||(!target()&&!unread&&now>=until);
    if(!route.hidden)route.textContent=target()?routeText():now<until?toast:'新訊息 · 冰菓室打工 V';
  }
  function stopMeter(){
    if(timer!==null)cancelAnimationFrame(timer);
    timer=null;
  }
  function page(title,kicker,back=true) {
    stopMeter();feed.replaceChildren();foot.replaceChildren();
    $('phoneTitle').textContent=title;$('phoneKicker').textContent=kicker;
    $('phoneBack').hidden=!back;$('teaBench').hidden=true;
    if(!dialog.open){brake();$('tools').open=false;dialog.showModal();}
    dialog.scrollTop=0;
  }
  function button(label,fn,cls='') {
    const b=node('button',cls,label);b.onclick=fn;foot.append(b);return b;
  }
  function close(){dialog.close();stopMeter();brake();}
  function contacts(){
    page('街坊訊息','我的手機　／　錢包 $'+wallet.cash,false);
    const {done,perfect}=wallet.tea;
    const intro=node('div','summary','阿春冰菓室　'+count(done)+' / 4 杯　·　完美 '+count(perfect)+' 杯');
    intro.append(node('small','',done===15?'街坊熟客獎勵已啟用，跑腿每單多 $10。':'替街坊調飲。送完四杯，以後每趟跑腿多賺 $10。'));
    feed.append(intro);
    const stage=duels[wallet.crew.times.length],row=node('button','thread');
    const info=node('div',''),title=node('strong','','夜班車隊');
    info.append(title,node('small','',stage?['阿凱','阿哲','小晴'][stage.id]+' 邀你挑戰「'+stage.title+'」':'已入隊 · 隨時回來刷新紀錄'));
    row.append(node('span','avatar','夜'),info,node('em','',wallet.crew.times.length+' / 3　›'));
    row.firstChild.style.background='#38295f';
    row.onclick=()=>{close();context().crew();};
    feed.append(row);
    const fares=context().fares;
    if(fares){
      const fareRow=node('button','thread'),data=wallet.fares;
      const text=node('div','');
      text.append(node('strong','','深夜雙載'),node('small','','林姨、小芸、阿成　／　'+data.count+' 趟'));
      fareRow.append(node('span','avatar','搭'),text,node('em','',data.stars.reduce((a,b)=>a+b,0)+' / 9 ★'));
      fareRow.firstChild.style.background='#137772';
      fareRow.onclick=()=>{
        page('夜班候車亭','在站牌旁停穩按 E，選擇想接送的乘客。');
        feed.append(node('div','summary','雙載相簿　／　'+data.photos.filter(Boolean).length+' 張'));
        ['林姨 · 末班車','小芸 · 大夜班的早餐','阿成 · 交班前一程'].forEach((name,i)=>{
          if(data.photos[i]){
            const link=node('a','farePrint',''),img=node('img','');
            img.alt=name+'的雙載合照';img.src=data.photos[i];link.href=img.src;
            link.download='Formosa-'+(i+1)+'.jpg';
            link.append(img,node('small','',name+'　／　下載照片'));feed.append(link);
          }
          const line=(data.people&(1<<i)?'熟客 +$25　':'')+(data.long&(1<<i)?'已完成加碼　':'');
          button(name+'　'+line+'★ '+data.stars[i]+'/3',()=>{close();fares(i);},'cta');
        });
        button('返回街上',close);
      };
      feed.append(fareRow);
    }
    orders.forEach((o,i)=>{
      const id=o.id,bit=1<<i,unread=shop.unread()&bit;
      const row=node('button','thread'+(unread?' new':''),'');
      const portrait=node('span','avatar',['春','福','哲','晴'][id]);
      portrait.style.background=colors[id];
      const text=node('span','','');
      const status=done&bit?(perfect&bit?'完美送達':'已送達'):shop.active===i?(shop.ready?'待交茶':'調飲中'):unread?'新訊息':shop.locked(i)?'尚未開放':'$'+o.pay;
      text.append(node('strong','',names[id]),node('small','',shop.locked(i)&&!(done&bit)?shop.locked(i):recipe(o)));
      row.append(portrait,text,node('em','',status));
      row.onclick=()=>thread(i);feed.append(row);
    });
    if(target())button('返回街上 · '+routeText(),close,'cta');
    if(tracked!==null&&!shop.order)button('停止尋人',()=>{tracked=null;contacts();});
    button('查看附近交通與任務',planner);
  }
  function planner(){
    page('行程','我的手機　／　附近');
    const {station,p,heading,mounted,side,region}=context();
    feed.append(node('div','summary',station?station.station.name+'站 · '+(station.distance<=9?(mounted?'下車後按 T 搭車':'按 T 搭車'):direction(p,station.station,heading,metres(p))):region?region.road+' · 攔小黃 Y ／ 封街賽 X':'捷運、台鐵快車在「信義路・台北 101」示範街區開放。'));
    if(station)feed.append(node('div','subtle','安和口 → 光復口 → 世貿廣場 → 101 廣場。台鐵快車不停光復口。'));
    feed.append(node('div','bubble',wallet.job?'跑腿中 · '+wallet.job.item+'　$'+wallet.job.pay:'沒有跑腿訂單 · 按 F 接單'));
    feed.append(node('div','bubble',side));
    if(target())feed.append(node('div','bubble',routeText()));
    button('回街上',close,'cta');
    if(station||region) {
      button('環島公路與跨城接駁 K',()=>{close();$('roadLink').click();});
      button((region?.road||'信義路')+'封街賽 X',()=>{close();$('sprint').click();});
      if(!mounted)button('招手攔小黃 Y',()=>{close();$('hail').click();});
    }
    button('沿途任務 B',()=>{close();$('sideLink').click();});
  }
  function thread(i) {
    shop.read(i);
    const o=orders[i],id=o.id,done=wallet.tea.done&(1<<i),lock=shop.locked(i);
    const available=locals[0].station&&locals[id].station;
    const bond=friendLevel(wallet.story,id);
    page(names[id],['生氣中','初次見面','聊得來','熟面孔','好交情'][bond+1]+'　／　街坊訊息');
    const say=(msg,mine=false)=>feed.append(node('div','bubble'+(mine?' mine':''),msg));
    if(done){
      say('今天這杯 '+recipe(o)+'，送到囉！',true);say(o.thanks);
      feed.append(node('div','summary','送達獎金 $'+o.pay+(wallet.tea.perfect&(1<<i)?'　精準甜度 +$25':'')));
    } else if(lock){
      say(lock+'，再回來看看。');
    } else {
      if(remembers(wallet,id))say(o.memory);
      else if(id===3&&(wallet.sideStamps&2))say('我看到你拍的小黃了，抓得好準！');
      else if(id===1&&(wallet.sideStamps&1))say('上次幫我找回的底片，已經洗好囉！');
      else if(bond>0)say('上回聊完就一直想再找你。');
      say(o.line);say(recipe(o)+'，謝謝！');
      if(shop.active===i)say(shop.ready?'封好杯了，馬上拿過去。':'收到，我去找阿春嬤。',true);
      feed.append(node('div','summary','報酬 $'+o.pay+'　精準甜度再加 $25'));
    }
    if(!available&&!done)feed.append(node('div','subtle','這裡沒有完整的街坊攤位，請換到信義路。'));
    if(shop.active===i) {
      if(!blocked()&&nearby())button(shop.ready?'親手交茶':'到攤位調飲',act,'cta');
      else button('回街上 · '+routeText(),close,'cta');
      button('取消飲料單',()=>{shop.cancel();contacts();},'cancel');
    } else if(!shop.order) {
      if(!lock&&available)button('我來幫忙 · 接單',()=>{
        if(!shop.accept(i))return;
        tracked=null;sound.playAppNotification();
        if(nearby())brew();else close();
      },'cta');
      if(locals[id].station)button('在地圖標出'+names[id],()=>{tracked=id;close();});
    } else button('查看手上的飲料單',()=>thread(shop.active));
    button('回訊息列表',contacts);
  }
  function refreshCup(){
    $('liquid').style.backgroundColor=['#b75821','#cf9037','#d6aa7c'][tea]||'#fff9e9';
    $('pearls').style.setProperty('--boba',['#302023','#191d24','#ffe077'][extra]||'transparent');
    for(const [key,value] of [['teaOptions',tea],['extraOptions',extra]])
      Array.from($(key).children).forEach((b,i)=>b.setAttribute('aria-pressed',String(value===i)));
  }
  function brew(){
    const o=shop.order;
    page('阿春冰菓室',names[o.id]+'的訂單　／　$'+o.pay);
    $('teaBench').hidden=false;
    tea=extra=-1;refreshCup();
    $('recipe').textContent=recipe(o);
    $('teaNote').textContent='選茶底和配料，開始加糖後在綠色區按停。深綠區多賺 $25。';
    $('teaZone').style.left=(o.sugar-10)+'%';
    $('sugarLabel').textContent='甜度目標　'+o.sugar+'%';
    $('teaNeedle').style.left='0%';
    $('pourTea').textContent='開始加糖';
  }
  for(const [key,items] of [['teaOptions',teas],['extraOptions',toppings]])items.forEach((name,i)=>{
    const b=node('button','',name);
    b.onclick=()=>{
      if(timer!==null)return;
      if(key==='teaOptions')tea=i;else extra=i;
      refreshCup();sound.playUiClick();
    };
    $(key).append(b);
  });
  let started;
  function gauge() {
    const value=sweetness(performance.now()-started);
    $('teaNeedle').style.left=value+'%';
    $('sugarLabel').textContent='甜度 '+value+'%　／　目標 '+shop.order.sugar+'%';
    timer=requestAnimationFrame(gauge);
  }
  $('pourTea').onclick=()=>{
    const o=shop.order,note=$('teaNote');
    if(!o||!nearby()||blocked()||shop.ready)return;
    if(tea!==o.tea||extra!==o.extra){
      note.textContent=tea!==o.tea?'茶底再確認一下，客人點的是'+teas[o.tea]+'。':'配料要加'+toppings[o.extra]+'喔！';
      return;
    }
    if(timer===null){
      started=performance.now();gauge();sound.playHerbalTeaPour();
      $('pourTea').textContent='停！封杯';note.textContent='指針會來回移動，按按鈕或空白鍵停下。';return;
    }
    stopMeter();
    const sugar=sweetness(performance.now()-started);
    $('teaNeedle').style.left=sugar+'%';
    $('sugarLabel').textContent='甜度 '+sugar+'%　／　目標 '+o.sugar+'%';
    if(!shop.mix(tea,extra,sugar)){
      note.textContent=sugar<o.sugar?'甜度不夠，重新試一次。':'太甜了，這杯重做吧。';
      $('pourTea').textContent='重新加糖';return;
    }
    sound.playUpgradeChime();
    page('封杯完成','阿春冰菓室');
    feed.append(node('div','summary',recipe(o)+(shop.bonus?' · 完美甜度 +$25':' · 甜度合格')));
    button(nearby()?'交給'+names[o.id]:'去找'+names[o.id]+' · '+routeText(),nearby()?act:close,'cta');
  };
  function act(){
    if(!nearby()||blocked()||!shop.order)return;
    if(!shop.ready){brew();return;}
    const i=shop.active;
    if(shop.deliver(target().role)){sound.playCash();thread(i);}
  }
  function open(){
    if(context().paused||document.querySelector('dialog[open]'))return;
    if(shop.order&&nearby()&&!blocked())act();
    else if(shop.order)thread(shop.active);
    else contacts();
  }
  function reset(){
    shop.cancel();tracked=null;until=0;route.hidden=true;
  }
  $('phoneBack').onclick=contacts;$('phoneClose').onclick=close;
  dialog.onclose=()=>{if(!dialog.open){stopMeter();brake();$('inbox').blur();route.blur();}};
  $('inbox').onclick=open;route.onclick=open;
  window.addEventListener('keydown',e=>{
    if(!dialog.open)return;
    e.stopImmediatePropagation();
    if(e.key.toLowerCase()==='v'){e.preventDefault();if(!e.repeat)close();}
    if(e.key===' '&&!$('teaBench').hidden){e.preventDefault();if(!e.repeat)$('pourTea').click();}
  },true);
  return {shop,dialog,open,hud,target,reset};
}
