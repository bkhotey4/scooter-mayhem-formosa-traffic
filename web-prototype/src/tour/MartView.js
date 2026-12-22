import * as T from 'three';
import {paint,box,part,rod} from '../models/StreetArt.js';
import {bakePlain} from '../models/SidewalkModels.js';
import {flattenRigid} from '../models/Flatten.js';
import {marketActor} from './Residents.js';
import {points,fixtures} from './Mart.js';

const neon=color=>new T.MeshBasicMaterial({color});
const gold=neon(0xffc048),white=neon(0xfff4d9),aqua=neon(0x7bffef);
const ink=paint(0x16213b),teal=paint(0x086963),orange=paint(0xd64e23),timber=paint(0xeeac60);
const cream=paint(0xffefc8),grey=paint(0x52667b,.25,.35);
const flavours=[0xe95e44,0xffbc33,0x45ca9b,0x3978be,0xf4edbb,0xda6372,0x482838].map(n=>paint(n));
function texture(w,h,draw){
  const img=document.createElement('canvas');img.width=w;img.height=h;
  draw(img.getContext('2d'),w,h);
  const map=new T.CanvasTexture(img);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
function plaque(g,str,x,y,z,w,h,bg='#114b51',fg='#fff5d7',brand=false){
  const map=texture(768,160,(c,W,H)=>{
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    if(brand){
      c.fillStyle='#ffb345';c.beginPath();c.moveTo(32,36);c.lineTo(75,64);c.lineTo(110,64);c.lineTo(156,36);
      c.lineTo(156,93);c.bezierCurveTo(154,159,30,159,32,93);c.fill();
      c.fillStyle='#152137';for(const u of [63,117]){c.beginPath();c.arc(u,93,8,0,7);c.fill();}
    }
    c.textAlign='center';c.textBaseline='middle';c.font='900 111px "Microsoft JhengHei",sans-serif';
    c.fillStyle=fg;c.fillText(str,brand?456:384,85,brand?536:690);
  });
  return part(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
}
function batch(g){
  bakePlain(g);flattenRigid(g,[],{wholeBody:true});
}
function roll(g,x,y,z,r,h,mat){
  return part(g,new T.CylinderGeometry(r,r,h,10),mat,x,y,z);
}
function floor(g){
  const map=texture(1408,1024,(c,w,h)=>{
    for(let r=0;r<16;r++)for(let i=0;i<22;i++){
      c.fillStyle=['#d8d6bf','#dddcc8','#e4dec9','#cfcfbe'][(i*13+r*37+r*i)%4];
      c.fillRect(i*64,r*64,64,64);
      c.strokeStyle='#94958577';c.lineWidth=1.4;c.strokeRect(i*64,r*64,64,64);
    }
    for(const [l,r,t,b] of fixtures){
      c.shadowBlur=48;c.shadowColor='#2a1320';c.shadowOffsetY=12;c.fillStyle='#5e5347';
      c.fillRect((l+5.5)*128,(t+4)*128,(r-l)*128,(b-t)*128);
    }
    c.shadowBlur=c.shadowOffsetY=0;
    for(const [x,y,color] of [[280,30,'#ffc977a0'],[1150,0,'#91fff7cf'],[695,h,'#28609189']]){
      const glow=c.createRadialGradient(x,y,0,x,y,420);glow.addColorStop(0,color);glow.addColorStop(1,'#ffffff00');
      c.fillStyle=glow;c.fillRect(0,0,w,h);
    }
  });
  part(g,new T.PlaneGeometry(11,8),new T.MeshStandardMaterial({map}),0,.004,0).rotation.x=-Math.PI/2;
  box(g,11.28,.42,8.28,ink,0,-.22,0);
  box(g,11.27,.061,8.31,teal,0,-.19,0);
  box(g,2.1,.02,.87,teal,0,.02,3.55);
  plaque(g,'謝 謝 光 臨',0,.034,3.55,1.55,.4).rotation.x=-Math.PI/2;
}
function snackAisle(g,x,right){
  box(g,3.52,.99,1.02,timber,x,.52,.55);
  box(g,3.45,.9,1.05,ink,x,.56,.55);
  for(let j=0;j<3;j++){
    const y=.19+j*.333;
    box(g,3.56,.063,1.18,cream,x,y,.55);
    box(g,3.56,.033,.03,j===2?gold:teal,x,y,1.146);
    for(let i=0;i<13;i++){
      const u=x+(i-6)*.258,mat=flavours[(Math.floor(i/3)+j*2)%7];
      const rice=!right&&j>0;
      if(rice){
        const o=part(g,new T.CylinderGeometry(.137,.137,.14,3),cream,u,y+.134,1);o.rotation.x=Math.PI/2;
        box(g,.11,.122,.154,ink,u,y+.092,1);
        box(g,.055,.074,.01,mat,u,y+.145,1.08);
      }else{
        box(g,.215,.253,.27,mat,u,y+.16,.945);
        box(g,.166,.071,.014,cream,u,y+.181,1.09);
        box(g,.072,.021,.014,orange,u,y+.182,1.098);
      }
      if(i%3===0)box(g,.2,.06,.012,white,u,y,1.17);
      if(j===2)for(const z of [.2,.48])box(g,.2,.245,.22,mat,u,y+.16,z);
    }
  }
  box(g,3.48,.41,.064,teal,x,1.17,.009);
  for(const s of [-1,1])box(g,.077,1.23,1.15,teal,x+1.74*s,.62,.55);
  plaque(g,right?'島 嶼 伴 手 禮':'三 角 飯 糰',x,1.25,.07,2.1,.32,right?'#b53525':'#104744');
}
function backWall(g){
  box(g,11.1,3.52,.12,cream,0,1.74,-4);
  box(g,11.1,.92,.21,teal,0,3.04,-3.92);
  box(g,11.1,.09,.24,gold,0,2.62,-3.88);
  box(g,11.1,.04,.27,white,0,3.43,-3.86);
  plaque(g,'夜貓商店',-3.2,3.03,-3.798,3.55,.67,'#102436','#fff3d2',true);
  plaque(g,'熱 食 區',-.13,3.03,-3.79,2.13,.56,'#be4425');
  plaque(g,'冰 涼 飲 品',3.24,3.03,-3.79,3.41,.58);
  for(const s of [-1,1]){
    box(g,.14,2.96,8.1,teal,s*5.5,1.48,0);
    box(g,.1,.086,8,white,s*5.41,2.76,0);
    for(let i=0;i<7;i++){
      box(g,.17,2.66,1.02,ink,s*5.4,1.34,i-3);
      box(g,.16,2.32,.94,paint(i%2?0x263851:0x274761),s*5.36,1.38,i-3);
      box(g,.08,.07,.91,orange,s*5.25,1.39,i-3);
      box(g,.08,.049,.91,timber,s*5.25,1.31,i-3);
      if(i%3===0)box(g,.12,1.62,.24,gold,s*5.23,1.58,i-3);
    }
    box(g,4.26,.23,.15,teal,s*3.4,.12,4);
    box(g,4.26,.04,.18,aqua,s*3.4,.236,4);
  }
  // Drink coolers with gasket rails, illuminated price strips and cans.
  box(g,4.24,2.53,.62,ink,3.12,1.265,-3.63);
  for(let j=0;j<6;j++){
    const y=.17+.383*j;
    box(g,4.05,.036,.59,grey,3.11,y,-3.41);
    box(g,4.05,.021,.05,aqua,3.11,y,-3.11);
    for(let i=0;i<21;i++){
      const x=1.25+i*.186,mat=flavours[(j*2+Math.floor(i/4))%7];
      roll(g,x,y+.151,-3.235,.08,.251,mat);
      roll(g,x,y+.17,-3.235,.082,.078,cream);
      roll(g,x,y+.284,-3.235,.069,.024,grey);
    }
  }
  for(let i=0;i<=4;i++){
    const x=1.13+i*.99;
    box(g,.052,2.48,.093,ink,x,1.24,-3.06);
    box(g,.023,2.36,.03,aqua,x-.033,1.25,-3.03);
    if(i)box(g,.049,.59,.076,grey,x-.115,1.26,-2.98);
  }
  // Tea eggs, oden pot and bamboo skewers.
  box(g,2.32,.96,.72,timber,-.38,.48,-3.51);
  box(g,2.4,.08,.84,ink,-.38,1,-3.51);
  roll(g,-.9,1.23,-3.48,.364,.4,grey);roll(g,-.9,1.432,-3.48,.34,.015,paint(0x472518));
  for(let i=0;i<8;i++)part(g,new T.SphereGeometry(.086,9,6),paint(0xc57940),-.9+.227*Math.cos(i*.88),1.45,-3.48+.22*Math.sin(i*.88));
  box(g,.97,.31,.61,grey,.17,1.19,-3.49);
  box(g,.91,.02,.56,paint(0x64371d),.17,1.35,-3.49);
  for(let i=0;i<6;i++){
    rod(g,[-.17+i*.14,1.31,-3.4],[-.19+i*.157,1.83,-3.52],.017,timber);
    box(g,.116,.172,.13,i%2?cream:orange,-.17+i*.14,1.45,-3.43);
  }
  plaque(g,'茶葉蛋  $12',-.46,.71,-3.129,1.44,.39,'#aa351e');
  for(let i=0;i<14;i++)for(let j=0;j<5;j++){
    const x=-4.98+.22*i,y=1.35+.242*j;
    box(g,.207,.211,.22,flavours[(Math.floor(i/3)+j)%7],x,y,-3.73);
    box(g,.193,.061,.01,cream,x,y,-3.614);
  }
  box(g,3.29,1,.65,teal,-3.39,.51,-1.9);
  for(let i=0;i<16;i++)box(g,.11,.9,.043,timber,-4.92+i*.2,.5,-1.55);
  box(g,3.44,.097,.78,ink,-3.4,1.04,-1.9);
  plaque(g,'結 帳  處',-3.31,.685,-1.5,1.57,.358);
  box(g,.11,.33,.124,ink,-4.27,1.24,-1.88);
  box(g,.73,.51,.1,ink,-4.27,1.514,-1.855);
  plaque(g,'歡迎光臨',-4.27,1.53,-1.798,.68,.28,'#112436','#74ffcf');
  for(let i=0;i<4;i++)box(g,.145,.061,.21,flavours[i],-2.59+i*.161,1.125,-1.92);
}

function character(shirt,cap,id){
  const avatar=marketActor(shirt,cap,0,id);
  for(const {mitt} of avatar.userData.arms)mitt.visible=false;
  return avatar;
}
export function clerk(shirt=0x038278,cap=0xffac3e){
  const avatar=character(shirt,cap,3);
  box(avatar,.104,.062,.012,cream,-.087,1.324,.13);
  box(avatar,.066,.012,.014,teal,-.087,1.325,.136);
  return avatar;
}
export function animate(g,phase,walk=0,reach=0){
  const {arms,head,eyes}=g.userData;
  eyes.scale.y=phase%4.8>4.54?.09:1;
  head.rotation.y=.11*Math.sin(phase);
  const stride=walk*Math.sin(phase*2.9);
  for(const {leg,arm,elbow,side} of arms){
    leg.rotation.x=side*stride*.51;
    arm.rotation.x=-side*stride*.47-.83*reach;
    arm.rotation.z=side*.085;
    elbow.rotation.x=-.22-.55*walk-.55*reach;
  }
}
function shade(parent,r){
  const o=part(parent,new T.CircleGeometry(r,24),new T.MeshBasicMaterial({color:0x201537,transparent:true,opacity:.32,depthWrite:false}),0,.045,0);
  o.rotation.x=-Math.PI/2;o.castShadow=false;
}
export function customerModels(){
  const aunt=character(0xc45572,0,0),nurse=character(0x32a59e,0,3),driver=character(0x305079,0x22344a,1);
  aunt.scale.y=.97;
  // A shoulder bag, hospital ID and a cab company patch carry into the street.
  rod(aunt,[-.13,1.378,.063],[-.046,1.275,.158],.014,cream);
  rod(aunt,[-.046,1.275,.158],[.154,.95,.173],.014,cream);
  box(aunt,.212,.167,.094,paint(0xa1512e),.123,.916,.145,.027);
  box(aunt,.123,.025,.012,gold,.122,.953,.196);
  for(const side of [-1,1])rod(nurse,[side*.081,1.396,.071],[0,1.172,.165],.01,ink);
  box(nurse,.091,.132,.014,cream,0,1.119,.165,.006);
  box(nurse,.062,.018,.016,teal,0,1.145,.171);
  box(nurse,.018,.062,.016,teal,0,1.145,.171);
  box(nurse,.067,.014,.016,ink,0,1.087,.171);
  for(let i=0;i<5;i++)for(let j=0;j<2;j++)
    box(driver,.021,.021,.008,(i+j)%2?gold:ink,-.137+i*.021,1.32+j*.021,.16);
  return [aunt,nurse,driver];
}
export function witnesses(scene){
  const portraitLight=new T.PointLight(0xffe6c9,13,4.8);
  portraitLight.visible=false;scene.add(portraitLight);
  return customerModels().map((group,id)=>{
    const ring=part(scene,new T.RingGeometry(.68,.75,40),aqua,0,.1,0);
    ring.rotation.x=-Math.PI/2;
    const sign=part(scene,new T.OctahedronGeometry(.23),gold);
    scene.add(group);
    group.visible=sign.visible=ring.visible=false;
    return {group,ring,sign,id,portraitLight};
  });
}
export function martView(renderer){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.12,90);
  const shell=new T.Group();scene.background=new T.Color(0x0a1524);
  scene.add(shell,new T.HemisphereLight(0xfff3e2,0xabb1d9,1.62));
  const key=new T.DirectionalLight(0xffefd2,1.88);
  key.position.set(2,8,3);scene.add(key);
  const counterLight=new T.PointLight(0xff9b3c,8,4.9);
  counterLight.position.set(-2.2,2.7,-1.8);scene.add(counterLight);
  const cool=new T.PointLight(0x5effee,10,4.9);cool.position.set(3.4,2.42,-2.86);scene.add(cool);
  floor(shell);backWall(shell);snackAisle(shell,-2.66,false);snackAisle(shell,2.66,true);
  batch(shell);
  const player=character(0x147fad,0x113653,3),owner=clerk();
  const guests=customerModels();
  owner.position.set(-3.29,.01,-2.49);
  scene.add(player,owner,...guests);
  for(const g of [player,...guests])shade(g,.428);
  box(player,.37,.44,.18,ink,0,1.2,-.17,.05);
  box(player,.285,.052,.025,gold,0,1.23,-.26);
  const basket=new T.Group();player.add(basket);basket.position.set(.32,.78,.19);
  box(basket,.36,.201,.32,orange,0,0,0);
  for(const s of [-1,1])box(basket,.023,.235,.023,ink,s*.153,.15,0);
  box(basket,.33,.024,.024,ink,0,.255,0);
  const steam=Array.from({length:7},()=>part(scene,new T.SphereGeometry(.1,8,5),
    new T.MeshBasicMaterial({transparent:true,color:0xfff5da,depthWrite:false})));
  const compass=new T.Mesh(new T.RingGeometry(.43,.49,36),gold);
  compass.rotation.x=-Math.PI/2;scene.add(compass);
  const v=new T.Vector3(),aim=new T.Vector3();
  return (m,t,walk,reach,dt,selected)=>{
    player.position.set(m.p.x,.02,m.p.z);
    player.rotation.y+=Math.atan2(Math.sin(m.yaw-player.rotation.y),Math.cos(m.yaw-player.rotation.y))*Math.min(1,dt*17);
    basket.visible=m.bag.length>0;
    animate(player,t*4,walk,reach);
    animate(owner,t*2,0,.34+.24*Math.sin(t*2.35));
    owner.rotation.y=Math.atan2(m.p.x+3.29,Math.max(1,m.p.z+2.49))*.72;
    for(const [i,g] of guests.entries()){
      g.visible=i===(m.shift?.n??0);
      g.position.set(-4.46,.013,-.69);g.rotation.y=2.37+.08*Math.sin(t);
      if(g.visible)animate(g,t*1.67+i,0,.09+.08*Math.sin(t*2));
    }
    steam.forEach((o,i)=>{
      const f=(t*.54+i/7)%1;
      o.position.set(-.92+.14*Math.sin(i+t*2),1.52+f*.81,-3.41+.09*Math.cos(i*3));
      o.material.opacity=.24*(1-f);o.scale.setScalar(.38+f*.94);
    });
    const pt=points[m.goal||selected];
    compass.visible=!!pt;
    if(pt)compass.position.set(pt.x,.055,pt.z);
    const a=innerWidth/innerHeight;
    const zoom=Math.max(1,Math.min(1.52,1.16/a));
    const lean=Math.min(1,Math.max(0,1.2-a));
    aim.set(m.p.x*lean*.78,.85,m.p.z*.08-.1);
    camera.aspect=a;camera.updateProjectionMatrix();
    camera.position.set(aim.x+.17,aim.y+7.15*zoom,aim.z+8.84*zoom);
    camera.lookAt(aim);camera.updateMatrixWorld();
    renderer.render(scene,camera);
    return (x,z,y=.1)=>{
      v.set(x,y,z).project(camera);
      return {x:(1+v.x)/2,y:(1-v.y)/2};
    };
  };
}

// One shared storefront. Shift it with the same floating origin as the roads.
export function facade(scene){
  const root=new T.Group();scene.add(root);
  box(root,9.91,3.52,.42,ink,0,1.76,-.24);
  for(const side of [-1,1]){
    box(root,3.48,2.21,.12,paint(0x256166),3.02*side,1.41,0);
    for(let j=0;j<4;j++){
      box(root,3.34,.044,.22,white,side*3.02,.38+j*.49,.16);
      for(let i=0;i<12;i++)box(root,.194,.29,.13,flavours[(i+j)%7],side*(1.52+i*.27),.56+j*.49,.164);
    }
    box(root,3.52,.21,.08,teal,3.02*side,1.45,.34);
    box(root,3.53,.043,.089,gold,3.02*side,1.56,.34);
    for(const x of [1.22,3.03,4.83])box(root,.075,2.7,.126,ink,x*side,1.35,.36);
    box(root,1.16,2.61,.085,paint(0x314358),.592*side,1.31,.08);
    box(root,1.16,.16,.053,aqua,.591*side,1.19,.14);
    box(root,.085,2.64,.125,white,1.118*side,1.32,.18);
  }
  box(root,10.1,.97,.86,teal,0,3.04,.196);
  box(root,10.1,.107,.9,gold,0,2.61,.236);
  box(root,10.12,.053,.96,aqua,0,3.5,.244);
  plaque(root,'夜貓商店',0,3.065,.646,3.81,.75,'#142640','#fff6d7',true);
  plaque(root,'24 H',3.29,3.06,.65,1.18,.56);
  box(root,2.29,.043,1.2,teal,0,.054,1);
  const ring=part(root,new T.RingGeometry(1.22,1.32,48),gold,0,.132,2.73);
  ring.rotation.x=-Math.PI/2;
  root.rotation.y=Math.PI;
  batch(root);root.visible=false;
  return root;
}
