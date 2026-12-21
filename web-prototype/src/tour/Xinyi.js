import * as T from 'three';
import { project, metres } from './Geo.js';
import { box, part, paint } from '../models/StreetArt.js';
import { flattenRigid } from '../models/Flatten.js';

export const avenueStart=project(25.03308,121.55355);
export const landmark=project(25.033976,121.56453);

// A hand-authored riding course. Only the reference positions are geographic.
// All roads share their junctions so errands can turn and loop through side streets.
export function avenue() {
  const scale=metres(avenueStart);
  const at=(x,z)=>({x:avenueStart.x+x/scale,z:avenueStart.z+z/scale});
  const xs=[-306,-169,-71,73,191,316,472,637,775,942,1040,1172,1302,1480];
  const zs=[-320,-182,-79,0,96,210,327];
  const roads=[],blocks=[],signals=[],trees=[];
  const cross=['安和路','通化街','信義支路','文昌街','光復南路','巷弄','基隆路','信義巷','莊敬路','世貿廣場','市府路','松智路','松仁路','象山路'];
  let seed=101;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  function building(l,t,r,b,height) {
    blocks.push({height,points:[at(l,t),at(r,t),at(r,b),at(l,b)]});
  }
  for(const [i,x] of xs.entries())for(const [j,z] of zs.entries()) {
    const right=xs[i+1],back=zs[j+1];
    const a=at(x,z);
    if(right&&!(x===1040&&z===-79)) {
      roads.push({a,b:at(right,z),width:z===0?24:12,name:z===0?(x<472?'信義路四段':'信義路五段'):'信義街區'});
      if(!z) {
        // Signalised street crossings set back from the junction. The four
        // stations get a crossing near their entrances and separate timings.
        const offset=new Map([[-71,17],[73,174],[775,914],[1040,1129]]).get(x);
        roads.at(-1).crossing=offset===undefined?31:offset-x;
        roads.at(-1).wave=offset===undefined?i*5%36:8;
        signals.push(a);
        for(const d of [-1,1])for(let u=x+21;u<right-14;u+=16+rand()*8)
          trees.push(at(u,d*14.85));
      }
    }
    if(back!==undefined && !(x===1172&&z===-182))roads.push({a,b:at(x,back),width:i%3===1?17:10,name:cross[i]});
    if(!right||back===undefined)continue;
    if((x===1040||x===1172)&&z===-182)continue;
    const front=z===0?19:z+10, rear=back===0?-19:back-10;
    const height=10+rand()*17;
    let l=x+12;
    while(l<right-24) {
      const r=Math.min(l+10+rand()*19,right-12);
      const h=height+rand()*10;
      const inset=rand()*3;
      building(l,front+inset,r,rear-inset,h);
      l=r+0.4+rand()*2;
    }
  }
  // The block just north of Xinyi Road wraps around the tower plaza.
  building(1053,-151,1160,-49,12);
  return {roads,blocks,signals,trees};
}

