import * as T from 'three';
import { box, part, paint, rod } from '../models/StreetArt.js';
import { flattenRigid } from '../models/Flatten.js';
import { walker } from './OnFoot.js';

const dark=paint(0x242438), brass=paint(0xefaa57,0.32,0.45);
function cameraProp() {
  const prop=new T.Group();
  box(prop,0.25,0.145,0.09,dark,0,0,0,0.012);
  box(prop,0.252,0.038,0.095,paint(0xcad2d8),0,0.061,0,0.006);
  box(prop,0.046,0.024,0.02,dark,0.076,0.061,0.05);
  for(const [z,r,m] of [[0.06,0.061,brass],[0.085,0.052,dark],[0.11,0.033,paint(0x2c8995)]])
    part(prop,new T.CylinderGeometry(r,r,0.029,22),m,0,-0.012,z).rotation.x=Math.PI/2;
  for(const s of [-1,1])rod(prop,[s*0.087,0.32,-0.166],[s*0.11,0,0],0.007,dark);
  return prop;
}
export function localPerson(factory,id) {
  const ped=factory.createPedestrian(id);
  if(id===0) {
    const head=ped.children.find(o=>o.isGroup&&Math.abs(o.position.y-1.57)<0.001);
    for(const o of head?.children??[]) {
      const r=o.geometry?.parameters?.radius;
      if(r===0.128||r===0.05){o.position.y+=0.079;o.position.z-=0.023;}
    }
  }
  if(id===3) {
    const hair=paint(0x40282b);
    part(ped,new T.SphereGeometry(0.128,18,12,0,Math.PI*2,0,1.48),hair,0,1.582,-0.012);
    part(ped,new T.CapsuleGeometry(0.104,0.16,6,16),hair,0,1.49,-0.056).scale.x=1.21;
    for(const s of [-1,1]){
      part(ped,new T.CapsuleGeometry(0.032,0.23,5,10),hair,0.11*s,1.492,0.041);
      part(ped,new T.SphereGeometry(0.016,8,6),brass,s*0.115,1.533,0.067);
    }
    box(ped,0.345,0.048,0.24,paint(0xf3855b),0,1.348,0,0.02);
    const cam=cameraProp();cam.position.set(0,1.12,0.19);ped.add(cam);
  }
  return ped;
}

function dessert() {
  const tray=new T.Group();
  const wood=paint(0x9a5035);
  box(tray,1.18,0.11,0.73,wood,0,0.7,0,0.035);
  for(const s of [-1,1])box(tray,0.068,0.7,0.52,wood,s*0.45,0.35,0);
  part(tray,new T.CylinderGeometry(0.285,0.14,0.19,32),paint(0xeef4d8),0,0.85,0);
  part(tray,new T.TorusGeometry(0.277,0.016,8,32),paint(0x169594),0,0.947,0).rotation.x=Math.PI/2;
  part(tray,new T.SphereGeometry(0.262,20,16),paint(0xe0fbff),0,0.94,0).scale.y=0.63;
  const toppings=[0xe8b577,0x8c3228,0x291723,0xb688c9].map((color,i)=>{
    const g=new T.Group();
    for(let k=0;k<16;k++){
      const a=i*1.57+0.23+k%4*0.36,d=0.067+Math.floor(k/4)*0.048;
      part(g,new T.SphereGeometry(0.026,8,6),paint(color,0.27),Math.sin(a)*d,1.123-d*d*1.4,Math.cos(a)*d);
    }
    flattenRigid(g);tray.add(g);return g;
  });
  return {tray,toppings};
}

