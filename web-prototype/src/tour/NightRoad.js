import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bakeGeometry} from '../models/Flatten.js';
import {batches,texture,randomSequence,halo} from './NightCity.js';
import {track,centre,forkAt,forks,heading,length,courseItems} from './Countdown.js';

function pavement(city){
  const v=[],uv=[];
  function add(x,z){v.push(x,0,z);uv.push(x*.24,z*.24);}
  for(let i=-31;i<length+130;i+=2){
    for(const side of forkAt(i)?[-1,1]:[0]){
      const z=track(i,side),next=track(i+2,side);
      add(i,z-7.35);add(i,z+7.35);add(i+2,next+7.35);
      add(i,z-7.35);add(i+2,next+7.35);add(i+2,next-7.35);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  city.surface.add(new T.Mesh(geo,city.road));
}
export function billboard(text,bg,vertical=false){
  const map=texture(vertical?128:768,vertical?512:192,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.strokeStyle='#ffedd8';c.lineWidth=5;c.strokeRect(6,6,w-12,h-12);
    c.textAlign='center';c.fillStyle='#fffada';
    c.font='900 '+(vertical?84:96)+'px system-ui';
    if(vertical)[...text].forEach((ch,i)=>c.fillText(ch,64,(i+.8)*h/text.length));
    else c.fillText(text,w/2,127,w-52);
  });
  return new T.MeshBasicMaterial({map,side:T.DoubleSide});
}
function crowd(factory,type){
  const p=factory.createPedestrian(type),parts=[];
  p.updateMatrixWorld(true);
  p.traverseVisible(obj=>{
    if(!obj.isMesh||Array.isArray(obj.material))return;
    const g=bakeGeometry(obj,obj.matrixWorld,{tint:obj.material.color,withColor:true});
    if(!g.attributes.normal)g.computeVertexNormals();
    if(g.index){parts.push(g.toNonIndexed());g.dispose();}
    else parts.push(g);
  });
  const geometry=mergeGeometries(parts);for(const g of parts)g.dispose();
  return geometry;
}

export function nightRoad(city,factory,display){
  const {street,solid,lit,facades}=city;
  pavement(city);
  const rand=randomSequence(1979),plane=new T.PlaneGeometry(1,1);
  const flare=new T.MeshBasicMaterial({map:halo(),transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  const lamp=new T.SphereGeometry(.5,9,7);
  const guard=texture(256,72,(c,w,h)=>{
    c.fillStyle='#fff3d7';c.fillRect(0,0,w,h);c.fillStyle='#fb4226';
    for(let x=-35;x<300;x+=68){c.beginPath();c.moveTo(x,0);c.lineTo(x+36,0);c.lineTo(x+6,72);c.lineTo(x-30,72);c.fill();}
  });
  const stripes=new T.MeshBasicMaterial({map:guard});
  const stores=['手沖茶','魯肉飯','台灣啤屋','豆花','鹽酥雞','牛肉麵','機車行','藥局','書店','排骨飯'];
  const shopfronts=[0,1,2,3].map(i=>{
    const map=texture(1024,256,(ctx,w,h)=>{
      for(let j=0;j<3;j++){
        ctx.drawImage(display,0,256*((i*3+j)%8),384,256,j*w/3,0,w/3,h);
      }
      ctx.fillStyle='rgba(255,169,97,.15)';ctx.fillRect(0,0,w,h);
    });
    return new T.MeshBasicMaterial({map,side:T.DoubleSide});
  });
  const signs=stores.map((s,i)=>billboard(s,['#087369','#d3342e','#88417d','#b3481a','#154c93'][i%5],true));
  const crowds=[0,1,2,3].map(i=>crowd(factory,i));
  const fanMat=new T.MeshLambertMaterial({vertexColors:true});
  const groups=[];
  const items=courseItems();
  for(let from=-40;from<length+100;from+=160){
    const chunk=new T.Group();street.add(chunk);groups.push({from,chunk});
    const b=batches(chunk);
    for(let x=from;x<from+160;x+=4){
      const split=forkAt(x+2);
      for(const side of split?[-1,1]:[0]){
        const z=track(x+2,side),yaw=heading(x+2,side)-Math.PI/2;
        const len=Math.hypot(4,track(x+4,side)-track(x,side))+.06;
        const width=Math.abs(centre(x+2)-z);
        for(const s of [-1,1]){
          const outside=!side||side===s;
          if(!outside&&width<7.5)continue;
          b.add(lit,x+2,.017,z+s*6.52,len,.013,.105,outside?0xffb650:0x6ee4ff,yaw);
          b.add(solid,x+2,.31,z+s*7.12,len,.62,.49,0x747481,yaw);
          b.add(lit,x+2,.66,z+s*7.12,len,.047,.45,x%8?0x242636:0xffbf5a,yaw);
          if(x%8===0)b.add(lit,x+2,.019,z+s*2.14,2.5,.015,.11,0xbababd,yaw);
          if(outside&&x%24===0){
            b.add(solid,x+2,3.4,z+s*7.4,.15,6.8,.15,0x283444);
            b.add(solid,x+2,6.7,z+s*6.14,.16,.14,2.7,0x30343c);
            b.add(lit,x+2,6.58,z+s*5,.27,.1,.92,0xffdfb7);
            b.add(flare,x+2,6.55,z+s*5,3.5,3.5,1,0xff9145,-Math.PI/2,plane);
          }
        }
      }
    }
    for(let x=from;x<from+160;x+=16)for(const s of [-1,1]){
      const mid=x+8,f=forkAt(mid),z=track(mid,s),market=f&&s!==f.fast;
      const gap=market?14:19+rand()*7;
      const h=market?12+rand()*10:10+rand()*(mid<460||mid>1490?15:36);
      if(!f||market){
        b.add(facades[Math.floor(rand()*4)],mid,h/2+2,z+s*(gap+9),15.7,h,15.8,0xffffff);
        b.add(solid,mid,h+3,z+s*(gap+9),9,3,10,0x353749);
        b.add(solid,mid,2.24,z+s*(gap+6),16,4.5,12,0x202338);
        const index=Math.floor(rand()*stores.length);
        b.add(shopfronts[index%4],mid,1.82,z+s*(gap-.24),15.82,3.55,1,0xffffff,s===1?Math.PI:0,plane);
        b.add(lit,mid,3.62,z+s*(gap-.36),15.8,.072,.12,0xffe1ad);
        for(let j=0;j<4;j++)b.add(solid,x+j*5.25,1.94,z+s*(gap-.37),.21,3.88,.21,0x553746);
        b.add(lit,mid,4,z+s*(gap-.32),15.7,.48,.54,[0xec5635,0x208b88,0xee9059][index%3]);
        b.add(signs[index],x+6,6.15,z+s*(gap-.95),1.39,5.56,1,0xffffff,-Math.PI/2,plane);
      }
      b.add(solid,mid,-.08,z+s*13.8,16,.14,14,0x252535);
      if(market||mid%48===0||Math.abs(mid-length)<80||mid<70){
        const num=market?14:8;
        for(let j=0;j<num;j++){
          const px=x+rand()*16,pz=track(px,s),size=.91+rand()*.17;
          b.add(fanMat,px,.01,pz+s*(8.3+rand()*1.9),size,size,size,0xffffff,s===1?Math.PI:0,crowds[j%4]);
        }
      }
      if(market||mid%96===0){
        b.add(solid,mid,3.37,z+s*12,15, .13,3.2,0x913541);
        for(let j=0;j<6;j++){
          const px=x+2+j*2.5,pz=z+s*10.45;
          b.add(lit,px,2.74,pz,.59,.77,.59,0xff5129,0,lamp);
          b.add(lit,px,2.32,pz,.16,.14,.16,0xffce69);
          b.add(solid,px,3.2,pz,.1,.28,.1,0x2c1b2e);
          b.add(flare,px,2.72,pz,2.2,2.2,1,0xff5020,-Math.PI/2,plane);
        }
      }
    }
    for(const item of items){
      const {x,type,side}=item;
      if(x<from||x>=from+160)continue;
      const z=track(x,side)+item.z,yaw=heading(x,side)-Math.PI/2;
      if(type==='barrier'){
        b.add(solid,x,.45,z,.58,.9,2.54,0xc2412a,yaw);
        b.add(stripes,x-.32,.54,z,2.5,.53,1,0xffffff,yaw-Math.PI/2,plane);
        for(const s of [-1,1]){
          b.add(lit,x,.99,z+s,.14,.21,.15,0xff8a31);
          b.add(flare,x-.11,1.06,z+s,1.48,1.48,1,0xff5b23,-Math.PI/2,plane);
        }
      }else{
        const color=item.bonus?0xffb62a:0x28f7eb;
        b.add(lit,x,.031,z,5.35,.012,3.23,0x0b313a,yaw);
        for(const s of [-1,1]){
          b.add(lit,x,.053,z+s*1.53,5.2,.025,.12,color,yaw);
          for(let i=-1;i<=1;i++){
            const px=x+i*1.44;
            b.add(lit,px,.054,track(px,side)+item.z+.65*s,.39,.018,1.61,color,yaw-.61*s);
          }
        }
      }
    }
    for(const x of [48,...forks.map(f=>f.at-38),length-4]){
      if(x<from||x>=from+160)continue;
      const z=centre(x),f=forks.find(f=>f.at-38===x);
      for(const side of [-1,1]){
        b.add(solid,x,3.66,z+side*7.37,.32,7.32,.33,0x344252);
        b.add(lit,x-.2,3.4,z+side*7.2,.06,6.8,.12,0x59f9f0);
      }
      b.add(solid,x,7.27,z,.6,.4,15.2,0x344252);
      if(f){
        for(const s of [-1,1]){
          const label=s<0?'↖ '+f.left:f.right+' ↗';
          b.add(billboard(label,s===f.fast?'#007776':'#b75d21'),x-.22,6.25,z+s*3.48,6.8,1.72,1,0xffffff,-Math.PI/2,plane);
        }
      }else{
        b.add(billboard(x<100?'信義區　101 ↑':'臺北 101　終點','#095c57'),x-.29,6.12,z,9.7,2.42,1,0xffffff,-Math.PI/2,plane);
        if(x>100)for(let j=-13;j<14;j++)b.add(lit,x,.042,z+j*.5,1.1,.03,.5,j%2?0x151623:0xffffff);
      }
    }
    b.finish();
  }
  return distance=>{
    for(const {from,chunk} of groups)chunk.visible=from<distance+376&&from+160>distance-28;
  };
}
