import * as T from 'three';
import {box,part,paint} from '../models/StreetArt.js';
import {flattenRigid} from '../models/Flatten.js';

// Local +X is the cab. Batch the stationary panels separately from the wheels.
export function cleanTruck(scene){
  const root=new T.Group(),body=new T.Group();
  scene.add(root);root.add(body);
  const yellow=paint(0xffbc19),lemon=paint(0xffdc49),metal=paint(0x526472,.5,.5);
  const dark=paint(0x15242a),glass=paint(0x254358,.22,.45),white=paint(0xfff9d8);
  const amber=new T.MeshBasicMaterial({color:0xff9b0e}),red=new T.MeshBasicMaterial({color:0xff4231});
  const shell=(x,y,z,w,h,d,m,r=0)=>box(body,w,h,d,m,x,y,z,r);
  shell(0,.63,0,7.25,.45,2.15,dark,.09);
  shell(2.56,1.5,0,2.03,1.94,2.36,yellow,.17);
  shell(2.61,2.06,0,2.01,.92,2.4,glass,.14);
  shell(2.54,2.6,0,2.12,.17,2.46,lemon,.065);
  shell(3.57,1.09,0,.08,.5,1.58,dark);
  shell(3.63,.65,0,.18,.24,2.38,metal);
  shell(-.62,1.83,0,4.16,2.24,2.39,yellow,.24);
  shell(-.58,2.93,0,4.05,.11,2.24,lemon,.05);
  shell(-3.1,1.92,0,.87,1.97,2.37,yellow,.13);
  shell(-3.55,1.67,0,.11,1.15,1.92,dark);
  shell(-3.68,1.16,0,.31,.17,2.32,metal);
  // Sloped packer blade, hydraulic supports and a lip around the hopper.
  shell(-3.66,2.12,0,.14,.31,1.85,metal).rotation.z=.3;
  shell(-3.76,2.27,0,.1,.085,1.93,lemon);
  shell(-3.78,1.25,0,.12,.17,2.1,yellow).rotation.z=.36;
  for(const sign of [-1,1]){
    shell(-3.73,1.77,sign*.89,.12,.87,.105,metal).rotation.z=.18;
    shell(-3.68,1.72,sign*1.075,.06,.032,.16,white);
    shell(-3.71,1.99,sign*1.075,.065,.08,.16,amber);
    shell(-3.72,.93,sign*.8,.09,.06,.42,red);
  }
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.42,y=i%2?1.44:1.36;
    const bag=i%2?paint(0x4079af):paint(0x80b5cc);
    part(body,new T.DodecahedronGeometry(.25,0),bag,-3.66,y,z).scale.set(.85,1.12,1);
    part(body,new T.ConeGeometry(.086,.12,6),bag,-3.66,y+.28,z).rotation.z=2.95;
  }
  shell(-3.72,.71,0,.22,.22,2.35,yellow);
  for(let i=-4;i<=4;i++)shell(-3.84,.71,i*.25,.025,.22,.13,dark).rotation.x=-.5;
  const wheels=[];
  for(const sign of [-1,1]){
    const z=sign*1.2;
    shell(2.04,2.04,z,.1,1,.08,yellow);
    shell(3.27,2.04,z,.1,1,.08,yellow);
    shell(3.35,2.16,sign*1.37,.13,.35,.16,dark,.045);
    shell(3.58,1.02,sign*.98,.16,.27,.31,white,.045);
    shell(2.42,1.36,z,.25,.055,.05,dark);
    shell(-.63,1.04,z,4.07,.115,.035,white);
    for(let i=0;i<4;i++)shell(-2.39+i*1.18,1.98,z,.065,1.73,.055,lemon);
    shell(-3.04,1.83,z,.12,1.85,.1,metal).rotation.z=-.31;
    shell(-3.58,1.79,z*.89,.12,.52,.14,red);
    shell(-3.5,2.66,z*.83,.2,.15,.24,amber,.05);
    shell(2.4,2.78,z*.73,.38,.19,.25,amber,.07);
    for(const x of [-2.35,-1.16,2.74]){
      const wheel=new T.Group();root.add(wheel);wheels.push(wheel);
      wheel.position.set(x,.49,sign*1.04);
      const disc=(r,d,m,offset)=>part(wheel,new T.CylinderGeometry(r,r,d,20),m,0,0,sign*offset).rotation.x=Math.PI/2;
      disc(.49,.36,dark,0);disc(.3,.04,metal,.19);disc(.14,.055,white,.21);
      box(wheel,.29,.06,.012,dark,0,0,sign*.243);
    }
  }
  flattenRigid(body);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const c=canvas.getContext('2d');
  c.fillStyle='#09544e';c.fillRect(0,0,512,128);
  c.fillStyle='#fff5d9';c.font='900 84px system-ui';c.textAlign='center';
  c.fillText('環 保 清 潔 隊',256,95,460);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const label=new T.MeshBasicMaterial({map:tex});
  for(const sign of [-1,1])part(body,new T.PlaneGeometry(3.45,.86),label,-.63,2,sign*1.24).rotation.y=sign<0?Math.PI:0;
  part(body,new T.PlaneGeometry(1.85,.45),label,-3.56,2.56,0).rotation.y=-Math.PI/2;
  const ring=part(root,new T.RingGeometry(2.4,2.56,48),new T.MeshBasicMaterial({color:0x72ffd2,side:T.DoubleSide}),-5.5,.08,0);
  ring.rotation.x=-Math.PI/2;
  const beacon=part(root,new T.OctahedronGeometry(.55),new T.MeshBasicMaterial(),0,4,0);
  root.visible=false;
  return (ride,p,showMarkers=true)=>{
    root.visible=!!ride&&!ride.finished;
    if(!root.visible)return;
    root.rotation.y=ride.dir===1?0:Math.PI;
    root.position.set(ride.x-ride.city.x(p),0,ride.z-ride.city.z(p));
    for(const w of wheels)w.rotation.z=-ride.dir*ride.x/.49;
    amber.color.setHex(Math.sin(ride.clock*10)>0?0xfff09e:0xe8670e);
    ring.visible=showMarkers&&!!ride.wait;
    beacon.visible=showMarkers;
    beacon.material.color.setHex(ride.wait?0x72ffd2:0xffd454);
    beacon.position.y=4.12+.19*Math.sin(ride.clock*3.6);
    beacon.rotation.y=ride.clock*2;
  };
}
