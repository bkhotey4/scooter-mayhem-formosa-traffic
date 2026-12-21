import {hands,duel} from './StreetStories.js';

// One win per acquaintance during a visit. Rebuilt crowds don't carry
// another person's dialogue or bad mood into a new district.
export function sidewalkTalk(say,wallet,sound,job,track){
  const friends=new WeakMap();
  return function open(person,lines,avenue){
    const [who,first,again]=lines;
    if(!friends.has(person))friends.set(person,{met:false,won:false,angry:false});
    const f=friends.get(person);
    const quit=['先走了'];
    const speak=(line,opts)=>say(who,line,opts,null,person);
    const home=()=>{
      if(f.angry)return speak('上次你那樣講，我到現在還是很不爽。',[
        ['剛剛是我不對，抱歉',()=>{f.angry=false;speak('好啦，扯平。下次有話好好說。',[['再聊一下',home],quit]);}],quit]);
      const options=[[f.won?'再玩一場':'猜拳，兩勝拿 $25',play]];
      if(!wallet.job)options.push(['有什麼要我幫忙？',job]);
      if(avenue)options.push(['打聽 101',()=>speak('去 101 廣場站往西走，對面有間紅招牌的日光照相館。老闆正在找人代班拍煙火。',[['在地圖標出來',track],quit])]);
      options.push(['嗆聲「擋路喔！」',()=>{f.angry=true;sound.playDeny();speak('你趕時間，別人就不趕嗎？不想跟你聊了。',[['等等，我道歉',()=>{f.angry=false;speak('好啦，沒事。',[['繼續聊',home],quit]);}],quit]);}],quit);
      speak(f.won?'猜拳高手又來啦！再比一場？':f.met?again:first,options);f.met=true;
    };
    function play(){
      let mine=0,theirs=0;
      function round(text){
        const answer=Math.floor(Math.random()*3);
        const opts=hands.map((name,index)=>[name,()=>{
          const result=duel(index,answer);
          if(result===1)mine++;
          if(result===-1)theirs++;
          const line='你出'+name+'，我出'+hands[answer]+'。'+(result===0?'平手！':result===1?'這把你贏。':'這把我贏。');
          if(mine===2){
            const pay=f.won?0:25;
            if(pay){wallet.cash+=pay;wallet.save();sound.playCash();}
            f.won=true;speak(line+' '+mine+' 比 '+theirs+'，'+(pay?'請你喝杯紅茶，收下 $25！':'你又贏啦！'),[['再玩一場',play],quit]);
          }else if(theirs===2){
            speak(line+' '+mine+' 比 2，換你請客？開玩笑的啦！',[['再挑戰',play],quit]);
          }else round(line);
        }]);
        speak('你 '+mine+'　對　'+theirs+' '+who+'　／　'+text,[...opts,quit]);
      }
      round(f.won?'這次比好玩的喔。':'先拿到兩勝，飲料錢我出。');
    }
    home();
  };
}
