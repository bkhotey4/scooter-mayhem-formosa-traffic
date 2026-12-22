import * as T from 'three';
import {box,paint,part} from '../models/StreetArt.js';
import {flattenRigid} from '../models/Flatten.js';
import {marketActor,resident} from './Residents.js';
import {booth,aunt,lift,gap} from './Exposure.js';

function placard(g,text,sub,w,h,x,y,z,color){
  const img=document.createElement('canvas');img.width=768;img.height=192;
  const c=img.getContext('2d');
  c.fillStyle=color;c.fillRect(0,0,768,192);c.fillStyle='#fff4ce';
  c.textAlign='center';c.font='900 94px Microsoft JhengHei, sans-serif';c.fillText(text,384,106,728);
  c.fillStyle='#ffde89';c.font='700 38px system-ui';c.fillText(sub,384,165,730);
  const map=new T.CanvasTexture(img);map.colorSpace=T.SRGBColorSpace;
  part(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
}
const glow=color=>new T.MeshBasicMaterial({color});

export function photoCorner(scene){
  const root=new T.Group(),stands=new T.Group(),signs=new T.Group();
  root.add(stands,signs);scene.add(root);
  const brass=paint(0xd99d52),teal=paint(0x144947),charcoal=paint(0x191c32),cream=paint(0xffe5bd);
  const lamp=glow(0xff9b50),jade=glow(0x75ffe4);
  for(const [x,title,sub,color,awning] of [[booth.x,'日光照相館','SUNLIGHT   /   35 MM','#c33b35',paint(0xb93234)],
    [aunt.x,'春姨豆花','花 生　 •　 粉 圓　 •　 芋 圓','#16645a',teal]]){
    const z=-16.8;
    box(stands,4.32,3,.24,teal,x,1.5,z-.45);
    box(stands,4.58,.86,.31,charcoal,x,2.97,z+.11);
    placard(signs,title,sub,4.44,.77,x,2.98,z+.28,color);
    box(stands,4.32,.93,1.1,awning,x,.48,z+.24);
    box(stands,4.46,.09,1.25,cream,x,.99,z+.24);
    for(let i=-8;i<=8;i++){
      const cloth=i%2?cream:awning;
      box(stands,.263,.075,1.7,cloth,x+i*.261,2.49,z+.45).rotation.x=.14;
      box(stands,.263,.15,.05,cloth,x+i*.261,2.31,z+1.29);
    }
    for(const s of [-1,1]){
      box(stands,.08,2.5,.08,brass,x+s*2.11,1.25,z+.69);
      const light=part(stands,new T.SphereGeometry(.206,12,10),lamp,x+s*1.85,1.94,z+1.09);
      light.scale.y=1.24;
      for(const d of [-1,1])box(stands,.13,.1,.13,brass,x+s*1.85,1.94+.235*d,z+1.09);
    }
    for(let j=0;j<5;j++){
      const u=x-1.3+j*.65;
      if(x===booth.x){
        box(stands,.51,.63,.03,cream,u,1.81,z-.25).rotation.z=.08*Math.sin(j*5);
        box(stands,.42,.41,.03,paint([0x98434a,0x3b6f86,0xff9441,0x738166,0xc79476][j]),u,1.85,z-.22);
        box(stands,.31,.23,.16,charcoal,u,1.14,z+.34);
        part(stands,new T.CylinderGeometry(.084,.09,.15,16),brass,u,1.14,z+.48).rotation.x=Math.PI/2;
      }else{
        part(stands,new T.CylinderGeometry(.264,.19,.31,12),cream,u,1.19,z+.32);
        part(stands,new T.CylinderGeometry(.234,.22,.03,12),j%2?brass:charcoal,u,1.35,z+.32);
      }
    }
  }
  const l=lift.x;
  box(stands,5,4.82,.95,teal,l,2.4,-17.55);
  for(const s of [-1,1]){
    box(stands,1.31,3.21,.29,paint(0x617582),l+s*.678,1.61,-16.94);
    box(stands,.063,3.32,.12,jade,l+s*1.48,1.66,-16.87);
    box(stands,.22,3.76,.5,brass,l+s*2.34,1.87,-16.91);
  }
  box(stands,5.22,.12,2.08,teal,l,3.42,-16.58);
  box(stands,5.22,.044,.08,jade,l,3.43,-15.52);
  placard(signs,'101   ↑   89F','觀 景 台    /    SKY DECK',4.52,1.03,l,4.1,-17.03,'#10494f');
  const panel=new T.Group();panel.position.set(l-5.73,2.03,-16.27);root.add(panel);
  box(panel,5.34,3.69,.2,charcoal,0,0,0);
  const frame=part(panel,new T.PlaneGeometry(5,2.81),glow(0x172338),0,.25,.12);
  const labels=['徵件中　｜　信義煙火展','街坊聯展　｜　攝影・你','城市週刊　｜　獨家封面'].map((t,i)=>{
    const g=new T.Group();panel.add(g);placard(g,t,'XINYI    /    CITY LIGHTS',5,.53,0,-1.47,.12,i===2?'#af3932':'#176461');return g;
  });
  let current;
  function update(album){
    labels.forEach((g,i)=>g.visible=i===album.last);
    if(current===album.image)return;
    current=album.image;
    if(!current)return;
    const src=current,img=new Image();
    img.onload=()=>{
      if(src!==current)return;
      frame.material.map?.dispose();
      const map=new T.Texture(img);map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
      frame.material.map=map;frame.material.color.set(0xffffff);frame.material.needsUpdate=true;
    };img.src=src;
  }
  flattenRigid(stands,[],{wholeBody:true});
  const photographer=marketActor(0x1b917f,0xffbf3d,0),woman=resident(0),runner=marketActor(0xe66324,0xd32423,0,3);
  for(const g of [runner,photographer])for(const a of g.userData.arms)a.mitt.visible=false;
  box(photographer,.285,.196,.105,charcoal,0,1.19,.179,.03);
  part(photographer,new T.CylinderGeometry(.073,.082,.1,16),brass,0,1.19,.261).rotation.x=Math.PI/2;
  box(runner,.31,.38,.15,teal,0,1.25,-.172,.035);
  const mark=new T.Group();root.add(photographer,woman,runner,mark);
  const accent=glow(0xffcb44);
  const ring=part(mark,new T.RingGeometry(1.1,1.18,48),accent,0,.093,0);ring.rotation.x=-Math.PI/2;
  const chevron=part(mark,new T.ConeGeometry(.18,.34,4),accent,0,2.42,0);chevron.rotation.x=Math.PI;
  const spill=new T.PointLight(0xffac67,6,5);root.add(spill);
  function draw(p,m,now,album){
    root.visible=!!p&&Math.abs(p.z)<88&&p.x>954&&p.x<1200;
    if(!root.visible)return;
    root.position.set(-p.x,0,-p.z);update(album);
    const t=now*.001;
    const run=m.stage==='run',moving=run&&m.grace<=0&&(!m.assist||m.runner.x<1097);
    runner.visible=m.stage==='meet'||run;
    const stride=moving?Math.sin(t*13):0;
    for(const [o,pt] of [[photographer,booth],[woman,aunt],[runner,m.runner]]){
      o.position.set(pt.x,.04,pt.z);
      o.rotation.y=o===runner&&moving?Math.PI/2:gap(p,pt)<9?Math.atan2(p.x-pt.x,p.z-pt.z):-.53;
      o.userData.head.rotation.y=.11*Math.sin(t*2);
      for(const {arm,leg,elbow,side} of o.userData.arms||[]){
        leg.rotation.x=side*stride*.62*(o===runner);
        arm.rotation.x=o===runner?-side*stride*.72:-.47;
        elbow.rotation.x=o===runner?-.95:-.81;
      }
    }
    woman.userData.leftArm.rotation.x=run&&m.assist?-2.12:-.1;
    const pt=m.target;mark.position.set(pt.x,0,pt.z);
    mark.visible=m.stage!=='done';
    chevron.position.y=2.36+.12*Math.sin(t*4);chevron.rotation.y=t*2;
    accent.color.setHex(run?0xff673f:0xffcf54);
    spill.position.set(pt.x,2.8,pt.z+1.4);
  }
  return {draw,root,mark};
}
