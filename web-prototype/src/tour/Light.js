import * as T from 'three';

const presets={
  sunset:[0x456da2,0xffaf7a,0xffcc8d,0xffecd9,1.55,2.32,0.26,24],
  day:[0x4f97cb,0xd2ecf6,0xfff6df,0xfffcf3,1.85,2.5,0.06,4],
  night:[0x08152b,0x455179,0x9cc4ec,0xabc5ee,0.68,0.48,0.85,80]
};

// The horizon follows the floating origin. Keep the bright disk just off the
// road axis at sunset, with a wider band of haze around the skyline.
export function installSky(scene,mesh,materials,select) {
  const hemi=new T.HemisphereLight(0xffffff,0xa59ca2);
  const sun=new T.DirectionalLight();
  const lamps=mesh.getObjectByProperty('isSpotLight',true);
  const uniforms={topSky:{value:new T.Color()},horizon:{value:new T.Color()},direction:{value:new T.Vector3()}};
  const sky=new T.Mesh(new T.SphereGeometry(365,32,18),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 topSky,horizon,direction;varying vec3 v;
    void main(){
      vec3 d=normalize(v);
      float h=max(0.,d.y);
      float b=clamp(dot(direction,d),0.,1.);
      vec3 color=mix(horizon,topSky,smoothstep(0.,.72,pow(h,.72)));
      color+=vec3(1.,.68,.34)*(.38*pow(b,38.)+.55*pow(b,600.)+smoothstep(.9996,.99975,b));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
  }));
  scene.fog=new T.Fog(0xffffff,70,282);
  scene.add(sun,hemi,sky);
  function apply(name) {
    const [top,horizon,direct,ambient,fill,power,glow,beam]=presets[name];
    sun.position.set(1,name==='day'?1.25:0.24,-0.29);
    sun.color.setHex(direct);sun.intensity=power;
    hemi.color.setHex(ambient);hemi.intensity=fill;
    uniforms.direction.value.copy(sun.position).normalize();
    if(name==='night')uniforms.direction.value.set(0,-1,0);
    uniforms.topSky.value.setHex(top);
    uniforms.horizon.value.setHex(horizon);
    scene.fog.color.setHex(horizon);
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
