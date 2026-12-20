import * as T from 'three';

const presets={
  sunset:[0x235a91,0xffc69b,0xffc381,0xc6dbff,1.32,3.8,0.48,42],
  day:[0x4f97cb,0xd2ecf6,0xfff6df,0xfffcf3,1.85,2.5,0.06,4],
  night:[0x08152b,0x455179,0x9cc4ec,0xabc5ee,0.68,0.48,0.85,80]
};

// The horizon follows the floating origin. Keep the bright disk just off the
// road axis at sunset, with a wider band of haze around the skyline.
export function installSky(scene,mesh,materials,select) {
  const hemi=new T.HemisphereLight(0xffffff,0xa79589);
  const sun=new T.DirectionalLight();
  const lamps=mesh.getObjectByProperty('isSpotLight',true);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:245});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-0.00035;sun.shadow.normalBias=0.055;
  const uniforms={topSky:{value:new T.Color()},horizon:{value:new T.Color()},direction:{value:new T.Vector3()},warmth:{value:1}};
  const sky=new T.Mesh(new T.SphereGeometry(2140,32,24),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 topSky,horizon,direction; uniform float warmth; varying vec3 v;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 a=floor(p),b=fract(p); b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);
    }
    float wisps(vec2 p){
      return noise(p)*.51+noise(p*2.13)*.27+noise(p*4.47)*.14+noise(p*10.2)*.08;
    }
    void main(){
      vec3 d=normalize(v);
      float h=max(0.,d.y);
      float b=clamp(dot(direction,d),0.,1.);
      vec3 color=mix(horizon,topSky,smoothstep(0.,.76,pow(h,.64)));
      vec2 p=d.xz*vec2(1.8,1.13)/(h+.08);
      float cloud=wisps(p+wisps(p*1.5));
      vec3 lit=mix(topSky*.58+horizon*.2,horizon*1.14,smoothstep(.32,.69,cloud));
      color=mix(color,lit,smoothstep(.4,.68,cloud)*smoothstep(.01,.15,h)*.77);
      color+=vec3(1.,.49,.16)*warmth*(.53*pow(b,20.)+1.12*pow(b,320.));
      color+=vec3(1.,.94,.73)*smoothstep(.9997,.99988,b)*2.;
      vec2 ridge=d.xz*vec2(13.,18.);
      float farLine=.034+.085*wisps(ridge);
      float nearLine=.005+.06*wisps(ridge*1.7+8.);
      vec3 haze=mix(horizon,topSky,.42);
      color=mix(color,haze*.78,1.-smoothstep(farLine-.003,farLine,h));
      color=mix(color,haze*.53,1.-smoothstep(nearLine-.002,nearLine,h));
      color=mix(color,horizon*.72,1.-smoothstep(.0,.055,h));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
  }));
  scene.fog=new T.Fog(0xffffff,48,345);
  scene.add(sun,hemi,sky);
  function apply(name) {
    const [top,horizon,direct,ambient,fill,power,glow,beam]=presets[name];
    sun.position.set(1,name==='day'?1.25:0.32,0.33).normalize().multiplyScalar(110);
    sun.color.setHex(direct);sun.intensity=power;
    hemi.color.setHex(ambient);hemi.intensity=fill;
    uniforms.direction.value.copy(sun.position).normalize();
    uniforms.warmth.value=name==='sunset'?1:0.2;
    if(name==='sunset')uniforms.direction.value.set(1,0.155,0.132).normalize();
    if(name==='night')uniforms.direction.value.set(0,-1,0);
    uniforms.topSky.value.setHex(top);
    uniforms.horizon.value.setHex(horizon);
    scene.fog.color.setHex(name==='sunset'?0xd3a893:horizon);
    if(lamps)lamps.intensity=beam;
    for(const m of [materials.shop,materials.blade,materials.display]) {
      m.emissive.setHex(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=glow;
    }
    materials.wall.emissiveIntensity=glow;
    materials.glow.opacity=glow*0.6;
  }
  apply('sunset');
  select.onchange=()=>{apply(select.value);select.blur();};
}
