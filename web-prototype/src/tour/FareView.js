import * as T from 'three';
import {box,part,paint,rod} from '../models/StreetArt.js';
import {flattenRigid} from '../models/Flatten.js';
import {customerModels,animate} from './MartView.js';
import {passengers} from './NightFare.js';

const light=c=>new T.MeshBasicMaterial({color:c});
const ink=paint(0x132638,.39,.34),pearl=light(0xfff3cd),mint=light(0x4feccc),gold=light(0xffba44);
function sign(g,w,h,x,y,z,draw){
  const cv=document.createElement('canvas');
  cv.width=Math.round(w*170);cv.height=Math.round(h*170);
  const c=cv.getContext('2d');c.scale(cv.width/w,cv.height/h);
  c.fillStyle='#102c38';c.fillRect(0,0,w,h);c.textBaseline='middle';
  const write=(msg,u,v,size,col='#faf3cc',max=w-u)=>{
    c.fillStyle=col;c.font='900 '+size+'px "Microsoft JhengHei",sans-serif';c.fillText(msg,u,v,max);
  };
  draw(c,write);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const obj=part(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
  obj.rotation.y=Math.PI;
}
function shelter(){
  const g=new T.Group();
  box(g,5.7,.11,1.9,paint(0x585b60),0,.058,1.09);
  box(g,5.74,.13,1.96,ink,0,2.92,1.06,.049);
  box(g,5.64,.065,1.91,gold,0,3.01,1.06);
  box(g,5.38,.035,.22,pearl,0,2.835,.83);
  box(g,5.5,.46,.14,ink,0,2.65,.14);
  sign(g,5.43,.414,0,2.655,.063,(c,t)=>{
    c.fillStyle='#ffc24f';c.fillRect(0,0,1.01,.42);t('夜 間',.12,.22,.274,'#122031',.82);
    t('夜班候車亭',1.21,.218,.296);t('24H   •   RIDE',3.83,.22,.202,'#97f8df');
  });
  for(const x of [-2.64,-.9,.9,2.64])box(g,.084,2.82,.1,ink,x,1.45,1.84);
  for(const x of [-2.62,2.62])box(g,.081,2.7,.083,ink,x,1.4,.26);
  for(let i=0;i<6;i++)box(g,3.08,.053,.092,paint(0x915539),.87,.59,1.14+i*.104,.018);
  for(const x of [-.5,1.02,2.18])box(g,.107,.49,.39,ink,x,.35,1.36);
  for(const y of [.95,1.065,1.18])box(g,3.1,.09,.055,paint(0xbc7a4f),.87,y,1.73,.014);
  box(g,1.6,2.28,.096,ink,-1.77,1.4,1.82);
  sign(g,1.49,2.14,-1.77,1.4,1.767,(c,t)=>{
    t('深夜雙載',.105,.205,.29,'#6bffdc');
    t('NIGHT LINE',.12,.446,.149);
    const stops=['候車亭','街口轉乘','加碼接送'];
    for(let j=0;j<3;j++){
      const y=.8+j*.414;
      c.fillStyle='#ffbf45';if(j!==2)c.fillRect(.22,y,.032,.43);
      c.beginPath();c.arc(.237,y,.074,0,Math.PI*2);c.fill();t(stops[j],.445,y,.178);
    }
    t('請戴安全帽  •  平安回家',.107,1.985,.107,'#ffbf45');
  });
  for(const x of [-1.72,-.72,.3,1.28,2.26])box(g,.69,.024,.15,gold,x,.053,-.36);
  flattenRigid(g,[],{wholeBody:true});
  return g;
}
// Two reusable road signs. Update the name panels only when the district changes.
function advanceSign(){
  const group=new T.Group(),steel=paint(0x96a7a6,.52,.68);
  rod(group,[0,0,0],[0,7.28,0],.097,steel);
  for(const y of [5.48,6.8])rod(group,[0,y,0],[0,y,-5.72],.065,steel);
  rod(group,[0,4.68,0],[0,5.53,-2.4],.071,steel);
  box(group,.116,1.86,5.52,steel,-.09,6.14,-3.03,.044);
  for(const z of [-.86,-3,-5.13])box(group,.28,.085,.68,pearl,-.26,7.126,z);
  flattenRigid(group,[],{wholeBody:true});
  const sheet=document.createElement('canvas');sheet.width=864;sheet.height=286;
  const c=sheet.getContext('2d'),map=new T.CanvasTexture(sheet);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const board=part(group,new T.PlaneGeometry(5.43,1.8),new T.MeshBasicMaterial({map}),-.154,6.14,-3.03);
  board.rotation.y=-Math.PI/2;group.visible=false;
  function paintSign(stop,dist){
    c.fillStyle='#006244';c.fillRect(0,0,864,286);
    c.strokeStyle='#f3fff6';c.lineWidth=6;c.strokeRect(8,8,848,270);
    c.strokeStyle='#f2fff8';c.lineWidth=22;c.lineJoin='round';c.lineCap='round';
    c.beginPath();c.moveTo(102,215);c.lineTo(102,62);c.moveTo(49,124);c.lineTo(102,62);c.lineTo(155,124);c.stroke();
    c.fillStyle='#fcffef';c.font='900 115px "Microsoft JhengHei",sans-serif';c.fillText(stop.name,207,148,607);
    c.font='bold 56px "Microsoft JhengHei",sans-serif';c.fillText('前方　'+dist+' 公尺',211,236,597);
  }
  return {group,set(stop,dist){paintSign(stop,dist);map.needsUpdate=true;}};
}
function pillion(factory,bike){
  const body=factory.createRider(),grip=[.192,.183,.412],parts=[];
  const hip=bike.getObjectByName('rider'),cargo=bike.getObjectByName('cargoMountPivot');
  body.name='nightPassenger';body.visible=false;bike.add(body);
  body.traverse(o=>{
    if(o.userData.outfitOnly||o.userData.partType==='backpack')o.visible=false;
    if(o.isMesh&&['helmet','jacket'].includes(o.userData.partType))parts.push(o);
  });
  const upper=body.getObjectByName('riderUpper');
  const cushion=box(body,.334,.079,.365,ink,0,-.115,-.026,.035);
  box(upper,.23,.24,.118,paint(0x182533),0,.242,-.174,.044);
  box(upper,.189,.086,.025,paint(0x294854),0,.207,-.23,.012);
  box(upper,.172,.014,.01,pearl,0,.248,-.246);
  for(const side of [-1,1]){
    rod(upper,[side*.085,.371,-.125],[side*.119,.15,-.163],.011,ink);
    rod(body,[side*.09,-.199,.06],[side*.235,-.438,.122],.014,ink);
    box(body,.136,.033,.074,ink,side*.224,-.443,.122,.012);
  }
  body.userData.setPose({grip,foot:[.229,-.425,.11],lean:.099});
  let pitch=0,id=-1,loaded=false,oldCargo=true;
  function mount(i){
    if(!loaded)oldCargo=cargo.visible;
    loaded=true;id=i;pitch=0;
    const p=passengers[i];
    for(const obj of parts){
      if(obj.userData.partType==='jacket')obj.material=paint(p.color,.76);
      else if(obj.geometry.type==='SphereGeometry')obj.material=paint(p.hat,.23,.22);
    }
    const high=hip.position.z<-.12;
    body.position.set(0,hip.position.y+(high?.142:.083),hip.position.z-.458);
    cushion.scale.y=high?1.3:1;
    body.visible=true;cargo.visible=false;
  }
  function dismount(){if(loaded)cargo.visible=oldCargo;loaded=body.visible=false;}
  function frame(rider,t,dt){
    if(!loaded)return;
    pitch=T.MathUtils.damp(pitch,T.MathUtils.clamp(-rider.longAccel*.005,-.071,.094),7,dt);
    const roll=-rider.rollAngle*.28;
    const look=Math.sin(t*.96+id)*.14-.18*rider.smoothedSteer;
    body.userData.followBars(null,grip,pitch,roll,look,.004*Math.sin(t*7));
  }
  return {mount,dismount,frame};
}
function printRide(scene,renderer,s,run){
  // Render one clean street photograph at a fixed aspect ratio, independent
  // of the player's screen. No browser UI or external image service is used.
  const w=960,h=540;
  const target=new T.WebGLRenderTarget(w,h,{samples:Math.min(4,renderer.capabilities.maxSamples)});
  target.texture.colorSpace=T.SRGBColorSpace;
  const prev=renderer.getRenderTarget(),pixels=new Uint8Array(w*h*4);
  const cam=new T.PerspectiveCamera(51,w/h,.08,2450);
  const x=Math.sin(s.rider.heading),z=Math.cos(s.rider.heading);
  cam.position.set(-2.34*x+1.76*z,.94,-2.34*z-1.76*x);
  cam.lookAt(.77*x,1.28,.77*z);
  try{
    renderer.setRenderTarget(target);renderer.render(scene,cam);
    renderer.readRenderTargetPixels(target,0,0,w,h,pixels);
  }finally{renderer.setRenderTarget(prev);target.dispose();}
  const paper=document.createElement('canvas');paper.width=w;paper.height=h;
  const ctx=paper.getContext('2d'),img=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)img.data.set(pixels.subarray(y*w*4,(y+1)*w*4),(h-1-y)*w*4);
  ctx.putImageData(img,0,0);
  const grad=ctx.createLinearGradient(0,365,0,h);
  grad.addColorStop(0,'#060e1c00');grad.addColorStop(1,'#071020ee');
  ctx.fillStyle=grad;ctx.fillRect(0,365,w,h-365);
  ctx.fillStyle='#ffd45e';ctx.fillRect(37,451,6,53);
  ctx.font='900 30px "Microsoft JhengHei",sans-serif';ctx.fillStyle='#fff3db';
  ctx.fillText((s.city.region?.name||'台北')+'　／　'+run.person.title,59,475);
  ctx.font='600 16px "Microsoft JhengHei",sans-serif';ctx.fillStyle='#8cf9db';
  ctx.fillText('與'+run.person.name+'同行　 ·　 '+run.target.name+'方向',60,504);
  ctx.font='italic 900 22px sans-serif';ctx.textAlign='right';ctx.fillStyle='#ffe3a3';
  ctx.fillText('FORMOSA RIDE',w-36,503);
  for(const quality of [.84,.71,.55,.4]){
    const data=paper.toDataURL('image/jpeg',quality);
    if(data.length<230000&&data.startsWith('data:image/jpeg;'))return data;
  }
  return '';
}
export function fareView(scene,factory,bike){
  const boards=[advanceSign(),advanceSign()];
  for(const board of boards)scene.add(board.group);
  let previous=null,goodbye=null;
  const root=shelter(),clients=customerModels();
  const pool=new T.PointLight(0xffe2b4,10,5.8);pool.position.set(-.54,2.29,-1.58);root.add(pool);
  const portraitLight=new T.PointLight(0xffe9d2,9,4.9);
  portraitLight.visible=false;scene.add(portraitLight);
  const guests=clients.map(group=>({group,x:0,z:0,portraitLight}));
  const halo=part(root,new T.RingGeometry(1.03,1.115,48),mint,0,.106,0);
  halo.rotation.x=-Math.PI/2;
  const beacon=part(root,new T.OctahedronGeometry(.185),gold,0,2.07,-.23);
  const goal=new T.Group(),island=part(goal,new T.RingGeometry(7.61,7.95,64),mint,0,.082,0);
  island.rotation.x=-Math.PI/2;
  const pole=part(goal,new T.OctahedronGeometry(.7),gold,0,3.1,0);
  for(let i=0;i<3;i++)for(const d of [-1,1]){
    const strip=box(goal,1.69,.035,.27,pearl,-3.6+i*1.65,.087,d*.705);
    strip.rotation.y=d*.62;
  }
  const fill=new T.PointLight(0xffe0b3,8.4,4.45);
  fill.position.set(0,2.38,-1.05);scene.add(fill);
  scene.add(root,...clients,goal);
  let rider;
  function hide(){
    fill.visible=root.visible=goal.visible=false;
    for(const g of clients)g.visible=false;
    for(const b of boards)b.group.visible=false;
  }
  function draw(s,route,index,run,t,dt){
    hide();
    const {city,p,guest}=s;
    const x=city.x(p),z=city.z(p),stop=route[0];
    if(previous!==city){
      boards.forEach((b,i)=>b.set(route[i+1],i?100:60));
      previous=city;
    }
    boards.forEach(({group},i)=>{
      const offset=route[i+1].x-(i?100:60)-x;
      group.visible=Math.abs(offset)<245&&Math.abs(z)<92;
      group.position.set(offset,0,12.95-z);
    });
    const a=stop.x-x,b=stop.z-z;
    if(Math.hypot(a,b)<127){
      root.visible=true;root.position.set(a,0,b);
      const human=clients[index];
      if(!run){
        human.visible=true;human.position.set(a,.044,b-.24);
        human.rotation.y=Math.hypot(a,b)<9?Math.atan2(-a,-b):Math.PI;
        animate(human,t*1.77,0,guest?.group===human ? .23 : 0);
        const wave=human.userData.arms[1];
        if(guest){
          wave.elbow.rotation.x=-1.12+.24*Math.sin(t*4);
          human.userData.head.rotation.x=.055*Math.sin(t*3);
        }else{
          wave.arm.rotation.x=-2.12+.16*Math.sin(t*4);
          wave.arm.rotation.z=.43;wave.elbow.rotation.x=-.64;
        }
      }
      beacon.visible=halo.visible=!run&&!guest;
      beacon.position.y=2.13+.085*Math.sin(t*3);beacon.rotation.y=t;
    }
    if(goodbye){
      const g=goodbye,age=(g.age+=dt);
      if(run||age>7||Math.abs(g.x-x)>50)goodbye=null;
      else{
        const person=clients[g.id],walking=age>2.7;
        const px=g.x-x+Math.max(0,age-2.7)*1.4,pz=13.61-z;
        person.visible=true;person.position.set(px,.035,pz);
        person.rotation.y=walking?Math.PI/2:Math.atan2(-px,-pz);
        animate(person,t*4,walking?1:0,0);
        if(!walking){
          const arm=person.userData.arms[1];
          arm.arm.rotation.x=-2.22;arm.arm.rotation.z=.55+Math.sin(t*9)*.32;
          arm.elbow.rotation.x=-.62;
        }
      }
    }
    if(run){
      fill.visible=true;
      rider.frame(s.rider,t,dt);
      const end=run.target;
      goal.visible=run.stage==='riding';
      goal.position.set(end.x-x,0,end.z-z);
      pole.position.y=3.11+.35*Math.sin(t*2);pole.rotation.y=t;
    }
  }
  hide();
  return {draw,hide,guest:(city,route,id)=>Object.assign(guests[id],city.at(route[0].x,route[0].z-.24)),
    goodbye(id,x){goodbye={id,x,age:0};},
    get farewell(){return goodbye;},
    snap(renderer,s,run){
      const was=goal.visible;goal.visible=false;
      try{return printRide(scene,renderer,s,run);}finally{goal.visible=was;}
    },
    board(id){rider??=pillion(factory,bike);rider.mount(id);},
    leave(){rider?.dismount();goodbye=null;}};
}
