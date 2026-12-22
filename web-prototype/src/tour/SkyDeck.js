import * as T from 'three';
import {burst,palette} from './Exposure.js';

const tau=Math.PI*2;
const basic=color=>new T.MeshBasicMaterial({color});
function city(scene) {
  let seed=789;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const image=document.createElement('canvas');image.width=256;image.height=512;
  const c=image.getContext('2d');
  c.fillStyle='#24334a';c.fillRect(0,0,256,512);
  for(let y=0;y<40;y++)for(let x=0;x<16;x++){
    c.fillStyle=rand()<.31?['#ffd49b','#f8f2d9','#86c4e1','#d0956c'][Math.floor(rand()*4)]:'#10243b';
    c.fillRect(x*16+1,y*12.8,13,9);
  }
  const tex=new T.CanvasTexture(image);tex.colorSpace=T.SRGBColorSpace;
  const cube=new T.BoxGeometry(),uv=cube.attributes.uv;
  for(let i=8;i<16;i++)uv.setXY(i,.003,.002);
  const batch=new T.InstancedMesh(cube,new T.MeshBasicMaterial({map:tex}),2700);
  const lanes=[],matrix=new T.Matrix4();
  let n=0;
  function tower(x,z,w,h,d) {
    matrix.makeScale(w,h,d);matrix.setPosition(x,h/2,z);batch.setMatrixAt(n,matrix);
    batch.setColorAt(n++,new T.Color().setScalar(.2+rand()*.85));
  }
  const river=z=>-340+230*Math.cos((z+300)/360);
  const water=new T.Mesh(new T.PlaneGeometry(6000,3500),basic(0x202948));
  water.rotation.x=-Math.PI/2;water.position.z=-1500;scene.add(water);
  function line(x,y,z,X,Y,Z,col) {
    const color=new T.Color(col);
    lanes.push(x,y,z,color.r,color.g,color.b,X,Y,Z,color.r,color.g,color.b);
  }
  for(let z=0;z>-2550;z-=66){
    for(let x=-2000;x<2000;x+=78){
      if(Math.abs(x-river(z))<119){
        for(let i=0;i<6;i++){
          const u=x+rand()*66,v=z+rand()*60;
          line(u,1,v,u+1+rand()*11,1,v,rand()<.23?0xf6936e:0x42688b);
        }
        continue;
      }
      const h=16+rand()**4*104+(rand()<.025?142:0);
      tower(x,z,40+rand()*19,h,34+rand()*17);
      if(h>86)tower(x,z,30,h+6,26);
      if(h>126)line(x-20,h,z,x+20,h,z,rand()<.5?0xff6958:0x53f6ff);
      if(z%198===0||x%156===-128){
        for(let d=0;d<55;d+=5+rand()*6){
          line(x+34,3,z+d-29,x+34,3,z+d-24,0xff865a);
          line(x+39,3,z+d-29,x+39,3,z+d-24,0xffe9a2);
        }
      }
    }
    for(const s of [-1,1]){
      const x=river(z)+s*102,v=river(z-66)+s*102;
      line(x,3,z,v,3,z-66,0xffc571);
      line(x+3,3,z,v+3,3,z-66,0xd37865);
    }
  }
  for(const z of [-580,-1150,-1640]){
    const x=river(z);
    for(let w=-6;w<=6;w+=2)line(x-154,13,z+w,x+154,13,z+w,0xffb664);
    for(let u=-84;u<84;u+=4){
      const arch=t=>14+45*(1-(t/84)**2);
      line(x+u,arch(u),z,x+u+4,arch(u+4),z,0xff6c57);
      line(x+u,13,z,x+u,arch(u),z,0xe46259);
    }
  }
  batch.count=n;scene.add(batch);
  const geo=new T.BufferGeometry(),buf=new T.InterleavedBuffer(new Float32Array(lanes),6);
  geo.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));
  geo.setAttribute('color',new T.InterleavedBufferAttribute(buf,3,3));
  scene.add(new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true})));
  for(let k=0;k<3;k++){
    const shape=new T.Shape();shape.moveTo(-5100,-50);
    for(let x=-5100;x<=5100;x+=48)shape.lineTo(x,255+100*k+95*Math.sin(x/370+k*17)+42*Math.cos(x/121)+rand()*56);
    shape.lineTo(5100,-50);
    const ridge=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color:[0x251c3c,0x45345a,0x855369][k],fog:false,side:T.DoubleSide}));
    ridge.position.z=-2530-k*260;scene.add(ridge);
  }
}

