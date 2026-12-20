import * as T from 'three';
import { DEG, project, starts, metres } from './Geo.js';

// A common flat array format for both the bundled and streamed streets.
export function taipei(data) {
  const origin = project(...starts[0].slice(1)), scale = metres(origin);
  const a = data.rotationDeg * DEG, c = Math.cos(a), s = Math.sin(a);
  function convert({ pts }) {
    const points = [];
    for (let i = 0; i < pts.length; i += 2)
      points.push({ x: origin.x + (pts[i]*c - pts[i+1]*s)/scale, z: origin.z + (pts[i]*s + pts[i+1]*c)/scale });
    return points;
  }
  const roads = [];
  for (const r of data.roads) connect(roads, convert(r), r.w, r.name, r.oneway);
  return { roads, signals:convert({pts:data.signals}), trees:convert({pts:data.trees}), blocks: data.buildings.map(b => ({ points: convert(b), height: b.h })) };
}

export function connect(roads, pts, width, name, oneway) {
  for (let i=1; i<pts.length; i++) {
    const a=pts[i-1], b=pts[i];
    if (a.x!==b.x || a.z!==b.z) roads.push({ a, b, width, name, oneway });
  }
}

function facade(lights=false) {
  const c=document.createElement('canvas');
  c.width=512; c.height=512;
  const ctx=c.getContext('2d');
  const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  rect('#ebdeca',0,0,512,512);
  for(let row=0;row<4;row++) for(let col=0;col<4;col++) {
    const x=col*128, y=row*128;
    rect('#beb8aa',x,y,128,8);
    rect('#596471',x+16,y+24,96,79);
    rect((row*3+col*7)%5===0?'#ffd894':'#74909d',x+19,y+29,89,67);
    rect('#bfc7c2',x+61,y+28,4,70);
    rect('#fff6dc',x+10,y+99,108,5);
    if((row+col)%3===0) {
      rect('#70767a',x+68,y+84,54,36);
      rect('#e4e0d9',x+68,y+80,54,34);
      rect('#7f9093',x+72,y+84,26,26);
    }
  }
  if(lights) {
    rect('#000',0,0,512,512);
    for(let row=0;row<4;row++)for(let col=0;col<4;col++)if((row*3+col*7)%5===0) {
      rect('#ffc872',col*128+19,row*128+29,89,67);
      rect('#24201c',col*128+61,row*128+28,4,70);
    }
  }
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace; t.wrapS=t.wrapT=T.RepeatWrapping;
  return t;
}

function shops() {
  const c=document.createElement('canvas');
  c.width=1024;c.height=512;
  const ctx=c.getContext('2d');
  for(const [i,name] of ['早安豆漿','富發機車行','手搖茶舖','牛肉麵'].entries()) {
    const y=i*128;
    ctx.fillStyle=['#cb4c32','#15538c','#087665','#a92732'][i];
    ctx.fillRect(0,y,1024,128);
    ctx.font='900 92px sans-serif'; ctx.fillStyle='#fff3cb';ctx.textAlign='center';
    ctx.fillText(name.split('').join('  '),512,y+97);
  }
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;
  return t;
}

function blades() {
  const c=document.createElement('canvas');
  c.width=512;c.height=512;
  const ctx=c.getContext('2d');
  ['永和豆漿','機車修理','現泡好茶','紅燒牛肉'].forEach((text,i)=>{
    ctx.fillStyle=['#c53728','#124885','#0b705c','#ffd458'][i];ctx.fillRect(i*128,0,128,512);
    ctx.fillStyle=i===3?'#941713':'#fff4c6';ctx.font='900 96px sans-serif';ctx.textAlign='center';
    [...text].forEach((letter,j)=>ctx.fillText(letter,i*128+64,98+j*123));
  });
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function asphalt() {
  const size=256,bytes=new Uint8Array(size*size*4);
  let seed=421;
  for(let i=0;i<bytes.length;i+=4) {
    seed=(1664525*seed+1013904223)>>>0;
    const shade=185+(seed>>>26);
    bytes.set([shade,shade,shade,255],i);
  }
  const map=new T.DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}
export function streetMaterials() {
  const face = map => new T.MeshLambertMaterial({ map, side:T.DoubleSide, vertexColors:true });
  const shop=face(shops());
  shop.polygonOffset=true; shop.polygonOffsetFactor=-1; shop.polygonOffsetUnits=-1;
  const wall=face(facade());
  wall.emissive.setHex(0xffffff);wall.emissiveMap=facade(true);
  const glow=new T.MeshBasicMaterial({color:0xffc46a,vertexColors:true,transparent:true,
    side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
  return { solid:face(null),wall,shop,blade:face(blades()),road:face(asphalt()),glow };
}

class Batch {
  xyz=[]; uv=[]; rgb=[];
  add(p,h,u,v,color) {
    this.xyz.push(p.x,h,p.y);this.uv.push(u,v);this.rgb.push(color.r,color.g,color.b);
  }
  quad(a,b,c,d,low,high,tint,u=1,v=1,v0=0,u0=0) {
    const color=new T.Color(tint);
    for(const p of [a,b,c,a,c,d]) this.add(p,p===c||p===d?high:low,p===b||p===c?u:u0,p===c||p===d?v:v0,color);
  }
  box(a,b,offset,bottom,top,tint) {
    const c=b.clone().add(offset),d=a.clone().add(offset);
    for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]])this.quad(p,q,q.clone(),p.clone(),bottom,top,tint);
    this.quad(a,b,c,d,top,top,tint);
    this.quad(a,b,c,d,bottom,bottom,tint);
  }
  build(material) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    geo.computeVertexNormals();
    return new T.Mesh(geo, material);
  }
}

