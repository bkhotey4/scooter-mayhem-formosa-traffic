import * as T from 'three';
import {box,part,paint} from '../models/StreetArt.js';
import {flattenRigid} from '../models/Flatten.js';
import {repaintRide} from '../models/RideModels.js';

export function workshopView(factory,stage){
  const world=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.05,30);
  world.background=new T.Color(0x162832);
  const bay=new T.Group(),bike=factory.createPlayerScooter({lights:false});
  bike.getObjectByName('rider').visible=false;
  bike.setCargoVisual('none','cygnus');
  world.add(bay,bike,new T.HemisphereLight(0xf2fbff,0xd2ddec,1.65));
  for(const [x,y,z,tint,power] of [[4,6,3,0xfff4d9,2.5],[-3,3,-4,0x83efff,3.6],[1,2,-5,0xffae72,1.6]]){
    const lamp=new T.DirectionalLight(tint,power);lamp.position.set(x,y,z);world.add(lamp);
  }
  const steel=paint(0x485761,.55,.5),shadow=paint(0x101d26),enamel=paint(0x17605d),gold=paint(0xf8bc4e);
  const white=new T.MeshBasicMaterial({color:0xf4fffe}),neon=new T.MeshBasicMaterial({color:0x68f6df});
  const panel=(x,y,z,w,h,d,m)=>box(bay,w,h,d,m,x,y,z);
  panel(0,-.26,0,18,.2,18,paint(0x33444c));
  for(let i=-7;i<=7;i++){
    panel(i,-.155,0,.011,.005,16,shadow);panel(0,-.155,i,16,.005,.011,shadow);
  }
  panel(-2.85,2,0,.2,5,16,shadow);
  for(let i=0;i<28;i++)panel(-2.73,.03+i*.125,0,.05,.105,12,paint(0x324955));
  panel(-2.65,.62,0,.08,.08,12,gold);
  for(let i=-3;i<=3;i++){
    panel(-2.62,1.65,i*2.3,.24,3.7,.12,steel);
    panel(-2.47,1.6,i*2.3,.04,2.65,.04,white);
  }
  for(const s of [-1,1]){
    panel(-2.12,.32,2.72*s,.92,.97,1.75,enamel);
    panel(-2.12,.84,2.72*s,1.04,.09,1.88,steel);
    for(let i=0;i<4;i++)panel(-1.64,.09+i*.18,2.72*s,.04,.032,1.48,steel);
    for(let j=0;j<5;j++){
      const z=(2.48+.18*j)*s,h=.23+(j%2)*.1;
      panel(-2.1,.88+h/2,z,.11,h,.13,j%3===0?gold:shadow);
      panel(-2.1,.92+h,z,.075,.075,.075,white);
    }
    for(let j=0;j<4;j++)
      part(bay,new T.TorusGeometry(.29,.085,10,32),paint(0x1b2228),-1.48,-.04+j*.18,1.92*s).rotation.x=Math.PI/2;
    panel(-2.15,1.55,s*2.75,.48,.06,1.8,steel);
    panel(-1.93,1.51,s*2.75,.05,.03,1.72,neon);
  }
  const sign=document.createElement('canvas');sign.width=1024;sign.height=200;
  const c=sign.getContext('2d');c.fillStyle='#064945';c.fillRect(0,0,1024,200);
  c.strokeStyle='#85fedd';c.lineWidth=8;c.strokeRect(6,6,1012,188);
  c.fillStyle='#ffdf90';c.textAlign='center';c.font='900 128px system-ui';
  c.fillText('島　嶼　機　車　行',512,145,920);
  const tex=new T.CanvasTexture(sign);tex.colorSpace=T.SRGBColorSpace;
  part(bay,new T.PlaneGeometry(2.3,.44),new T.MeshBasicMaterial({map:tex}),-2.4,1.57,-.84).rotation.y=Math.PI/2;
  for(const [r,y,h,m] of [[1.5,-.11,.1,shadow],[1.47,-.058,.018,neon],[1.46,-.025,.05,steel]])
    part(bay,new T.CylinderGeometry(r,r,h,72),m,0,y,0);
  for(let j=0;j<36;j++){
    const a=j*Math.PI/18;
    panel(Math.sin(a)*1.35,.003,Math.cos(a)*1.35,.022,.003,j%3?.045:.12,j%3?shadow:gold).rotation.y=a;
  }
  const shade=document.createElement('canvas');shade.width=shade.height=128;
  const ctx=shade.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#020713ee');g.addColorStop(.6,'#020713a8');g.addColorStop(1,'#02071300');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const patch=part(bike,new T.PlaneGeometry(1.16,2.76),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(shade),transparent:true,depthWrite:false
  }),0,.009,0);
  patch.rotation.x=-Math.PI/2;
  flattenRigid(bay);
  let yaw=0,drag=null,cruiser;
  const flash=new T.PointLight(0x5577ff,0,4.8);
  flash.position.set(0,1.52,0);
  world.add(flash);
  stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);drag=e.clientX;};
  stage.onpointermove=e=>{
    if(drag===null)return;
    yaw+=(e.clientX-drag)*.014;drag=e.clientX;
  };
  stage.onlostpointercapture=()=>{drag=null;};
  stage.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      yaw+=e.key==='ArrowLeft'?-.2:.2;e.preventDefault();
    }
  };
  function frame(renderer){
    const rect=stage.getBoundingClientRect(),w=rect.width,h=rect.height;
    if(!w||!h)return;
    const x=rect.left,y=innerHeight-rect.bottom;
    cam.aspect=w/h;cam.updateProjectionMatrix();
    const dist=Math.max(3.95,4.9/cam.aspect);
    cam.position.set(dist*.935,1.41,dist*.35);cam.lookAt(0,.65,0);
    bike.rotation.y=yaw;
    if(cruiser?.visible){
      cruiser.rotation.y=yaw;
      const red=Math.floor(performance.now()/420)%2===0;
      cruiser.userData.lightbarRed.material.emissiveIntensity=red?4:.1;
      cruiser.userData.lightbarBlue.material.emissiveIntensity=red?.1:4;
      flash.color.setHex(red?0xff2438:0x128cff);
    }
    renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);renderer.setScissorTest(true);
    try {renderer.render(world,cam);}
    finally {renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight);}
  }
  function select(id){
    const patrol=id==='patrol';
    if(patrol&&!cruiser){
      cruiser=factory.createPolicePatrolCar();
      cruiser.scale.setScalar(.53);world.add(cruiser);
    }
    if(cruiser)cruiser.visible=patrol;
    flash.intensity=patrol?6:0;bike.visible=!patrol;
    if(!patrol)bike.userData.setVehicle(id);
    yaw=patrol?.36:.22;
  }
  return {frame,select,preview:color=>repaintRide(bike,color)};
}