// Three independently timed particle shells. Their centres are projected
// through the same lens as the windows, including during the ascent.
function shell(scene,index) {
  const dots=144,trail=9,n=dots*trail;
  const geometry=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(n*3),3),rgb=new T.BufferAttribute(new Float32Array(n*3),3);
  geometry.setAttribute('position',pos);geometry.setAttribute('color',rgb);
  const tint=new T.Color(palette[index]);
  const mat=new T.PointsMaterial({vertexColors:true,size:3.65,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const points=new T.Points(geometry,mat);points.frustumCulled=false;scene.add(points);
  const velocities=Array.from({length:dots},(_,j)=>{
    const angle=tau*j*.618034,h=1-2*j/dots,r=Math.sqrt(1-h*h);
    return new T.Vector3(r*Math.cos(angle),h,r*Math.sin(angle)).multiplyScalar(j%5===0?61:122+17*Math.sin(j*135));
  });
  return (time,x,y,z,active)=>{
    const {phase}=burst(index,time);
    points.position.set(x,y,z);
    mat.opacity=(active?1:.60)*Math.min(1,(3.24-phase)*1.6);
    for(let j=0;j<dots;j++){
      const v=velocities[j];
      for(let s=0;s<trail;s++){
        const i=j*trail+s,t=Math.max(0,phase-s*.031),r=1-Math.exp(-t*1.8);
        const l=(1-s/trail)**1.4*(1+.23*Math.sin(j+time*11))*(j%6===0?1.7:1);
        pos.setXYZ(i,v.x*r,v.y*r-15*t*t,v.z*r);
        rgb.setXYZ(i,tint.r*l,tint.g*l,tint.b*l);
      }
    }
    pos.needsUpdate=rgb.needsUpdate=true;
    return points.position;
  };
}

export function skyDeck(){
  const scene=new T.Scene(),lens=new T.PerspectiveCamera(58,1,0.12,7000);
  scene.fog=new T.FogExp2(0x504771,.00063);
  const sky=new T.Mesh(new T.SphereGeometry(5600,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
      void main(){
        vec3 d=normalize(v);
        float a=smoothstep(0.,.39,d.y);
        vec3 c=mix(vec3(.86,.29,.19),vec3(.16,.08,.26),smoothstep(-.02,.19,d.y));
        c=mix(c,vec3(.013,.024,.096),a);
        float t=distance(d,normalize(vec3(.27,.11,-1.)));
        c+=vec3(1.,.47,.18)*(.45*exp(-8.*t)+1.-smoothstep(.026,.028,t));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  scene.add(sky);city(scene);
  const shells=[0,1,2].map(k=>shell(scene,k));
  const cabin=new T.Group();scene.add(cabin);
  function bar(w,h,d,color,x,y,z){
    const b=new T.Mesh(new T.BoxGeometry(w,h,d),basic(color));b.position.set(x,y,z);cabin.add(b);
  }
  for(const side of [-1,1]){
    bar(.09,6,.18,0x15152d,side*1.6,0,-2);
    bar(.016,6,.19,0xd59c78,side*1.568,0,-2);
  }
  bar(10,.062,.12,0x191932,0,-1.13,-1.77);
  bar(10,.009,.14,0xffce91,0,-1.1,-1.77);
  bar(10,.012,.1,0x635663,0,-1.25,-1.77);
  const v=new T.Vector3();
  return (renderer,aspect,progress,clock,next)=>{
    const y=10+376*progress*progress*(3-2*progress);
    lens.position.set(0,y,120);lens.aspect=aspect;lens.updateProjectionMatrix();
    lens.rotation.x=-.135*progress;
    lens.updateMatrixWorld();
    sky.position.copy(lens.position);cabin.position.copy(lens.position);
    const centres=shells.map((make,i)=>{
      const p=make(clock,(i-1)*Math.min(340,218*aspect),[449,532,428][i],-680,next===i);
      v.copy(p).project(lens);
      return {x:(1+v.x)/2,y:(1-v.y)/2};
    });
    renderer.render(scene,lens);
    return centres;
  };
}
