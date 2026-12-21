import * as T from 'three';
import {batches,halo,randomSequence,texture} from './NightCity.js';
import {billboard} from './NightRoad.js';
import {track,heading,courseItems} from './Countdown.js';
import {duels,speedGate} from './NightCrew.js';

function portal(city,root,x,z,label,tint,finish=false,side=0){
  const group=new T.Group();root.add(group);group.position.set(x,0,z);
  group.rotation.y=heading(x,side)-Math.PI/2;
  const b=batches(group);
  for(const s of [-1,1]){
    b.add(city.solid,0,3.2,s*6.6,.33,6.4,.42,0x222137);
    b.add(city.lit,-.19,3.2,s*6.58,.05,6.4,.24,tint);
    for(let i=0;i<4;i++)b.add(city.lit,-i*2,.08,s*6.08,.95,.08,.25,tint);
  }
  b.add(city.lit,0,6.31,0,.25,.12,13.5,tint);
  b.add(city.solid,0,5.76,0,.22,1.12,13.3,0x101932);
  b.add(billboard(label,finish?'#b42342':'#006a87'),-.14,5.82,0,5.3,1.28,1,0xffffff,-Math.PI/2,new T.PlaneGeometry(1,1));
  if(finish){
    for(let j=0;j<24;j++)for(let i=0;i<2;i++)
      b.add(city.lit,-i*.55,.055,(j-11.5)*.55,.55,.02,.55,(i+j)%2?0xffffff:0x171c36);
  }else b.add(city.lit,0,.063,0,.36,.02,12.98,tint);
  b.finish();
}
function rainField(root){
  const rng=randomSequence(8173),drops=850;
  const geometry=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(drops*6),3);
  const seeds=Array.from({length:drops},()=>[rng()*45,rng()*15,(rng()-.5)*32]);
  geometry.setAttribute('position',points);
  const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xb4deff,transparent:true,opacity:.37,depthWrite:false}));
  lines.frustumCulled=false;root.add(lines);
  return (camera,time,distance)=>{
    lines.position.set(camera.position.x,0,camera.position.z);
    for(const [i,[u,v,z]] of seeds.entries()){
      const x=(u+45-distance%45)%45,y=(v+15-(time*19)%15)%15;
      points.setXYZ(i*2,x,y,z);
      points.setXYZ(i*2+1,x+.18,y+.47,z+.07);
    }
    points.needsUpdate=true;
  };
}
export function crewScene(city){
  const stages=duels.map(d=>{
    const g=new T.Group();city.street.add(g);
    if(d.id!==2)portal(city,g,d.to,track(d.to,0),'夜班車隊　終點',0xff6e71,true);
    return g;
  });
  const glow=new T.SpriteMaterial({map:halo(),color:0xff4220,transparent:true,opacity:.88,depthWrite:false,blending:T.AdditiveBlending});
  const pads=courseItems(),orb=new T.SphereGeometry(.64,24,16);
  const stamp=new T.MeshBasicMaterial({map:texture(160,160,c=>{
    c.fillStyle='#cd251d';c.fillRect(0,0,160,160);
    c.fillStyle='#fff3a0';c.font='900 136px serif';c.textAlign='center';c.fillText('福',80,128);
    c.strokeStyle='#ffba50';c.lineWidth=6;c.strokeRect(3,3,154,154);
  })});
  const lanterns=duels[0].gates.map(x=>{
    const root=new T.Group(),pad=pads.find(p=>p.side===1&&p.x===x);
    root.position.set(x,1.8,track(x,1)+pad.z);stages[0].add(root);
    const b=batches(root);
    b.add(city.lit,0,0,0,1,1.12,1,0xff3016,0,orb);
    for(const h of [-1,1]){
      b.add(city.lit,0,h*.72,0,.56,.1,.56,0xffd66b);
      b.add(city.lit,0,h*.62,0,.73,.055,.73,0xffb943);
    }
    for(let i=-2;i<=2;i++)b.add(city.lit,0,-.91,i*.042,.04,.36,.022,0xffb12e);
    b.add(stamp,-.652,0,0,.73,.73,1,0xffffff,-Math.PI/2,new T.PlaneGeometry(1,1));
    b.finish();
    const lamp=new T.Sprite(glow);lamp.scale.setScalar(3.3);root.add(lamp);
    return root;
  });
  for(const x of duels[1].gates){
    for(const side of x>1020?[-1,1]:[0])portal(city,stages[1],x,track(x,side),speedGate+' km/h',0x2ce9ff,false,side);
  }
  const rain=rainField(stages[2]);
  return run=>{
    const id=run.duel?.id;
    stages.forEach((g,i)=>{g.visible=i===id;});
    if(id===0)lanterns.forEach((p,i)=>{
      p.visible=run.checked<=i;p.position.y=1.8+.14*Math.sin(run.time*3+i);
    });
    if(id===2)rain(city.camera,run.time,run.distance);
  };
}