// A close-up in the same 3D neighbourhood. Keep separate pose rigs so the
// street actors keep their positions and animations when the conversation ends.
export function portraits(scene,factory) {
  const root=new T.Group(),lens=new T.PerspectiveCamera(41,1,0.08,2450);
  scene.add(root);root.visible=false;
  const actors=[0,1,2,3].map(i=>localPerson(factory,i));
  const player=walker(factory);player.step(0);
  const hero=new T.Group();hero.add(player.body);
  const {tray,toppings}=dessert();
  const camera=cameraProp();camera.position.set(0,1.155,0.22);actors[1].add(camera);
  const fill=new T.PointLight(0xffedcc,6.3,7);
  fill.position.set(0.3,2.4,1.55);
  root.add(...actors,hero,fill,tray);
  const shadows=Array.from({length:5},()=>{
    const s=part(root,new T.CircleGeometry(0.38,24),new T.MeshBasicMaterial({color:0x142433,transparent:true,opacity:0.38}),0,0.055,0);
    s.rotation.x=-Math.PI/2;return s;
  });
  let police,flash;
  function cruiser(){
    if(police)return;
    police=factory.createPolicePatrolCar();
    flash=new T.PointLight(0x4359ff,13,8);flash.position.y=2;
    police.add(flash);root.add(police);
  }
  function render(renderer,mode,id,heading,now,t,items,gesture) {
    const team=mode==='team', conflict=mode==='conflict', portrait=innerWidth<720&&innerHeight>innerWidth;
    const duo=mode==='date'||conflict;
    const aspect=innerWidth/innerHeight;
    const offset=team||portrait?0:-Math.min(0.43,0.28*aspect);
    lens.aspect=aspect;
    lens.fov=team?52:42;lens.updateProjectionMatrix();
    const distance=team?Math.max(3.7,4.9/aspect):portrait?Math.max(4.35,2.42/aspect):3.52;
    const dx=team?0:portrait?0:0.47*aspect;
    const eye=portrait&&!team?0.28:team?1.22:1.05;
    root.visible=true;
    root.rotation.y=heading+Math.PI;
    lens.position.set(dx,eye+(mode==='ice'?1.23:0.42),distance).applyQuaternion(root.quaternion);
    lens.lookAt(new T.Vector3(dx,eye,0).applyQuaternion(root.quaternion));
    if(conflict)cruiser();
    if(police) {
      police.visible=conflict;
      police.position.set(-1.4,0,-2.6-Math.max(0,2.4-t)**2*2.3);
      police.rotation.y=0.38;
      flash.color.setHex(Math.floor(now/187)%2?0x424bff:0xff1833);
    }
    tray.visible=mode==='ice';tray.position.set(offset,0,0.84);
    toppings.forEach((o,i)=>o.visible=items.includes(i));
    const shove=conflict&&gesture==='shove';
    const pulse=at=>Math.max(0,1-Math.abs(t-at)/0.25);
    for(const [i,o] of actors.entries()) {
      o.visible=team||i===id;
      o.position.set(team?[-1.72,-0.84,0.57,-0.11][i]:offset+(duo?-0.43:id===2?-0.24:0),0.035,team?(i===3?-0.38:0):0);
      o.rotation.y=team?(1.3-i)*0.12:duo?1.07:0.17+0.06*Math.sin(now/860);
      const u=o.userData;
      if(!u.heldArms.includes(u.waveArm))u.waveArm.rotation.z=team&&i===3?2.47+Math.sin(now/157)*0.19:0.18;
      if(shove&&i===id) {
        o.position.x-=0.16*pulse(0.43);
        o.position.x+=0.22*pulse(0.98);
        u.waveArm.rotation.x=-1.38*pulse(0.98);
      } else if(!u.heldArms.includes(u.waveArm))u.waveArm.rotation.x=gesture==='play'?-1.32*pulse(0.28):0;
      if(i===2&&gesture==='pet')o.rotation.x=0.13*Math.abs(Math.sin(now/350));
      else o.rotation.x=0;
    }
    hero.visible=team||duo;
    hero.position.set(team?1.66:offset+0.48,0.03,shove?0.29:0);
    hero.rotation.y=team?-0.28:-1.12;
    player.reach(shove?pulse(0.29):0);
    if(shove) {
      hero.position.x+=0.23*pulse(1.12)-0.2*pulse(0.28);
      player.body.rotation.x=0.22*pulse(0.29)-0.22*pulse(1.12);
    } else player.body.rotation.x=0;
    [...actors,hero].forEach((o,i)=>{
      shadows[i].visible=o.visible;
      shadows[i].position.set(o.position.x,0.055,o.position.z);
    });
    renderer.render(scene,lens);
    root.visible=false;
  }
  return {render};
}
