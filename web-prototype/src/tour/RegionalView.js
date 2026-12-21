import * as T from 'three';
import { flattenRigid } from '../models/Flatten.js';
import { paint, part, box } from '../models/StreetArt.js';

const colors=[0xf9b440,0xe75946,0x189991,0xffefc0,0x35add5];
function model(theme){
  const base=new T.Group(),motion=new T.Group();
  const white=paint(0xf8e6ca),red=paint(0xc0402c),dark=paint(0x243e48),blue=paint(0x27647a),gold=paint(0xffb739);
  const cyl=(g,x,y,z,a,b,h,m,n=16)=>part(g,new T.CylinderGeometry(a,b,h,n),m,x,y,z);
  const ball=(g,x,y,z,r,m)=>part(g,new T.SphereGeometry(r,16,12),m,x,y,z);
  const beam=(g,a,b,r,m)=>{
    const v=new T.Vector3(...a),w=new T.Vector3(...b),mid=v.clone().lerp(w,.5);
    const o=cyl(g,mid.x,mid.y,mid.z,r,r,v.distanceTo(w),m,8);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),w.sub(v).normalize());
  };
  const moving=[];
  let animate=()=>{};
  if(theme==='wheel'){
    motion.position.y=38;
    for(const z of [-3,3]){
      for(const side of [-1,1])beam(base,[side*16,0,z],[0,38,z],1.1,white);
      for(const r of [30,32])part(motion,new T.TorusGeometry(r,.32,6,64),r===32?gold:red,0,0,z);
    }
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,x=31*Math.cos(a),y=31*Math.sin(a);
      beam(motion,[0,0,0],[x,y,0],.15,white);
      const cabin=new T.Group();cabin.position.set(x,y,0);motion.add(cabin);moving.push(cabin);
      const m=paint(colors[i%5]);
      box(cabin,3.9,2.9,4,m,0,-1.7,0);box(cabin,4,1.4,4.1,dark,0,-1.35,0);
    }
    ball(base,0,38,0,3,red);
    animate=t=>{motion.rotation.z=t*.058;moving.forEach(g=>g.rotation.z=-motion.rotation.z);};
  } else if(theme==='gate'){
    box(base,42,6,12,paint(0x9a5342),0,3,0);
    box(base,44,.75,14,white,0,6.1,0);
    for(const y of [6.5,12]){
      const width=y===12?10:15;
      box(base,width*2,4.5,8,red,0,y+2.2,0);
      for(let x=-width;x<=width;x+=5){
        box(base,.65,5,11,red,x,y+2.5,0);
        box(base,1.1,1.5,1.1,gold,x,y+3.6,5.9);
        ball(base,x,y+2.5,5.9,.78,red);
      }
      for(const side of [-1,1]){
        box(base,2*width+6,.8,8,blue,0,y+5.6,side*3.4).rotation.x=side*.32;
        for(const x of [-1,1])beam(base,[x*width,y+4.7,side*7],[x*(width+4),y+6.4,side*7],.36,gold);
      }
      box(base,width*2+4,.85,1,red,0,y+7,0);
    }
    for(const x of [-11,0,11]){
      box(base,4.8,3.4,.4,dark,x,1.7,6);
      cyl(base,x,3.4,6,2.4,2.4,.42,dark).rotation.x=Math.PI/2;
    }
  } else if(theme==='wind'){
    for(const [x,z,h] of [[0,0,44],[60,-40,38],[-50,-55,31]]){
      cyl(base,x,h/2,z,1.1,2,h,white);
      const rotor=new T.Group();rotor.position.set(x,h,z+2);motion.add(rotor);moving.push(rotor);
      ball(rotor,0,0,0,2,red);
      for(let i=0;i<3;i++){
        const blade=new T.Group();blade.rotation.z=i*2*Math.PI/3;rotor.add(blade);
        cyl(blade,0,13,0,.28,1.25,25,white,5);
        cyl(blade,0,25,0,.15,.44,3,red,5);
      }
    }
    animate=t=>moving.forEach((o,i)=>o.rotation.z=t*.65+i);
  } else if(theme==='port'){
    for(const n of [0,1]){
      const x=n*86;
      for(const a of [-1,1])for(const b of [-1,1]){
        beam(base,[x+a*9,0,b*8],[x+a*6,29,b*5],1.05,red);
        beam(base,[x+a*6,29,b*5],[x,46,b*5],.7,red);
      }
      box(base,61,2,13,red,x+10,29,0);
      box(base,9,6,12,white,x-13,33,0);
      for(const z of [-5,5])beam(base,[x,46,z],[x+40,30,z],.23,dark);
      for(const dx of [-4,4])beam(base,[x+25+dx,29,0],[x+25+dx,15,0],.12,dark);
      box(base,12,4,5,blue,x+25,13,0);
    }
    box(base,180,2,29,dark,40,0,0);
    for(let i=0;i<8;i++)box(base,11,4,5,paint(colors[i%5]),i*12,3.1,7);
    box(motion,54,5,15,blue,0,2,0);box(motion,15,9,11,white,-13,8,0);
    for(let i=0;i<4;i++)box(motion,5,4,10,paint(colors[i]),i*6,6.5,0);
    animate=t=>motion.position.set(15+Math.sin(t*.095)*45,.35*Math.cos(t*2),-55);
  } else if(theme==='beacon'){
    cyl(base,0,1,0,17,20,3,dark);
    for(let i=0;i<5;i++)cyl(base,0,6+i*7,0,5-i*.55,5.55-i*.55,7,i%2?red:white);
    cyl(base,0,38,0,5,5,1.3,dark);
    const lamp=new T.MeshBasicMaterial({color:0xffe796});
    cyl(base,0,41,0,2.9,2.9,5,lamp);
    cyl(base,0,45,0,.2,4.6,4,red);
    for(let j=0;j<8;j++)cyl(base,Math.sin(j*Math.PI/4)*3,41,Math.cos(j*Math.PI/4)*3,.15,.15,5,dark);
    animate=t=>lamp.color.setHex(Math.sin(t*2)>0.4?0xffffe9:0xffc453);
  } else {
    for(let i=0;i<12;i++){
      const h=82+Math.sin(i*2.4)*33;
      cyl(base,i*70-300,h/2-4,-255-i%3*54,3,95,h,paint([0x316c5b,0x437553,0x326356][i%3]),8);
    }
    for(let i=0;i<3;i++){
      const g=new T.Group();motion.add(g);moving.push(g);
      g.position.set([0,70,-30][i],0,[-3,-40,-70][i]);
      if(theme==='balloon'){
        for(let j=0;j<12;j++)part(g,new T.SphereGeometry(11,4,18,j*Math.PI/6,Math.PI/6),paint(colors[(i+j)%5])).scale.y=1.28;
        cyl(g,0,-11,0,8,2.7,9,red);box(g,3,2,3,dark,0,-18,0);
      } else {
        for(let n=0;n<12;n++)box(base,55,2.4,2.7,paint(n%2?0x387641:0x659147),g.position.x,1+n*.63,g.position.z-n*3);
      }
    }
    animate=t=>moving.forEach((g,i)=>g.position.y=46+i*17+Math.sin(t*.45+i)*4);
  }
  flattenRigid(base,[],{wholeBody:true});
  const group=new T.Group();group.add(base,motion);
  group.rotation.y=theme==='port'?0:-1.15;
  return {group,animate};
}

export function regionalView(scene){
  const cache=new Map();
  let last;
  return (region,p,now)=>{
    if(last)last.visible=false;
    if(!region)return;
    if(!cache.has(region.theme)){
      const item=model(region.theme);cache.set(region.theme,item);scene.add(item.group);
    }
    const {group,animate}=cache.get(region.theme);
    const pos=region.at(115,region.theme==='port'?-34:-43);
    group.position.set((pos.x-p.x)*region.scale,0,(pos.z-p.z)*region.scale);
    last=group;group.visible=group.position.length()<630;
    if(group.visible)animate(now/1000);
  };
}
