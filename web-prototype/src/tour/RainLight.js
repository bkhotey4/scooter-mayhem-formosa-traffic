import * as T from 'three';

// Half-resolution reflection from the matching camera below the road plane.
// Distort it with asphalt grain and broad damp patches in road UV space.
export function rainLight(renderer,material,ground) {
  const target=new T.WebGLRenderTarget(1,1);
  const mirror=new T.PerspectiveCamera(),dir=new T.Vector3(),size=new T.Vector2();
  const strength={value:0},screen={value:size},image={value:target.texture};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{wetness:strength,screen,mirrorTex:image});
    shader.fragmentShader='uniform sampler2D mirrorTex; uniform float wetness; uniform vec2 screen;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 st=gl_FragCoord.xy/screen;
      float fleck=texture2D(map,vMapUv*1.7).r;
      float patchiness=texture2D(map,vMapUv*0.026).r;
      float puddle=smoothstep(.51,.9,patchiness);
      vec2 jitter=vec2((fleck-.72)*.015,(fleck-.71)*(.16-.10*puddle));
      vec3 reflected=texture2D(mirrorTex,vec2(st.x,1.-st.y)+jitter).rgb;
      float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
      float weight=wetness*(.032+fresnel*(.085+.245*puddle))*(.34+.65*fleck);
      outgoingLight=mix(outgoingLight*(.86+.18*patchiness),reflected,weight);
      #include <opaque_fragment>
    `);
  };
  return (scene,camera,street,wet)=>{
    renderer.getDrawingBufferSize(size);
    strength.value=wet?1:0;
    if(!wet)return;
    const k=Math.min(0.47,820/size.x);
    target.setSize(Math.max(1,Math.round(size.x*k)),Math.max(1,Math.round(size.y*k)));
    mirror.copy(camera,false);
    mirror.position.y*=-1;
    camera.getWorldDirection(dir);dir.y*=-1;
    mirror.lookAt(dir.add(mirror.position));
    const road=street.children.find(o=>o.material===material);
    ground.visible=false;
    if(road)road.visible=false;
    renderer.setRenderTarget(target);
    renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    if(road)road.visible=true;
    ground.visible=true;
  };
}
