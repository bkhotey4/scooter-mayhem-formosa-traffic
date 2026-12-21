import * as T from 'three';
import {skyline} from './Xinyi.js';
import {rainLight} from './RainLight.js';

export function randomSequence(n){
  return ()=>((n=n*16807%2147483647)/2147483647);
}
export function texture(w,h,draw){
  const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;
  draw(sheet.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(sheet);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}
export function halo(){
  return texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [s,a] of [[0,1],[.07,.86],[.2,.38],[.49,.095],[1,0]])g.addColorStop(s,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}
export function batches(root){
  const stash=new Map(),dummy=new T.Object3D();
  const cube=new T.BoxGeometry(1,1,1);
  return {
    add(material,x,y,z,w,h,d,tint=0xffffff,yaw=0,shape=cube,roll=0){
      if(!stash.has(material))stash.set(material,new Map());
      const bucket=stash.get(material);
      if(!bucket.has(shape))bucket.set(shape,[]);
      dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,roll,'YXZ');dummy.scale.set(w,h,d);
      dummy.updateMatrix();bucket.get(shape).push([dummy.matrix.clone(),new T.Color(tint)]);
    },
    finish(){
      for(const [m,bucket] of stash)for(const [geo,rows] of bucket){
        const mesh=new T.InstancedMesh(geo,m,rows.length);
        rows.forEach(([mat,color],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,color);});
        mesh.computeBoundingSphere();root.add(mesh);
      }
      stash.clear();
    }
  };
}
function twilight(){
  return new T.Mesh(new T.SphereGeometry(3070,40,24),new T.ShaderMaterial({
    uniforms:{sun:{value:new T.Vector3(1,.16,.06).normalize()},fade:{value:0}},
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 ray; uniform vec3 sun;uniform float fade;
    float rand(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(rand(i),rand(i+vec2(1.,0.)),f.x),mix(rand(i+vec2(0.,1.)),rand(i+1.),f.x),f.y);
    }
    float haze(vec2 p){return n(p)*.5+n(p*2.2)*.25+n(p*4.6)*.145+n(p*9.)*.075+n(p*20.)*.03;}
    void main(){
      vec3 d=normalize(ray);float h=max(0.,d.y);float s=max(0.,dot(d,sun));
      vec3 peach=mix(vec3(1.,.68,.42),vec3(.98,.45,.42),smoothstep(.015,.25,h));
      vec3 dusk=mix(peach,vec3(.30,.195,.43),smoothstep(.14,.54,h));
      dusk=mix(dusk,vec3(.046,.115,.263),smoothstep(.48,.87,h));
      vec3 c=mix(dusk,mix(vec3(.7,.32,.48),vec3(.055,.105,.235),smoothstep(.005,.34,h)),fade);
      vec2 p=d.xz*vec2(1.7,.86)/(.13+h);
      float v=haze(p*2.+haze(p*3.));
      vec3 clouds=mix(vec3(1.,.66,.54),vec3(.255,.20,.37),smoothstep(.30,.71,v));
      c=mix(c,clouds*(1.-fade*.64),.73*smoothstep(.38,.59,v)*smoothstep(.03,.22,h));
      c+=vec3(1.,.58,.21)*(.4*pow(s,28.)+.55*pow(s,510.))*(1.-fade);
      c=mix(c,vec3(1.,.967,.8),smoothstep(.99924,.99939,s)*(1.-fade));
      float ridge=.015+.115*haze(d.xz*15.);
      c=mix(c,vec3(.46,.268,.39)*(1.-fade*.4),1.-smoothstep(ridge,ridge+.002,h));
      c+=.014*(rand(floor(gl_FragCoord.xy))-.5);
      gl_FragColor=vec4(pow(max(c,vec3(.001)),vec3(2.2)),1.);
      #include <colorspace_fragment>
    }`
  }));
}

function curtain(rand,i){
  const map=texture(512,1024,(c,w,h)=>{
    const nx=[16,11,19,13][i],ny=[32,24,36,25][i],dx=w/nx,dy=h/ny;
    const g=c.createLinearGradient(0,0,w,h);
    g.addColorStop(0,['#494569','#72546b','#44527a','#264d68'][i]);g.addColorStop(1,'#111a32');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let j=0;j<ny;j++){
      const occupied=rand()<.46;
      for(let k=0;k<nx;k++){
        c.fillStyle='#101830';c.fillRect(k*dx,j*dy,dx-1,dy*(i===1?.65:.85));
        const lit=rand()<(occupied?.49:.08);
        c.fillStyle=lit?(rand()<.65?'#ffcf8d':'#cdfaff'):(rand()<.6?'#394462':'#1b2741');
        c.globalAlpha=.25+rand()*.74;
        c.fillRect(k*dx+3,j*dy+2,dx-5,dy*(i===1?.44:.72));
        c.globalAlpha=1;
        c.fillStyle='#182339ab';c.fillRect(k*dx+dx*.5,j*dy,1,dy);
        if(lit){
          c.fillStyle='#2320347d';c.fillRect(k*dx+2,j*dy+rand()*dy*.3,dx-4,dy*.4);
        }
      }
    }
    c.fillStyle='#121829';c.fillRect(0,0,w,18);
    c.fillStyle=['#ffc399','#f87475','#63daef','#ece3b2'][i];c.fillRect(0,14,w,3);
    for(let j=0;j<6;j++){c.fillStyle='#17203288';c.fillRect(j*85,0,4,h);}
  });
  return new T.MeshBasicMaterial({map});
}
export function nightCity(renderer,roadMap){
  const world=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.045,3510);
  const sky=twilight(),tower=skyline(world),rand=randomSequence(9201);
  const ambient=new T.HemisphereLight(0xf0e7ff,0x604a6f,1.65);
  const rim=new T.DirectionalLight(0xffac62,4.55),face=new T.DirectionalLight(0x9bdbff,1.75);
  rim.position.set(5,3,-2);face.position.set(-3,4,5);
  const skylineRoot=new T.Group(),intro=new T.Group(),street=new T.Group();
  world.add(sky,ambient,rim,face,skylineRoot,intro,street);
  world.fog=new T.FogExp2(0x986180,.00148);
  const facades=[0,1,2,3].map(i=>curtain(rand,i));
  const lit=new T.MeshBasicMaterial(),solid=new T.MeshLambertMaterial();
  const b=batches(skylineRoot);
  for(let i=0;i<312;i++){
    let z=(rand()-.5)*2200;
    const x=130+rand()*1120,w=14+rand()*45;
    if(Math.abs(z)<94)z+=z<0?-96:96;
    const y=25+rand()**2*Math.min(187,x*.25),h=y+50;
    b.add(facades[i%4],x,y-h/2,z,w,h,w,0xffffff,rand()*.26);
    b.add(solid,x,y+1,z,w*.67,3,w*.71,0x374158);
    if(i%3===1){
      b.add(solid,x,y+6,z,.44,12,.44,0x222339);
      b.add(lit,x,y+12,z,.95,1,.95,0xff553d);
    }
  }
  b.finish();
  const road=new T.MeshLambertMaterial({map:roadMap,color:0x373546,side:T.DoubleSide});
  const surface=new T.Group(),pavement=new T.Mesh(new T.PlaneGeometry(190,25),road);
  pavement.rotation.x=-Math.PI/2;intro.add(pavement);world.add(surface);
  const mirror=rainLight(renderer,road,pavement);
  // Elevated bridge overlooking the city. Its railings break up the lights
  // reflected on the asphalt without putting a wall in front of the bike.
  const bridge=batches(intro);
  for(const s of [-1,1]){
    const z=s*7.1;
    bridge.add(solid,0,.28,z,162,.56,.42,0x536273);
    bridge.add(lit,0,.56,z,160,.045,.45,0xffbf68);
    for(const y of [.77,1.03])bridge.add(solid,0,y,z,165,.06,.085,0x556577);
    for(let x=-10;x<80;x+=2.3){
      bridge.add(solid,x,.79,z,.114,.55,.114,0x282738);
      bridge.add(lit,x,.42,z-s*.218,.38,.105,.017,0xff6446);
    }
    for(let x=-10;x<80;x+=5.8)bridge.add(solid,x,.012,s*3.5,2.6,.014,.125,0xffebd5);
    bridge.add(solid,0,.012,s*6.55,160,.014,.17,0xffb136);
  }
  for(let i=0;i<6;i++)bridge.add(solid,9+i*.48,.011,-1.9,.21,.012,8,0x9c98a5);
  bridge.finish();
  function render(title,now,wet,progress=0){
    intro.visible=title;street.visible=surface.visible=!title;
    const u=title?0:progress;
    const c=camera.position;
    sky.position.copy(c);
    sky.material.uniforms.sun.value.set(1,title?.132:.105,title?.037:-.19).normalize();
    sky.material.uniforms.fade.value=u*.86;
    skylineRoot.position.set(c.x,title?-37:-21,c.z);
    world.fog.density=title?.00113:.00284;
    world.fog.color.setHex(title?0xc68389:0x895876).lerp(new T.Color(0x393058),u);
    const aspect=camera.aspect;
    tower(null,now,'night',title?{
      x:aspect<1?820:880,y:-36,z:aspect<1?87:Math.min(506,aspect*195)
    }:{x:2335,y:-14,z:-28});

    mirror(world,camera,surface,wet);
    renderer.render(world,camera);
  }
  const uv=pavement.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*41,uv.getY(i)*5.5);
  return {world,camera,sky,road,street,surface,lit,solid,facades,render};
}
