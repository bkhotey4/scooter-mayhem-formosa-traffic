import * as T from 'three';
import {box,part,paint} from '../models/StreetArt.js';
import {repaintRide} from '../models/RideModels.js';
import {flattenRigid} from '../models/Flatten.js';
import {texture,halo} from './NightCity.js';

export function nightRider(factory,id,accent,number,detail=false){
  const bike=factory.createPlayerScooter({lights:false});
  bike.userData.setVehicle(id);
  bike.setCargoVisual('none',id);repaintRide(bike,accent);
  const head=bike.getObjectByName('riderHead'),back=bike.getObjectByName('riderUpper');
  const black=paint(0x101421,.48),jacket=paint(0x20283c,.7),trim=paint(accent,.23,.27);
  const gold=new T.MeshBasicMaterial({color:accent});
  bike.traverse(o=>{
    const kind=o.userData.partType;
    if(kind==='jacket')o.material=jacket;
    if(kind==='backpack')o.material=black;
    if(kind==='accent')o.material=trim;
  });
  head.children.forEach(o=>o.visible=false);
  const shell=new T.Group();head.add(shell);
  const cap=part(shell,new T.SphereGeometry(.164,32,21),trim,0,.122,.018);
  cap.scale.set(1,1.09,1.12);
  const visor=part(shell,new T.SphereGeometry(.173,32,14,Math.PI*.07,Math.PI*.86,.825,.93),
    paint(0x182439,.13,.55),0,.119,.034);
  visor.scale.set(1,1.14,1.16);
  box(shell,.276,.072,.136,black,0,.028,.126,.032);
  box(shell,.123,.025,.017,trim,0,.029,.197,.009);
  for(const sign of [-1,1]){
    const stripe=part(shell,new T.SphereGeometry(.166,8,21,Math.PI*1.5+.245*sign-.11,.22,.02,2.07),
      black,0,.122,.018);
    stripe.scale.copy(cap.scale);
    part(shell,new T.CylinderGeometry(.033,.033,.023,12),black,sign*.161,.111,.041).rotation.z=Math.PI/2;
    box(back,.082,.055,.115,trim,sign*.157,.395,.01,.017);
  }
  box(shell,.151,.036,.025,black,0,.097,-.152,.012);
  box(shell,.103,.009,.012,gold,0,.097,-.167);
  flattenRigid(shell);
  const badge=texture(256,160,(c,w,h)=>{
    c.fillStyle='#101524';c.fillRect(0,0,w,h);
    c.fillStyle='#'+accent.toString(16).padStart(6,'0');
    c.fillRect(0,0,w,10);c.fillRect(0,123,w,37);
    c.textAlign='center';c.font='italic 900 113px Arial';c.fillText(number,123,108);
    c.font='900 27px Arial';c.fillStyle='#101524';c.fillText('F O R M O S A',128,151);
  });
  part(back,new T.PlaneGeometry(.252,.157),new T.MeshBasicMaterial({map:badge}),0,.255,-.285).rotation.y=Math.PI;
  const flap=bike.getObjectByName('scooterMudguard');flap.visible=false;
  const sport=id==='bike_sport'||id==='bike_naked';
  const [y,z,a]=sport?[.58,-1.02,-.25]:id==='wolf125'?[.5,flap.position.z-.04,-.2]:[.47,flap.position.z-.03,-.2];
  const plate=texture(256,122,c=>{
    c.fillStyle='#f5e9ce';c.fillRect(0,0,256,122);
    c.fillStyle='#23222e';c.font='900 58px monospace';c.textAlign='center';c.fillText('TW-'+number,128,83);
    c.strokeStyle='#3d4344';c.lineWidth=6;c.strokeRect(6,6,244,110);
  });
  part(bike,new T.PlaneGeometry(.232,.111),new T.MeshBasicMaterial({map:plate}),0,y,z-.016).rotation.set(a,Math.PI,0);
  const glowTex=halo(),light=bike.getObjectByName('playerBrakeLamp');
  const tail=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:0xff351b,transparent:true,opacity:.78,
    depthWrite:false,blending:T.AdditiveBlending}));
  tail.position.copy(light.position);tail.position.z-=.081;tail.scale.set(.94,.59,1);bike.add(tail);
  const shade=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#020512f0');g.addColorStop(.62,'#030316ca');g.addColorStop(1,'#00000000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(1.14,2.56),new T.MeshBasicMaterial({
    map:shade,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  const front=bike.getObjectByName('frontWheel'),rear=bike.getObjectByName('rearWheel');
  if(detail){
    const lamp=new T.PointLight(0xff240b,1.6,2);lamp.position.copy(tail.position);lamp.position.y=.37;
    bike.add(lamp);
    const headlamp=new T.PointLight(0x86dfff,3,4);headlamp.position.set(0,.54,1.33);bike.add(headlamp);
  }
  return {bike,shadow,place(x,z,yaw,lean,distance){
    bike.position.set(x,.025,z);bike.rotation.set(0,yaw,lean,'YXZ');
    shadow.position.set(x,.037,z);shadow.rotation.set(-Math.PI/2,0,yaw,'YXZ');
    front.rotation.x=rear.rotation.x=distance/.305;
  }};
}
