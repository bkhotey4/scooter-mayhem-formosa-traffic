import {regions} from './Regions.js';
import {games,BoothRound,award,stampCount} from './Passport.js';

const $=id=>document.getElementById(id);
const palette=['#ec5a54','#39d6bc','#519ce8','#ef89b6','#ffc94b','#232d42'];
const sweets=['鳳梨酥','紅豆餅','珍珠奶茶','芋圓','麻糬','甜甜圈'];
const area=(i,n)=>({x:320+((i%n)-(n-1)/2)*(n===3?150:145),y:72+Math.floor(i/n)*110});

function draw(c,r){
  const type=r.region.game,t=r.time;
  const ellipse=(x,y,w,h,color)=>{
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  };
  const rect=(x,y,w,h,radius,color)=>{
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,radius);c.fill();
  };
  const text=(s,x,y,size,color='#fff3d4')=>{
    c.fillStyle=color;c.font='bold '+size+'px system-ui';c.textAlign='center';c.fillText(s,x,y);
  };
  const bg=c.createLinearGradient(0,0,0,364);
  bg.addColorStop(0,type===1?'#147483':'#4a263c');bg.addColorStop(1,type===1?'#08253f':'#171e38');
  c.fillStyle=bg;c.fillRect(0,0,640,364);
  if(type===0){
    for(let i=0;i<20;i++){
      ellipse(16+i*32,9,5,5,i%2?'#ffb96c':'#fff8ca');
      ellipse(16+i*32,355,5,5,i%2?'#fff8ca':'#ffb96c');
    }
    for(let row=0;row<3;row++)rect(52,118+row*110,536,6,3,'#bc7551');
    r.targets.forEach((b,i)=>{
      const {x,y}=area(i,3);
      if(b.ready>t){
        const k=(b.ready-t)/.68;
        for(let j=0;j<9;j++)ellipse(x+Math.sin(j*4)*(65-49*k),y+Math.cos(j*4)*(40-29*k),4*k,7*k,palette[j%5]);
        return;
      }
      const h=y+Math.sin(t*4+i)*3;
      ellipse(x,h+30,39,9,'#12192e66');
      const g=c.createRadialGradient(x-13,h-16,1,x,h,45);
      g.addColorStop(0,'#fff9df');g.addColorStop(.22,palette[b.type]);g.addColorStop(.76,palette[b.type]);g.addColorStop(1,'#1d112e');
      ellipse(x,h,37,43,g);ellipse(x,h+42,6,4,palette[b.type]);
      ellipse(x-14,h-19,6,9,'#ffffff9c');
      text(i+1,x,h+11,25,b.type===4?'#773e19':'#ffffff');
    });
  } else if(type===1) {
    for(let i=0;i<38;i++)rect((i*139+t*17)%680-40,(i*83)%365,15+i%5*8,2,1,'#caffe72e');
    for(let i=0;i<4;i++)rect(0,66+i*65,640,63,0,i%2?'#022f521b':'#86e5d20a');
    rect(269,0,102,364,0,'#feca5115');rect(319,0,2,364,0,'#ffd77895');
    for(const f of r.fish){
      if(f.ready>t)continue;
      const x=r.fishX(f),y=98+f.i*65+Math.sin(t*7+f.i)*5;
      c.save();c.translate(x,y);c.scale(Math.sign(f.speed),1);
      const m=palette[[1,2,3,4][f.i]];
      c.fillStyle=m;c.beginPath();c.moveTo(-25,0);c.lineTo(-54,-18);c.lineTo(-54,18);c.fill();
      ellipse(0,0,37,20,m);ellipse(0,8,31,10,'#ffffff65');
      ellipse(20,-5,7,7,'white');ellipse(22,-5,4,4,'#112234');
      ellipse(-5,-2,10,6,'#14305238');
      c.restore();
    }
    const depth=Math.max(0,(r.castUntil-t)/.62);
    const hook=29+(r.line-29)*Math.sin(Math.PI*depth);
    rect(318,0,4,hook,2,'#fff8df');
    c.beginPath();c.arc(330,hook,10,0,Math.PI);c.lineWidth=4;c.strokeStyle='#ffdf88';c.stroke();
    text('下 鉤',320,58,17);
  } else {
    r.deck.forEach((v,i)=>{
      const {x,y}=area(i,4),done=r.matched.has(i),up=done||r.pair.includes(i);
      if(i===r.cursor)rect(x-68,y-51,136,102,13,'#ffda71');
      rect(x-64,y-47,128,94,10,done?'#90cdb6':up?'#fff1cf':'#a03943');
      if(!up) {
        rect(x-59,y-42,118,84,7,'#ffcb8145');rect(x-57,y-40,114,80,6,'#963143');
        text('福',x,y+13,35,'#ffdc9b');return;
      }
      if(v===2){
        rect(x-15,y-29,30,38,4,'#cc8954');rect(x-19,y-30,38,5,2,'#6d372a');
        for(let k=0;k<4;k++)ellipse(x-10+k*7,y+3,3,3,'#301b2a');
      } else if(v===0){
        rect(x-24,y-30,48,38,8,'#e69740');rect(x-20,y-28,40,29,5,'#ffc368');
      } else if(v===3||v===4){
        ellipse(x,y,35,11,'white');
        for(let j=0;j<3;j++)ellipse(x+17*(j-1),y-11-(j%2)*9,13,12,v===3?['#9863bb','#fdb050','#c2a2dd'][j]:'#f5d0b9');
      } else {
        ellipse(x,y-9,23,22,'#b95b2f');ellipse(x,y-13,22,19,v===1?'#eb9b58':'#e78392');
        if(v===5)ellipse(x,y-12,8,7,'#783e2e');
      }
      text(sweets[v],x,y+35,17,'#452d35');
    });
  }
  if(r.until>t){
    rect(227,153,186,49,16,'#121c35d9');text(r.note,320,185,23);
  }
}