// Rebuild only the nearby blocks when the rider crosses a 90 m cell.
// Render relative to the cell origin, never with island-scale float positions.
export function buildStreets(roads,blocks,origin,materials,water=[],signals=[],trees=[]) {
  const blade=new Batch(), asphalt=new Batch(), glow=new Batch();
  const scale=metres(origin), solid=new Batch(), wall=new Batch(), shop=new Batch();
  const local=p=>new T.Vector2((p.x-origin.x)*scale,(p.z-origin.z)*scale);
  const blue=new T.Color(0x418eae);
  for(const poly of water) {
    const ps=poly.map(local);
    for(const tri of T.ShapeUtils.triangulateShape(ps,[]))
      for(const j of tri)solid.add(ps[j],-0.022,0,0,blue);
  }
  for(const road of roads) {
    const a=local(road.a), b=local(road.b), dir=b.clone().sub(a);
    const len=dir.length(), half=road.width/2;
    dir.normalize();
    function strip(start,end,offset,w,h,color) {
      const at=(s,t)=>new T.Vector2(a.x+dir.x*s-dir.y*t,a.y+dir.y*s+dir.x*t);
      solid.quad(at(start,offset-w),at(end,offset-w),at(end,offset+w),at(start,offset+w),h,h,color);
    }
    const at=(s,t)=>new T.Vector2(a.x+dir.x*s-dir.y*t,a.y+dir.y*s+dir.x*t);
    asphalt.quad(at(-0.7,-half),at(len+0.7,-half),at(len+0.7,half),at(-0.7,half),0,0,0x474c55,len/5,half/2.5);
    if(len>18&&half>=3) {
      const left=road.oneway?-road.oneway:1;
      for(const side of road.oneway?[road.oneway]:[-1,1]) {
        strip(2,len-2,side*(half-0.045),0.09,0.027,0xcf3533);
        for(let m=10;m<len-3;m+=32) {
          const pole=at(m,side*(half+0.28)), arm=at(m,side*(half-1.1));
          solid.box(pole,at(m+0.13,side*(half+0.28)),new T.Vector2(-dir.y*0.13,dir.x*0.13),0,6.6,0x54626b);
          solid.box(pole,arm,dir.clone().multiplyScalar(0.15),6.45,6.6,0x39434b);
          solid.box(arm,at(m,side*(half-1.85)),dir.clone().multiplyScalar(0.25),6.38,6.5,0xffe294);
          const center=at(m,side*(half-1.65));
          for(let j=0;j<14;j++) {
            glow.add(center,0.041,0,0,new T.Color(0xb9b9b9));
            for(const k of [j,j+1])glow.add(at(m+Math.cos(k*Math.PI/7)*4,side*(half-1.65)+Math.sin(k*Math.PI/7)*2.5),0.041,0,0,new T.Color(0));
          }
        }
      }
      if(road.oneway)strip(0,len,left*(half-0.15),0.09,0.028,0xffbc34);
      const crossing=signals.some(s=>Math.hypot(s.x-road.a.x,s.z-road.a.z)*scale<12);
      if(crossing || (!signals.length && half>=5 && len>45)) {
        for(let j=-half+0.6;j<half-0.35;j+=1.1)strip(5,8.3,j,0.32,0.035,0xefece1);
        strip(9,9.35,0,half-0.2,0.03,0xffffff);
      }
    }
    if(half>=3) {
      for(const side of [-1,1])strip(0,len,side*(half-0.24),0.075,0.016,0xefede1);
      for(let m=0;m<len;m+=7)strip(m,Math.min(m+3,len),0,0.09,0.022,road.oneway?0xf7f3e0:0xffcf59);
    }
  }
  for(const block of blocks) {
    const ps=block.points.map(local), h=Math.max(4,block.height);
    if(ps.length<3)continue;
    if(T.ShapeUtils.isClockWise(ps))ps.reverse();
    const roof=new T.Color(0x9da9a8);
    for(const tri of T.ShapeUtils.triangulateShape(ps,[]))
      for(const j of tri)solid.add(ps[j],h,0,0,roof);
    const seed=Math.abs(Math.floor(block.points[0].x*1e6));
    for(let i=0;i<ps.length;i++) {
      const a=ps[i],b=ps[(i+1)%ps.length], len=a.distanceTo(b);
      if(len<0.1)continue;
      wall.quad(a,b,b.clone(),a.clone(),3.8,h,[0xffffff,0xd8f2f9,0xf5cab2][seed%3],len/12,(h-3.8)/13);
      solid.quad(a,b,b.clone(),a.clone(),0,len>4 && len<65?2.65:3.8,0x394955);
      if(len>4 && len<65) {
        const n=(seed+i)%4;
        shop.quad(a,b,b.clone(),a.clone(),2.65,3.8,0xffffff,1,(n+1)/4,n/4);
        // Projecting shop signs, awnings and concrete arcade columns.
        const out=new T.Vector2(b.y-a.y,a.x-b.x).normalize();
        const along=b.clone().sub(a).normalize();
        const near=a.lengthSq()<155*155;
        if(near) {
          solid.box(a,b,out.clone().multiplyScalar(0.96),2.52,2.65,[0xa83d35,0x21466f,0x166455,0xcda042][n]);
          if(len>6 && h>6.2) {
            const root=a.clone().addScaledVector(along,1.4), end=root.clone().addScaledVector(out,0.88);
            blade.quad(root,end,end.clone(),root.clone(),3.1,6.1,0xffffff,(n+1)/4,1,0,n/4);
          }
          for(let floor=6.95;floor<Math.min(h,19);floor+=3.25)
            solid.box(a,b,out.clone().multiplyScalar(0.27),floor,floor+0.14,0xbeb6a8);
        }
        for(let j=0;j<len;j+=3.8) {
          const u=a.clone().lerp(b,j/len),v=a.clone().lerp(b,Math.min(1,(j+0.24)/len));
          const normal=new T.Vector2(b.y-a.y,a.x-b.x).normalize().multiplyScalar(0.12);
          u.add(normal);v.add(normal);
          if(near) {
            solid.box(u,v,out.clone().multiplyScalar(0.57),0,2.56,0xc7bca6);
            const l=u.clone().addScaledVector(along,0.26),r=u.clone().addScaledVector(along,Math.min(len-j,3.68));
            solid.quad(l,r,r.clone(),l.clone(),0.32,2.43,0x536f7d);
            solid.box(l,r,out.clone().multiplyScalar(0.06),2.25,2.32,0xffdd98);
          }
        }
      }
    }
  }
  for(const tree of trees) {
    const p=local(tree);
    if(p.lengthSq()>235*235)continue;
    solid.box(p,p.clone().add(new T.Vector2(0.24,0)),new T.Vector2(0,0.24),0,3,0x735141);
    for(let j=0;j<7;j++) {
      const point=k=>p.clone().add(new T.Vector2(Math.cos(k*2*Math.PI/7),Math.sin(k*2*Math.PI/7)).multiplyScalar(1.67));
      const color=new T.Color(j%2?0x578465:0x407458);
      for(const h of [2.35,5.2]) {
        solid.add(point(j),3.6,0,0,color);solid.add(point(j+1),3.6,0,0,color);solid.add(p,h,0,0,color);
      }
    }
  }
  const group=new T.Group();
  for(const [batch,mat] of [[solid,materials.solid],[wall,materials.wall],[shop,materials.shop],[blade,materials.blade],[asphalt,materials.road],[glow,materials.glow]]) {
    if(batch.xyz.length)group.add(batch.build(mat));
  }
  return group;
}
