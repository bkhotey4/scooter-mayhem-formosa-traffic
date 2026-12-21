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
    const shade=ctx.createLinearGradient(0,y,0,y+124);
    shade.addColorStop(0,'#8d8579');shade.addColorStop(.32,'#f1e8da');shade.addColorStop(1,'#ccc3b8');
    rect(shade,x,y+8,128,120);
    for(let k=0;k<16;k++)rect('#846b551e',x,y+8*k,128,1);
    rect('#80766d',x+10,y+20,107,88);
    rect('#373d44',x+14,y+22,100,82);
    rect('#596471',x+16,y+24,96,79);
    const pane=ctx.createLinearGradient(0,y+26,0,y+99);
    pane.addColorStop(0,'#93adb8');pane.addColorStop(.59,'#567080');pane.addColorStop(.6,'#424f59');pane.addColorStop(1,'#283540');
    rect((row*3+col*7)%5===0?'#ffd894':pane,x+19,y+29,89,67);
    const drop=9+((row+3)*(col+1)*13)%47;
    if((row+col)%3!==2){
      rect('#d4cdbece',x+19,y+28,89,drop);
      for(let k=3;k<drop;k+=4)rect('#76695877',x+19,y+28+k,89,1);
    }
    rect('#253745',x+17,y+41,94,3);
    rect('#cccac3',x+16,y+40,94,2);
    rect('#1a1f24aa',x+57,y+26,6,72);
    rect('#bfc7c2',x+61,y+28,4,70);
    rect('#fff6dc',x+10,y+99,108,5);
    if((row+col)%3===0) {
      rect('#70767a',x+68,y+84,54,36);
      rect('#e4e0d9',x+68,y+80,54,34);
      rect('#7f9093',x+72,y+84,26,26);
      ctx.beginPath();ctx.arc(x+85,y+97,12,0,Math.PI*2);ctx.fillStyle='#384552';ctx.fill();
      for(let j=0;j<8;j++)rect('#c1cbc9',x+73,y+86+j*3,24,1);
      rect('#454543',x+103,y+89,5,4);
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

const stores=[
  ['早安豆漿','現磨豆漿','#bc3929'],['富發機車行','機車維修','#15538c'],
  ['阿嬤茶舖','現泡好茶','#087665'],['川味牛肉麵','紅燒牛肉','#97232d'],
  ['東區水果行','當季鮮果','#547029'],['德安藥局','健保藥局','#007e8a'],
  ['永春五金','水電材料','#594476'],['大碗滷肉飯','古早風味','#a4501b']
];
function shops(labels=stores) {
  const c=document.createElement('canvas');
  c.width=1024;c.height=128*stores.length;
  const ctx=c.getContext('2d');
  for(const [i,[name,,color]] of labels.entries()) {
    const y=i*128;
    ctx.fillStyle=color;
    ctx.fillRect(0,y,1024,128);
    ctx.fillStyle='#ffcb7d';
    for(const side of [0,1])for(const j of [0,1])
      ctx.fillRect(side?888:24,y+52+j*15,112,6);
    ctx.font='900 92px sans-serif'; ctx.fillStyle='#fff3cb';ctx.textAlign='center';
    ctx.fillText(name.split('').join('  '),512,y+97);
  }
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;
  return t;
}

// Shared shop interiors stay in a single batch even along a long commercial block.
function windows() {
  const c=document.createElement('canvas');
  c.width=384;c.height=256*stores.length;
  const ctx=c.getContext('2d');
  for(const [i,[,,color]] of stores.entries()) {
    const y=i*256;
    const rect=(x,v,w,h,ink)=>{ctx.fillStyle=ink;ctx.fillRect(x,y+v,w,h);};
    rect(0,0,384,256,'#233543');
    rect(6,6,372,238,i%2?'#405264':'#715142');
    rect(10,10,365,16,'#e8c395');
    rect(17,15,350,6,'#fff5cb');
    if(i===1||i===6) {
      for(const x of [49,126,203]) {
        ctx.beginPath();ctx.arc(x,95,32,0,Math.PI*2);ctx.strokeStyle='#182433';ctx.lineWidth=12;ctx.stroke();
        ctx.beginPath();ctx.arc(x,95,23,0,Math.PI*2);ctx.strokeStyle='#b8c9cd';ctx.lineWidth=4;ctx.stroke();
      }
    } else if(i===0||i===3||i===7) {
      for(const x of [45,123,201]) {
        rect(x-23,37,46,59,'#f6d698');rect(x-16,44,32,12,color);
        for(let k=0;k<4;k++)rect(x-14,62+k*7,26,3,'#974736');
        rect(x-26,134,52,21,'#d0b5a1');
      }
    } else for(let row=0;row<3;row++) {
      for(let k=0;k<14;k++) {
        const height=15+(k*17+row*3+i)%13;
        rect(14+k*16,72+row*36-height,13,height,[color,'#fbc068','#99b7ad','#ef8163','#ffffcf'][(k*3+row+i)%5]);
      }
      rect(8,72+row*36,234,5,'#c6b79a');
    }
    rect(9,159,236,79,color);rect(9,155,238,8,'#ffedba');
    rect(259,42,106,193,'#223746');rect(264,47,96,149,'#557381');
    rect(273,70,78,37,'#ffe4a2');
    ctx.textAlign='center';ctx.fillStyle='#702734';ctx.font='bold 22px sans-serif';ctx.fillText('營業中',312,y+97);
    rect(344,116,5,42,'#fff8ce');
    for(const x of [78,166,245])rect(x,0,6,249,'#182d39');
    for(const x of [36,87,264]) {
      ctx.fillStyle='#d9faff24';ctx.beginPath();ctx.moveTo(x,22);
      ctx.lineTo(x+28,22);ctx.lineTo(x+83,235);ctx.lineTo(x+55,235);ctx.fill();
    }
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  return t;
}

function blades(labels=stores) {
  const c=document.createElement('canvas');
  c.width=128*stores.length;c.height=512;
  const ctx=c.getContext('2d');
  labels.forEach(([,text,color],i)=>{
    ctx.fillStyle=color;ctx.fillRect(i*128,0,128,512);
    ctx.fillStyle='#fff4c6';ctx.font='900 96px sans-serif';ctx.textAlign='center';
    [...text].forEach((letter,j)=>ctx.fillText(letter,i*128+64,98+j*123));
  });
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function canopy() {
  const c=document.createElement('canvas');c.width=c.height=384;
  const ctx=c.getContext('2d');
  let seed=136;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  function branch(x,y,a,len,n) {
    const u=x+len*Math.cos(a),v=y+len*Math.sin(a);
    ctx.strokeStyle='#4e3e2e';ctx.lineWidth=n*1.3;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
    if(n>1) {
      for(const s of [-1,1,0])branch(u,v,a+s*(0.25+rand()*0.71),len*(0.54+rand()*0.26),n-1);
    } else {
      for(let i=0;i<62;i++) {
        const px=u+(rand()+rand()-1)*56,py=v+(rand()+rand()-1)*42;
        const light=Math.round(45+rand()*35+(218-py)*0.24);
        ctx.fillStyle='rgb('+Math.round(light*.66)+','+light+','+Math.round(light*.48)+')';
        ctx.beginPath();ctx.ellipse(px,py,3+rand()*6,1+rand()*3,rand()*3.14,0,Math.PI*2);ctx.fill();
      }
    }
  }
  for(const angle of [-2.57,-1.91,-1.52,-1.18,-0.56])branch(192,265,angle,64,4);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshLambertMaterial({map,alphaTest:0.38,side:T.DoubleSide,vertexColors:true});
}
function asphalt() {
  const size=256,bytes=new Uint8Array(size*size*4);
  let seed=421;
  for(let i=0;i<bytes.length;i+=4) {
    seed=(1664525*seed+1013904223)>>>0;
    const shade=165+(seed>>>26)+(seed>>>18&31);
    bytes.set([shade,shade,shade,255],i);
  }
  const map=new T.DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}
export function shopSigns(materials,region) {
  const labels=stores.map(row=>[...row]);
  if(region){
    labels[0][0]=region.name+'早餐';labels[1][0]=region.stops[0].name+'車行';
    labels[3][0]=region.name+region.snack;labels[3][1]=region.snack;
    labels[4][0]=region.name+'水果行';labels[6][0]=region.stops[2].name+'商店';
  }
  for(const [m,make] of [[materials.shop,shops],[materials.blade,blades]]){
    const old=m.map;m.map=make(labels);m.map.anisotropy=old.anisotropy;old.dispose();
  }
}

export function streetMaterials() {
  const face = map => new T.MeshLambertMaterial({ map, side:T.DoubleSide, vertexColors:true });
  const shop=face(shops());
  shop.map.anisotropy=4;
  shop.polygonOffset=true; shop.polygonOffsetFactor=-1; shop.polygonOffsetUnits=-1;
  const wall=face(facade());wall.map.anisotropy=4;
  wall.emissive.setHex(0xffffff);wall.emissiveMap=facade(true);
  const glow=new T.MeshBasicMaterial({color:0xffc46a,vertexColors:true,transparent:true,
    side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
  return { solid:face(null),wall,shop,display:face(windows()),blade:face(blades()),road:face(asphalt()),glow,leaves:canopy() };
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
  // Turn a ribbed stainless tank into one batch with the surrounding masonry.
  tank(p,h) {
    const n=12;
    const rim=(i,r)=>new T.Vector2(p.x+r*Math.cos(i*2*Math.PI/n),p.y+r*Math.sin(i*2*Math.PI/n));
    const profile=[[0,0.44],[0.22,0.44],[0.28,0.65],[0.42,0.65],[0.46,0.68],[0.50,0.65],
      [1.14,0.65],[1.18,0.68],[1.22,0.65],[1.76,0.65],[1.8,0.68],[1.84,0.65],[1.91,0.65],[2.04,0.25],[2.16,0.25],[2.17,0]];
    for(let i=0;i<n;i++)for(let j=1;j<profile.length;j++) {
      const [y0,r0]=profile[j-1],[y1,r1]=profile[j];
      this.quad(rim(i,r0),rim(i+1,r0),rim(i+1,r1),rim(i,r1),h+y0,h+y1,
        j===1?0x646969:r0!==r1?0xe3ede8:i%4===0?0xbacbd3:0x94a4aa);
    }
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
  const blade=new Batch(), asphalt=new Batch(), glow=new Batch(), display=new Batch(), leaves=new Batch();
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
      // Patches and storm drains sit below lane paint, with no collision bodies.
      for(let m=13;m<len-2;m+=29) {
        const edge=half-.47;
        strip(m,m+.87,edge,.21,.011,0x272e35);
        for(let k=0;k<8;k++)strip(m+.033+k*.107,m+.082+k*.107,edge,.19,.014,0x62666b);
        if(half<4||m%2)continue;
        const centre=at(m-2,half*.43);
        const circle=(i,r)=>at(m-2+Math.sin(i*Math.PI/10)*r,half*.43+Math.cos(i*Math.PI/10)*r);
        for(let i=0;i<20;i++){
          solid.quad(circle(i,.36),circle(i+1,.36),circle(i+1,.305),circle(i,.305),.011,.011,0x232832);
          solid.quad(circle(i,.305),circle(i+1,.305),centre,centre,.012,.012,0x52565c);
        }
        for(let j=-3;j<=3;j++)strip(m-2.16,m-1.84,half*.43+j*.062,.013,.014,0x32363e);
      }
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
      if(road.crossing) {
        const c=road.crossing;
        for(let j=-half+.55;j<half-.25;j+=1.08)strip(c-2.21,c+2.21,j,.328,.035,0xf3efe0);
        strip(c-3.54,c-3.21,half*.5,half*.5-.2,.032,0xffffff);
        strip(c+3.21,c+3.54,-half*.5,half*.5-.2,.032,0xffffff);
      } else if(crossing || (!signals.length && half>=5 && len>45)) {
        for(let j=-half+0.6;j<half-0.35;j+=1.1)strip(5,8.3,j,0.32,0.035,0xefece1);
        strip(9,9.35,0,half-0.2,0.03,0xffffff);
      }
    }
    if(half>=3) {
      if(half>=8)for(const side of [-1,1]) {
        for(let i=1;i<=2;i++)for(let m=2;m<len-3;m+=8)
          strip(m,m+3,side*i*half/3,0.075,0.023,0xf8f5e1);
      }
      for(const side of [-1,1])strip(0,len,side*(half-0.24),0.075,0.016,0xefede1);
      for(let m=0;m<len;m+=7)strip(m,Math.min(m+3,len),0,0.09,0.022,road.oneway?0xf7f3e0:0xffcf59);
    }
  }
  for(const block of blocks) {
    const ps=block.points.map(local), h=Math.max(4,block.height);
    if(ps.length<3)continue;
    if(T.ShapeUtils.isClockWise(ps))ps.reverse();
    const roof=new T.Color(0x9da9a8);
    const triangles=T.ShapeUtils.triangulateShape(ps,[]);
    for(const tri of triangles)
      for(const j of tri)solid.add(ps[j],h,0,0,roof);
    const seed=Math.abs(Math.floor(block.points[0].x*1e6));
    // A tank fits inside the largest roof triangle even on concave footprints.
    if(seed%3===0 && h<26 && ps[0].lengthSq()<145*145) {
      let radius=0.83, center;
      for(const tri of triangles) {
        const [a,b,c]=tri.map(i=>ps[i]);
        const u=b.distanceTo(c),v=a.distanceTo(c),w=a.distanceTo(b),s=(u+v+w)/2;
        const r=Math.sqrt(Math.max(0,(s-u)*(s-v)*(s-w)/s));
        if(r>radius) {
          radius=r;
          center=a.clone().multiplyScalar(u).addScaledVector(b,v).addScaledVector(c,w).divideScalar(2*s);
        }
      }
      if(center)solid.tank(center,h);
    }
    for(let i=0;i<ps.length;i++) {
      const a=ps[i],b=ps[(i+1)%ps.length], len=a.distanceTo(b);
      if(len<0.1)continue;
      wall.quad(a,b,b.clone(),a.clone(),3.8,h,[0xffffff,0xbad7dd,0xe9bc9f,0xc5c2b3,0xd4dbea,0xc49d91][seed%6],Math.max(.25,Math.round(len/(2.6+seed%4*.27))*.25),Math.max(.25,Math.round((h-3.8)/3.25)*.25));
      solid.quad(a,b,b.clone(),a.clone(),0,len>4 && len<65?2.65:3.8,0x394955);
      if(len>4 && len<65) {
        const n=(seed+i+Math.abs(Math.floor(block.points[0].z*1e6)))%stores.length;
        const low=1-(n+0.99)/stores.length, high=1-(n+0.01)/stores.length;
        const units=Math.max(1,Math.round(len/9));
        for(let k=0;k<units;k++) {
          const l=a.clone().lerp(b,k/units),r=a.clone().lerp(b,(k+1)/units);
          const index=(n+3*k)%stores.length;
          shop.quad(r,l,l.clone(),r.clone(),2.65,3.8,0xffffff,1,1-(index+.01)/stores.length,1-(index+.99)/stores.length);
        }
        // Projecting shop signs, awnings and concrete arcade columns.
        const out=new T.Vector2(b.y-a.y,a.x-b.x).normalize();
        const along=b.clone().sub(a).normalize();
        const near=a.lengthSq()<155*155;
        if(near) {
          solid.box(a,b,out.clone().multiplyScalar(0.96),2.52,2.65,stores[n][2]);
          if(len>6 && h>6.2) {
            const root=a.clone().addScaledVector(along,1.4), end=root.clone().addScaledVector(out,0.88);
            blade.quad(root,end,end.clone(),root.clone(),3.1,6.1,0xffffff,(n+0.99)/stores.length,1,0,(n+0.01)/stores.length);
          }
          if(len>5 && h>6 && a.lengthSq()<90*90 && (seed+i)%2===0) {
            // Condenser, fan grille, brackets and a drain on the first floor.
            const unit=(x,d)=>a.clone().addScaledVector(along,len-1.65+x).addScaledVector(out,d);
            solid.box(unit(0,0),unit(0.95,0),out.clone().multiplyScalar(0.43),4.1,4.74,0xe5decb);
            solid.quad(unit(0.06,0.44),unit(0.63,0.44),unit(0.63,0.44),unit(0.06,0.44),4.16,4.68,0x374856);
            for(let j=0;j<6;j++) {
              const y=4.18+j*0.09;
              solid.quad(unit(0.06,0.45),unit(0.63,0.45),unit(0.63,0.45),unit(0.06,0.45),y,y+0.024,0xcdd4d6);
            }
            for(const x of [0.1,0.8])solid.box(unit(x,0),unit(x+0.06,0),out.clone().multiplyScalar(0.47),4.03,4.10,0x595855);
            solid.box(unit(0.95,0.12),unit(1.02,0.12),out.clone().multiplyScalar(0.07),0.1,4.27,0xb0b6ac);
          }
          for(let floor=6.95;floor<Math.min(h,19);floor+=3.25) {
            const balcony=seed%3===1&&len>5&&len<26&&a.lengthSq()<100*100;
            solid.box(a,b,out.clone().multiplyScalar(balcony?.84:.27),floor,floor+.14,0xbeb6a8);
            if(!balcony)continue;
            const at=d=>a.clone().addScaledVector(along,d).addScaledVector(out,.8);
            for(const j of [.39,.68,1])solid.box(at(.16),at(len-.16),out.clone().multiplyScalar(.045),floor+j,floor+j+.048,0x46545a);
            for(let d=.16;d<len-.13;d+=1.19)solid.box(at(d),at(d+.05),out.clone().multiplyScalar(.05),floor+.14,floor+1.03,0x495557);
          }
        }
        for(let j=0;j<len;j+=3.8) {
          const u=a.clone().lerp(b,j/len),v=a.clone().lerp(b,Math.min(1,(j+0.24)/len));
          const normal=new T.Vector2(b.y-a.y,a.x-b.x).normalize().multiplyScalar(0.12);
          u.add(normal);v.add(normal);
          if(near) {
            solid.box(u,v,out.clone().multiplyScalar(0.57),0,2.56,0xc7bca6);
            const l=u.clone().addScaledVector(along,0.26),r=u.clone().addScaledVector(along,Math.min(len-j,3.68));
            if(len-j>0.7)display.quad(r,l,l.clone(),r.clone(),0.12,2.43,0xffffff,1,high,low);
            solid.box(l,r,out.clone().multiplyScalar(0.06),2.25,2.32,0xffdd98);
          }
        }
      }
    }
  }
  for(const tree of trees) {
    const p=local(tree);
    if(p.lengthSq()>235*235)continue;
    const a=p.clone().add(new T.Vector2(-0.12,-0.12)), b=a.clone().add(new T.Vector2(0.24,0));
    const h=6+Math.sin(tree.x*85417)*0.75;
    solid.box(a,b,new T.Vector2(0,0.24),0,h*0.53,0x604934);
    for(let j=0;j<3;j++) {
      const angle=j*Math.PI/3+tree.z*5028;
      const d=new T.Vector2(Math.cos(angle),Math.sin(angle)).multiplyScalar(h*0.61);
      const left=p.clone().sub(d),right=p.clone().add(d);
      leaves.quad(left,right,right.clone(),left.clone(),h*0.12,h*1.18,0xffffff);
    }
  }
  const group=new T.Group();
  for(const [batch,mat] of [[solid,materials.solid],[wall,materials.wall],[shop,materials.shop],[display,materials.display],[blade,materials.blade],[asphalt,materials.road],[glow,materials.glow]]) {
    if(batch.xyz.length) {
      const obj=batch.build(mat);
      obj.receiveShadow=mat!==materials.glow;
      obj.castShadow=mat===materials.wall||mat===materials.solid;
      group.add(obj);
    }
  }
  if(leaves.xyz.length) {
    const foliage=leaves.build(materials.leaves);foliage.castShadow=true;
    group.add(foliage);
  }
  return group;
}
