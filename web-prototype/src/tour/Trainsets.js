import * as T from 'three';
import { paint, part, box, rod } from '../models/StreetArt.js';
import { bakePlain } from '../models/SidewalkModels.js';

const shell=paint(0xe2e6e6,.37,.18),steel=paint(0x89939c,.36,.3);
const rubber=paint(0x202832),glass=paint(0x183547,.21,.29),sky=paint(0x547182,.26,.29);
const lamp=new T.MeshBasicMaterial({color:0xfff6cb});

// Each row defines the height, forward reach and half-width of the cab.
// Circular arcs wrap the tinted glass around both front corners.
function cab(parent,at,dir,accent,express,fast) {
  const g=new T.Group();parent.add(g);g.position.x=at;g.rotation.y=dir>0?0:Math.PI;
  const tip=express?1.48:1.09;
  const profile=[
    [.29,tip-.34,1.02,rubber],[.46,tip-.15,1.16,rubber],[.67,tip-.04,1.2,shell],
    [.82,tip,1.22,accent],[1.1,tip,1.22,accent],[1.22,tip-.015,1.22,shell],
    [1.44,tip-.06,1.22,glass],[2.24,tip-.27,1.19,glass],[2.46,tip-.38,1.17,rubber],
    [2.62,tip-.51,1.12,shell],[2.73,tip-.68,.94,shell],[2.77,.02,.81,steel]
  ];
  if(fast){
    const reach=[4.45,5.18,5.42,5.5,5.32,5.05,4.48,2.94,2.06,1.59,.93,.02];
    profile.forEach((row,i)=>{
      row[1]=reach[i];
      if(i===6)row[3]=shell;
    });
  }
  const point=([y,l,w],i)=>{
    const a=i*Math.PI/28;
    return [l*Math.sin(a),y,w*Math.cos(a)];
  };
  for(let j=1;j<profile.length;j++){
    const v=[],indices=[];
    for(let i=0;i<=28;i++){
      v.push(...point(profile[j-1],i),...point(profile[j],i));
      const k=i*2;
      if(i)indices.push(k-2,k,k+1,k-2,k+1,k-1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(indices);geo.computeVertexNormals();
    part(g,geo,profile[j][3]);
  }
  if(fast){
    for(const side of [-1,1]){
      const led=box(g,.2,.13,.51,dir===1?lamp:paint(0xb8202a),4.72,1.27,side*.6,.06);
      led.rotation.y=-side*.5;
    }
    return;
  }
  for(const s of [-1,1]) {
    const light=new T.Group();g.add(light);
    light.position.set(tip*.82,1.007,s*.716);light.rotation.y=-s*.69;
    box(light,.104,.191,.49,rubber,0,0,0,.05);
    box(light,.046,.061,.38,dir>0?lamp:paint(0xa42e22),.054,.012,0,.022);
    rod(g,[tip-.054,1.25,s*.09],[tip-.233,1.91,s*.28],.018,rubber);
    rod(g,[tip-.168,1.3,s*.57],[tip-.083,1.3,s*.07],.014,rubber);
  }
  rod(g,[tip-.018,1.222,0],[tip-.325,2.352,0],.019,rubber);
  box(g,.25,.145,.36,rubber,tip-.079,.426,0,.04);
  if(dir===1){
    const display=new T.MeshBasicMaterial({color:0xffac4a});
    for(let i=-4;i<=4;i++)box(g,.028,.043,.052,display,tip-.287,2.29,i*.078);
  }
}

export function trainset(express,fast=false) {
  const g=new T.Group(),n=fast?3:express?2:4,len=express?12.6:6.28,gap=.31;
  g.name=express?'islandExpress':'cityMetro';
  const accent=paint(express?0xe55f22:0x0873b2,.32,.17);
  const trim=paint(express?0xf4ac39:0x4ed0df);
  for(let i=0;i<n;i++) {
    const x=(i-(n-1)/2)*(len+gap);
    box(g,len,2.34,2.44,shell,x,1.6,0,.24);
    box(g,len-.19,.27,2.21,rubber,x,.39,0,.08);
    box(g,len-.48,.107,1.97,steel,x,2.765,0,.047);
    for(const s of [-1,1]){
      const z=1.225*s;
      box(g,len-.22,.28,.023,accent,x,.96,z);
      box(g,len-.25,.041,.022,trim,x,.763,z);
      box(g,len-.32,1.09,.03,rubber,x,1.804,z);
      const count=express?8:5,space=(len-.56)/count;
      for(let j=0;j<count;j++){
        const center=x+(j-(count-1)*.5)*space;
        const door=express?j===0||j===count-1:j===1||j===3;
        if(door){
          box(g,space*.95,1.91,.04,steel,center,1.454,z+s*.029);
          box(g,.034,1.875,.03,rubber,center,1.454,z+s*.057);
          for(const a of [-1,1]){
            box(g,space*.337,.841,.038,glass,center+a*space*.232,1.838,z+s*.061,.018);
            box(g,space*.337,.21,.023,accent,center+a*space*.232,.972,z+s*.06);
          }
        }else{
          box(g,space-.139,.874,.035,glass,center,1.815,z+s*.032,.017);
          box(g,space-.146,.293,.02,sky,center,2.089,z+s*.052);
          box(g,space-.176,.023,.016,steel,center,1.535,z+s*.054);
          box(g,.033,.843,.021,rubber,center+.18,1.813,z+s*.065);
        }
      }
      const bx=x+s*(len/2-1.32);
      box(g,1.62,.31,2.04,rubber,bx,.31,0);
      for(const d of [-.49,.49])for(const side of [-1,1]) {
        part(g,new T.CylinderGeometry(.254,.254,.136,16),steel,bx+d,.255,side*.81).rotation.x=Math.PI/2;
      }
    }
    box(g,2.54,.211,1.463,shell,x,2.884,0,.088);
    for(let k=-6;k<=6;k++)box(g,.058,.01,1.14,steel,x+k*.169,2.995,0);
    if(i+1<n)for(let j=0;j<5;j++)box(g,.108,2.06,2.154,j%2?steel:rubber,x+len/2-.051+j*.104,1.561,0);
    if(express&&i===0) {
      for(const s of [-1,1]){
        rod(g,[x+3,2.825,s*.31],[x+3.83,3.46,s*.31],.035,rubber);
        rod(g,[x+3.83,3.46,s*.31],[x+2.84,4.082,s*.31],.034,rubber);
      }
      box(g,.16,.057,1.87,rubber,x+2.84,4.082,0);
    }
  }
  const end=(n*len+(n-1)*gap)/2-.19;
  for(const s of [-1,1])cab(g,s*end,s,accent,express,fast);
  return bakePlain(g);
}
