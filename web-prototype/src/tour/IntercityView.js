import * as T from 'three';
import {trainset} from './Trainsets.js';
import {box,part,paint,rod} from '../models/StreetArt.js';
import {flattenRigid} from '../models/Flatten.js';

function ferry(){
  const g=new T.Group(),white=paint(0xfff5db),blue=paint(0x11608c),dark=paint(0x173849),orange=paint(0xf5582e);
  // The bow flares outward from the submerged keel.
  const sections=[[-13,3.7],[-7,4],[6,4],[10,3.25],[13,1.65],[15,.04]];
  for(const side of [-1,1]){
    const rows=[[-1,0.62,blue],[.7,.9,blue],[1.03,.93,orange],[2.74,1,white]];
    for(let i=1;i<rows.length;i++){
      const pts=[],tri=[];
      for(const [x,w] of sections){
        for(const [y,f] of [rows[i-1],rows[i]])pts.push(x*f,y,w*f*side);
        const n=pts.length/3;
        if(n>2)tri.push(n-4,n-3,n-1,n-4,n-1,n-2);
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(tri);geo.computeVertexNormals();
      const material=rows[i][2].clone();material.side=T.DoubleSide;
      part(g,geo,material);
    }
    for(let i=-11;i<=8;i+=1.8)rod(g,[i,2.7,3.72*side],[i,3.65,3.72*side],.05,white);
    rod(g,[-11,3.65,3.72*side],[8.8,3.65,3.72*side],.07,white);
    for(let i=-7;i<=7;i+=2)box(g,1.44,1,.08,dark,i,4.6,side*3.35);
    for(const x of [-9,0,8])part(g,new T.TorusGeometry(.48,.14,6,18),orange,x,2.14,side*4);
    for(const x of [-5,-1,3])box(g,3,.92,1.15,orange,x,6.18,side*2.67,.36);
  }
  box(g,21.4,.14,7.67,white,-2.05,2.72,0);
  const deck=new T.Shape();
  for(const [x,w] of sections)deck.lineTo(x,w);
  for(const [x,w] of [...sections].reverse())deck.lineTo(x,-w);
  part(g,new T.ShapeGeometry(deck),white,0,2.74,0).rotation.x=-Math.PI/2;
  box(g,17,2.96,6.65,white,0,4.16,0,.35);
  box(g,7.9,2.65,5.4,white,3.1,6.55,0,.24);
  box(g,7.98,1,5.45,dark,3.1,6.92,0,.15);
  box(g,8.5,.29,6,blue,3.1,7.97,0);
  box(g,2.6,3,3.7,blue,-5.7,7,0,.24);
  box(g,2.68,.65,3.75,orange,-5.7,7.7,0);
  rod(g,[2,8,0],[2,11.4,0],.12,white);
  rod(g,[2,9.5,-1.45],[2,9.5,1.45],.1,white);
  flattenRigid(g,[],{wholeBody:true});
  return g;
}

function landscape(scene){
  const uniforms={clock:{value:0},sunColor:{value:new T.Color()},skyTop:{value:new T.Color()},
    horizon:{value:new T.Color()},sunDir:{value:new T.Vector3(-.72,.17,-1).normalize()}};
  const vertexShader=`varying vec3 p;
    void main(){vec4 pos=modelMatrix*vec4(position,1.);p=pos.xyz;
      gl_Position=projectionMatrix*viewMatrix*pos;}`;
  const shared=`varying vec3 p;
    uniform vec3 sunColor,skyTop,horizon,sunDir;
    uniform float clock;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
                 mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);
    }`;
  const sky=new T.Mesh(new T.SphereGeometry(350,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,vertexShader,
    fragmentShader:shared+`
    void main(){
      vec3 d=normalize(p-cameraPosition);
      float q=length(d-sunDir);
      float height=max(0.,d.y);
      vec2 uv=d.xz/max(.06,height)*vec2(.8,2.5);
      float clouds=noise(uv)*.65+noise(uv*2.6)*.26+noise(uv*6.)*.09;
      vec3 col=mix(horizon,skyTop,smoothstep(.0,.46,height));
      col=mix(col,horizon,.55*smoothstep(.46,.72,clouds)*smoothstep(.06,.26,height));
      col+=sunColor*(.42*exp(-q*6.)+1.85*(1.-smoothstep(.036,.04,q)));
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  scene.add(sky);
  const waves=new T.ShaderMaterial({vertexShader,uniforms,fragmentShader:shared+`
    void main(){
      vec3 d=normalize(p-cameraPosition);
      vec2 uv=vec2(p.x*.56+clock*1.8,p.z*2.7+clock*.65);
      float ridge=noise(uv)*.62+noise(uv*2.7)*.26+noise(uv*6.)*.12;
      float glint=max(0.,1.-abs(d.x-sunDir.x)*4.8);
      float haze=1.-exp(-length(p-cameraPosition)*.009);
      vec3 col=mix(skyTop*.46,horizon*.6,.1+ridge*.35);
      col+=sunColor*(.18*glint+(glint+.055)*smoothstep(.59,.82,ridge)*1.4);
      gl_FragColor=vec4(mix(col,horizon,haze*.6),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  function colors(light,t){
    const night=light==='night',day=light==='day';
    uniforms.clock.value=t*10;
    uniforms.skyTop.value.setHex(night?0x071833:day?0x338ed5:0x466f98);
    uniforms.horizon.value.setHex(night?0x515c83:day?0xe0f1ff:0xffc493);
    uniforms.sunColor.value.setHex(night?0x98b3d2:day?0xfff6e5:0xffc684);
    scene.fog.color.copy(uniforms.horizon.value);
  }
  return {waves,colors};
}

function ridges(group){
  for(let layer=0;layer<4;layer++){
    const v=[],indices=[];
    for(let i=0;i<=310;i++){
      const x=i*3-520,w=x+layer*91;
      const y=8+layer*6+Math.sin(w*.04)*5+Math.cos(w*.115)*2.3+Math.sin(w*.009)*9+Math.sin(i*4)*1.2;
      const z=-78-layer*43+Math.sin(w*.067)*6;
      v.push(x,-16,z+7,x,y,z);
      const k=i*2;
      if(i)indices.push(k-2,k,k-1,k-1,k,k+1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(indices);geo.computeVertexNormals();
    part(group,geo,paint([0x344e44,0x375263,0x3d535c,0x575870][layer]));
  }
}

export function intercityView(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.15,480);
  const sky=new T.Color(0xffdbc0);
  scene.background=sky;scene.fog=new T.FogExp2(sky,.0066);
  const sun=new T.DirectionalLight(0xffdab0,2.2);sun.position.set(54,38,16);
  const ambient=new T.HemisphereLight(0xffefe5,0x7f8eaf,1.9);
  scene.add(sun,ambient);
  const scenery=landscape(scene);
  const sea=new T.Group(),land=new T.Group(),hills=new T.Group(),rails=new T.Group(),waves=new T.Group();
  scene.add(sea,land,hills);
  const pale=paint(0xe9e1c8),concrete=paint(0x908c86),metal=paint(0x34414b);
  const water=scenery.waves;
  box(sea,800,.6,600,water,0,-.28,0);
  const foam=paint(0xade4e0);
  for(let i=0;i<125;i++){
    box(waves,1.8+i%8,.055,.27,foam,i*23%160-80,.046,i*37%115-60);
  }
  flattenRigid(waves,[],{wholeBody:true});sea.add(waves);
  for(const side of [-1,1])for(let j=0;j<4;j++){
    const wake=box(sea,23-j*2,.065,.52-j*.07,foam,-13-j*2,.115,side*(5.45+j*.5));
    wake.rotation.y=side*.17;
  }
  ridges(hills);
  box(land,900,.5,420,paint(0x7c9a52),0,-8,0);
  for(let i=0;i<94;i++){
    const x=i*41%290-145,z=-17-i*17%67;
    box(rails,19,.15,14,paint([0x849557,0xb3ae51,0x78a682,0x9eab5a][i%4]),x,-7.67,z);
    if(i%3){
      box(rails,.27,3,.27,paint(0x4d413a),x,-6.1,z);
      for(let j=0;j<3;j++)part(rails,new T.IcosahedronGeometry(1.58+j*.22),paint([0x36673c,0x416c42,0x55743c][j]),x+j-1,-4+(j%2),z);
    }else{
      box(rails,5.5,5,4,pale,x,-5.14,z);
      box(rails,6,.52,4.6,paint(i%2?0x256f83:0xa24e43),x,-2.57,z);
      for(let k=-1;k<=1;k++)box(rails,1,1.5,.08,metal,x+k*1.5,-4,z+2);
    }
  }
  box(land,370,.99,5.25,concrete,0,-.81,0);
  for(const side of [-1,1])box(land,370,.34,.15,metal,0,-.17,.79*side);
  for(let x=-144;x<144;x+=18){
    box(rails,2,7,2,concrete,x,-4.4,0);
    box(rails,3,1.5,4.6,concrete,x,-1.84,0);
    box(rails,.18,6,.18,metal,x,2.68,-2.35);
    box(rails,.13,.13,3.1,metal,x,5,-1.05);
  }
  for(let x=-144;x<144;x+=2){
    box(rails,.08,.87,.08,metal,x,-.01,2.35);
    box(rails,.22,.16,2.48,concrete,x,-.16,0);
  }
  for(const y of [.03,.46])box(land,370,.07,.07,metal,0,y,2.35);
  for(const y of [4.13,4.99])box(land,370,.028,.028,metal,0,y,0);
  flattenRigid(rails,[],{wholeBody:true});land.add(rails);
  const models=new Map();
  return (renderer,mode,progress,aspect,light='sunset')=>{
    scenery.colors(light,progress);
    sun.intensity=light==='night'?.44:2.2;
    ambient.intensity=light==='night'?.75:1.9;
    if(!models.has(mode)){
      const model=mode==='渡輪'?ferry():trainset(true,mode==='高鐵');
      models.set(mode,model);scene.add(model);
    }
    const boat=mode==='渡輪';
    for(const [key,o] of models)o.visible=key===mode;
    const model=models.get(mode);
    const u=progress*progress*(3-2*progress);
    const zoom=Math.max(1,Math.min(2.25,1.18/aspect));
    sea.visible=boat;land.visible=!boat;
    hills.position.set(36-72*u,boat?-4:-7,0);
    rails.position.x=72-144*u;waves.position.x=30-60*u;
    model.rotation.z=boat?Math.sin(progress*21)*.018:0;
    model.position.y=boat?.12*Math.cos(progress*21):0;
    camera.aspect=aspect;camera.updateProjectionMatrix();
    const focus=mode==='高鐵'?10:0;
    camera.position.set(focus+zoom*(24-14*u),zoom*(boat?12:6),zoom*(boat?32:26));
    camera.lookAt(focus,boat?3.4:1.4,0);
    renderer.render(scene,camera);
  };
}