function curtainWall() {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const c=canvas.getContext('2d');
  const gradient=c.createLinearGradient(0,0,512,0);
  for(const [at,color] of [[0,'#285263'],[0.4,'#67a4a4'],[0.64,'#335863'],[1,'#88b5b1']])
    gradient.addColorStop(at,color);
  c.fillStyle=gradient;c.fillRect(0,0,512,512);
  for(let i=0;i<24;i++)for(let j=0;j<8;j++) {
    const x=i*512/24,y=j*64;
    c.fillStyle=(i*11+j*17)%23<3?'#ffe2a77d':'#154c5740';
    c.fillRect(x,y,20,52);
    c.fillStyle='#183943';c.fillRect(x,y+52,22,9);
    c.fillStyle='#afd1cf';c.fillRect(x,y,1.6,64);
    if(i%6===0)c.fillRect(x,y,5,64);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

// Eight flared glass sections, projecting ledges, round ornaments and a stepped crown.
export function skyline(scene) {
  const group=new T.Group(), ribs=new T.Group();
  const glass=new T.MeshStandardMaterial({map:curtainWall(),roughness:0.3,metalness:0.18,fog:false});
  const silver=paint(0xa9ccc7),dark=paint(0x284852),brass=paint(0xcf9a57);
  function tier(base,h,bottom,top) {
    const geo=new T.CylinderGeometry(top/Math.SQRT2,bottom/Math.SQRT2,h,4,1,true,Math.PI/4);
    // One full curtain texture on each face.
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,4*uv.getX(i));
    glass.map.wrapS=T.RepeatWrapping;
    part(group,geo,glass,0,base+h/2,0);
    box(ribs,top+2,2,top+2,silver,0,base+h,0);
    box(ribs,top+1,1,top+1,dark,0,base+h-2,0);
  }
  tier(0,106,84,55);
  for(let i=0;i<8;i++) {
    const y=106+37*i;
    tier(y,37,54,68);
    box(ribs,70,1.1,70,silver,0,y+33,0);
    for(const s of [-1,1])for(const d of [-1,1]) {
      box(ribs,2,8,2,brass,33*s,y+38,33*d);
    }
  }
  for(const s of [-1,1]) {
    const disc=new T.TorusGeometry(8,2.3,8,32);
    part(ribs,disc,brass,31*s,110,0).rotation.y=Math.PI/2;
    part(ribs,disc,brass,0,110,31*s);
  }
  tier(402,24,35,39);tier(426,18,22,25);
  // Lower blocks anchor the silhouette when the local street mesh is out of range.
  const distant=new T.Group();
  const offices=new T.MeshLambertMaterial({map:glass.map,fog:false,color:0xb9b8c1});
  for(const [x,z,h,w] of [[-90,-56,88,58],[95,-76,132,54],[164,-107,165,60],
    [242,-139,106,70],[345,-55,118,50],[390,-176,207,76],[-176,-122,115,49]]) {
    box(distant,w,h,w,offices,x,h/2,z);
    box(distant,w*0.7,6,w*0.7,offices,x,h+3,z);
  }
  group.add(distant);
  part(ribs,new T.CylinderGeometry(1,6,64,10),silver,0,476,0);
  flattenRigid(ribs,[],{wholeBody:true});
  ribs.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.fog=false;}});
  group.add(ribs);
  const trim=new T.Group();
  const jade=new T.MeshBasicMaterial({color:0x75ffe8,fog:false});
  const warm=new T.MeshBasicMaterial({color:0xffd599,fog:false});
  for(let i=0;i<8;i++){
    const h=106+37*i;
    box(trim,69.6,.95,69.6,i===7?warm:jade,0,h+35.7,0);
    for(const s of [-1,1])for(const d of [-1,1]){
      const bar=box(trim,.8,37.6,.8,jade,30.6*s,h+18.3,30.6*d);
      bar.rotation.z=-.18*s;bar.rotation.x=.18*d;
    }
  }
  for(const [h,w] of [[426,42],[444,28],[451,11],[480,7]])box(trim,w,1.6,w,warm,0,h,0);
  flattenRigid(trim);group.add(trim);
  const beacon=part(group,new T.SphereGeometry(2.2,8,6),new T.MeshBasicMaterial({color:0xff4335,fog:false}),0,508,0);
  group.rotation.y=0.25;
  scene.add(group);
  return (point,now,time,placement=null)=>{
    const scale=placement?1:metres(point);
    const x=placement?placement.x:(landmark.x-point.x)*scale,z=placement?placement.z:(landmark.z-point.z)*scale;
    trim.visible=time!=='day';
    group.visible=!!placement||x*x+z*z<1900*1900;
    if(!group.visible)return;
    group.position.set(x,placement?.y??0,z);
    distant.visible=!placement&&x*x+z*z>500*500;
    beacon.visible=now%1600<850;
    glass.emissive.setHex(0xffffff);
    glass.emissiveMap=glass.map;
    glass.emissiveIntensity=time==='night'?0.52:0.16;
  };
}