export function islandArcade(wallet,sound,brake,visit) {
  const map=$('passport'),play=$('arcade'),canvas=$('boothScreen'),c=canvas.getContext('2d');
  c.scale(2,2);
  let round=null,region=null,running=false,last=0,raf;
  function refresh(){
    const n=stampCount(wallet.tour);
    $('islandCount').textContent=n+' / 22　→';
    $('stampCount').textContent=n+' / 22';
  }
  function browse(){
    const grid=$('regionGrid');grid.replaceChildren();refresh();
    for(const item of regions){
      const game=games[item.game];
      const b=document.createElement('button'),line=document.createElement('small');
      b.textContent=item.name+'　'+(wallet.tour.scores[item.id]>=game.goal?'✓ '+wallet.tour.scores[item.id]+' 分':'');
      line.textContent=game.name+' · '+item.snack;
      b.className='theme'+item.game;
      b.append(line);
      b.onclick=()=>{map.close();visit(item);};
      grid.append(b);
    }
    map.showModal();
  }
  function status(){
    $('gameTime').textContent='剩 '+Math.ceil(round.left)+' 秒';
    $('gameScore').textContent=round.score+' / '+round.game.goal+' 分';
  }
  function end(){
    running=false;
    const result=award(wallet,round);
    if(!result)return;
    const {won,fresh,pay,bonus,best}=result;
    refresh();
    if(won)sound.playCash();else sound.playUiClick();
    $('gameStatus').textContent=(won?(fresh?region.name+'集章成功！':'挑戰成功！')+' +$'+pay+(bonus?'（含集章獎勵 $'+bonus+'）':''):'差 '+(round.game.goal-round.score)+' 分過關！')+'　最佳 '+best+' 分';
    $('playBooth').hidden=false;$('playBooth').textContent='再玩一次';
    $('nextCity').hidden=false;
  }
  function frame(now){
    if(!running||!play.open)return;
    round.tick(document.hidden?0:Math.max(0,Math.min(.15,(now-last)/1000)));
    last=now;draw(c,round);status();
    if(!round.left){end();return;}
    raf=requestAnimationFrame(frame);
  }
  function start(){
    if(running)return;
    round=new BoothRound(region);running=true;
    $('gameStatus').textContent=round.game.rule;
    $('playBooth').hidden=$('nextCity').hidden=true;
    canvas.focus();last=performance.now();frame(last);
  }
  function show(item){
    if(!item||document.querySelector('dialog[open]'))return;
    brake();$('tools').open=false;region=item;
    round=new BoothRound(item);round.tick(0);
    $('gameTitle').textContent=item.name+'　'+round.game.name;
    $('gameStatus').textContent=round.game.rule+'　首勝 $120，重玩 $25。最佳 '+wallet.tour.scores[item.id]+' 分。';
    $('playBooth').textContent='開始挑戰';$('playBooth').hidden=false;
    $('nextCity').hidden=true;
    status();draw(c,round);play.showModal();
  }
  function hit(i){
    if(!running||!play.open)return;
    const points=round.hit(i);
    if(points>0)sound.playRingTossClink();else sound.playUiClick();
  }
  canvas.onpointerdown=e=>{
    if(!running)return;
    e.preventDefault();
    const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*640/b.width,y=(e.clientY-b.top)*364/b.height;
    if(region.game===1){hit(0);return;}
    const n=region.game===0?3:4;
    for(let i=0;i<n*3;i++){
      const q=area(i,n);
      if(Math.abs(q.x-x)<(n===3?44:65)&&Math.abs(q.y-y)<49){hit(i);break;}
    }
  };
  window.addEventListener('keydown',e=>{
    if(!play.open&&!map.open)return;
    e.stopImmediatePropagation();
    if(!play.open||!running)return;
    if(e.key===' '||e.key.startsWith('Arrow'))e.preventDefault();
    if(e.repeat)return;
    if(region.game===0&&/^[1-9]$/.test(e.key))hit(Number(e.key)-1);
    if(region.game===2){
      const move={ArrowRight:1,ArrowLeft:-1,ArrowUp:-4,ArrowDown:4}[e.key]||0;
      round.cursor=(round.cursor+move+12)%12;
    }
    if(e.key===' '&&region.game!==0)hit(round.cursor);
  },true);
  $('regions').onclick=browse;
  $('closePassport').onclick=()=>map.close();
  $('leaveArcade').onclick=()=>play.close();
  $('playBooth').onclick=start;
  $('nextCity').onclick=()=>{play.close();browse();};
  play.onclose=()=>{running=false;cancelAnimationFrame(raf);brake();};
  refresh();
  return {show,play,map,browse};
}
