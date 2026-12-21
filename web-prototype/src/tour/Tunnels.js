import * as T from 'three';
import {box,paint,part} from '../models/StreetArt.js';
import {flattenRigid} from '../models/Flatten.js';
import {names} from './IslandRoad.js';

function shell(){
  const tunnel=new T.Group(),wall=paint(0x586771),tile=paint(0xbac9c7),top=paint(0x37434a);
  const yellow=paint(0xffaf35),bulb=new T.MeshBasicMaterial({color:0xfff1c9});
  box(tunnel,152,.8,32,top,0,9.2,0);
  for(const s of [-1,1]){
    box(tunnel,152,9,1,wall,0,4.5,s*15.8);
    box(tunnel,152,3,.12,tile,0,2.1,s*15.24);
    box(tunnel,152,.27,.13,yellow,0,1.28,s*15.13);
    box(tunnel,152,.65,3,wall,0,8,s*14.4).rotation.x=s*.53;
    for(let x=-72;x<=72;x+=8){
      box(tunnel,4,.1,.32,bulb,x,8.7,s*6);
      box(tunnel,.19,4,.35,top,x,5.7,s*15.1);
      box(tunnel,.25,.14,.21,bulb,x,1.27,s*15.01);
    }
    for(const end of [-1,1]){
      box(tunnel,4,10,3,tile,end*76,5,s*16.2);
      box(tunnel,4,1,17,tile,end*76,9.52,s*8);
      box(tunnel,4,.35,17,yellow,end*76,8.92,s*8);
    }
  }
  // Earth banks and foliage stop the edge of a district looking like a bare box.
  const greens=[0x345a3b,0x4a6e3a,0x2e5847,0x547b42].map(c=>paint(c));
  for(const side of [-1,1]){
    for(let i=-5;i<=5;i++){
      const x=i*12.1,h=18+Math.cos(i*3)*5;
      part(tunnel,new T.IcosahedronGeometry(1,1),greens[(i+6)%4],x,1,side*35).scale.set(16,h,19);
      part(tunnel,new T.IcosahedronGeometry(1,1),greens[(i+5)%4],x,15,side*11).scale.set(14,5.5,13);
      for(let j=0;j<7;j++){
        const tree=part(tunnel,new T.IcosahedronGeometry(1,1),greens[(i+j+6)%4],
          x+(j%3-1)*5,18+Math.sin(3*i+j)*2,side*(j*6+1));
        tree.scale.set(5.7,4.8+Math.cos(i+j)*2,5.4);
      }
    }
    for(const end of [-1,1]){
      box(tunnel,3.4,8,14,wall,75*end,4,24*side);
      box(tunnel,3.7,.6,14,tile,75*end,8.3,24*side);
      for(let i=0;i<8;i++)box(tunnel,3.6,7.85,.25,top,75*end,4,side*(17.9+i*1.77));
      for(let i=0;i<6;i++)box(tunnel,.15,.67,1.5,i%2?yellow:top,78.05*end,.43+i*.67,side*15.65);
    }
  }
  flattenRigid(tunnel,[],{wholeBody:true});
  return tunnel;
}

function sign(){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=156;
  const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(11.6,2.36),new T.MeshBasicMaterial({map}));
  let label;
  return {mesh,write(name){
    if(name===label)return;
    label=name;
    c.fillStyle='#00614f';c.fillRect(0,0,768,156);
    c.strokeStyle='#f5f4de';c.lineWidth=5;c.strokeRect(6,6,756,144);
    c.fillStyle='#ffcf56';c.font='bold 29px system-ui';c.fillText('環 島 公 路',38,57);
    c.fillStyle='white';c.font='bold 32px system-ui';c.fillText('NEXT EXIT',38,109);
    c.font='bold 83px system-ui';c.fillText(name,280,111);
    c.font='bold 92px system-ui';c.fillText('↑',629,106);
    map.needsUpdate=true;
  }};
}
export function tunnels(scene){
  const body=shell();
  const entries=[-1,1].map(dir=>{
    const g=new T.Group(),panel=sign(),reverse=sign();
    g.add(body.clone(),panel.mesh,reverse.mesh);
    panel.mesh.rotation.y=-dir*Math.PI/2;panel.mesh.position.set(-dir*78.1,7.46,dir*6);
    reverse.mesh.rotation.y=dir*Math.PI/2;reverse.mesh.position.set(dir*78.1,7.46,-dir*6);
    scene.add(g);g.visible=false;
    return {g,panel,reverse};
  });
  return (city,p)=>{
    entries.forEach(({g,panel,reverse},i)=>{
      const gate=city?.gates[i];
      g.visible=!!gate&&Math.abs(gate.edge-city.x(p))<370;
      if(!g.visible)return;
      g.position.set(gate.edge-city.x(p),0,-city.z(p));
      panel.write(names[gate.target]);reverse.write(names[city.id]);
    });
  };
}
