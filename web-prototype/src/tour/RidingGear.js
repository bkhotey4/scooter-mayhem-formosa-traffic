import * as T from 'three';
import {box,part,paint,rod} from '../models/StreetArt.js';
import {bakePlain} from '../models/SidewalkModels.js';
import {flattenRigid} from '../models/Flatten.js';

const ink=paint(0x101a26,.74),webbing=paint(0x233039,.9),zip=paint(0x8e9eaa,.32,.76);
const bone=paint(0xffefc9),brass=paint(0xf9b84c,.34,.59);
const tape=new T.MeshStandardMaterial({color:0xffe9b8,emissive:0xffdb90,emissiveIntensity:.31,roughness:.42});
const lens=new T.MeshStandardMaterial({color:0x0b2438,metalness:.48,roughness:.16,emissive:0x071929});
const looks=[
  [0x136391,0x087158,0x153748,0x92dfca],
  [0xae334e,0xf5c590,0x774028,0xffc5a4],
  [0x148d87,0xe6f4ef,0x185063,0xacefea],
  [0x294671,0xffae23,0x15203b,0xffbb36]
];
function seam(g,material,width,...coordinates){
  const curve=new T.CatmullRomCurve3(coordinates.map(p=>new T.Vector3(...p)));
  return part(g,new T.TubeGeometry(curve,Math.max(6,3*coordinates.length),width,5,false),material);
}
// Elliptical cross sections in metres. Use a shared seam for a full loop,
// and open sections for the visor, trim and reflective paint.
function shell(g,material,sections,start=0,end=Math.PI*2,n=32){
  const full=end-start>=Math.PI*2-.00001,columns=full?n:n+1;
  const a=[],idx=[];
  sections.forEach(([y,rx,rz,z=0],i)=>{
    for(let j=0;j<columns;j++){
      const p=start+(end-start)*j/n;
      a.push(rx*Math.sin(p),y,rz*Math.cos(p)+z);
      if(i&&j<n){
        const u=(i-1)*columns+j,v=(i-1)*columns+(j+1)%columns;
        idx.push(u,v,u+columns,v,v+columns,u+columns);
      }
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(a,3));geo.setIndex(idx);
  geo.computeVertexNormals();return part(g,geo,material);
}
function headgear(head,hat,stripe,style){
  const g=new T.Group();head.add(g);g.name='crashHelmet';
  const shape=[
    [-.014,.079,.104,.045],[.002,.12,.137,.04],[.018,.141,.159,.042],
    [.049,.155,.168,.038],[.105,.16,.179,.027],[.157,.162,.178,.021],
    [.193,.155,.164,.016],[.226,.139,.148,.014],[.254,.115,.125,.013],
    [.276,.087,.096,.012],[.291,.05,.059,.012],[.298,.002,.002,.012]
  ];
  shell(g,hat,shape);
  const raised=shape.slice(3).map(([y,x,z,c])=>[y+.001,x+.0024,z+.0024,c]);
  for(const s of [-1,1]){
    const phi=Math.PI+s*.22;
    shell(g,style===3?ink:bone,raised,phi-.064,phi+.064,4);
    shell(g,ink,raised,phi+.079,phi+.118,2);
  }
  // Wraparound shield, beading, chin vents and two visor hinges.
  shell(g,ink,[[.049,.162,.181,.036],[.091,.166,.192,.029],[.173,.164,.19,.021],[.19,.158,.171,.018]],-1.64,1.64,26);
  shell(g,lens,[[.063,.163,.188,.033],[.094,.17,.196,.032],[.146,.169,.197,.026],[.173,.165,.19,.024]],-1.55,1.55,26);
  shell(g,paint(0x385568,.2,.32),[[.128,.171,.2,.028],[.146,.171,.2,.027],[.157,.17,.197,.026]],-1.31,1.31,26);
  shell(g,paint(0x80b3bb,.19,.48),[[.151,.17,.196,.026],[.156,.17,.196,.025]],-.95,1.07,22);
  shell(g,ink,[[-.017,.082,.107,.044],[.002,.124,.142,.041],[.012,.14,.156,.043]]);
  shell(g,ink,[[.058,.158,.178,.03],[.077,.162,.178,.029]],1.58,Math.PI*2-1.58,28);
  shell(g,stripe,[[.077,.162,.178,.029],[.087,.163,.18,.029]],1.58,Math.PI*2-1.58,28);
  for(const sign of [-1,1]){
    for(const [r,x,mat] of [[.036,.164,ink],[.025,.17,zip],[.016,.174,webbing],[.007,.177,brass]]){
      part(g,new T.CylinderGeometry(r,r,.009,16),mat,sign*x,.114,.044).rotation.z=Math.PI/2;
    }
    box(g,.064,.015,.014,ink,sign*.056,.207,-.137,.005).rotation.y=-sign*.37;
    box(g,.044,.012,.012,ink,sign*.037,.041,.201,.004).rotation.z=sign*.14;
    seam(g,ink,.006,[sign*.11,.216,.107],[sign*.091,.258,.067],[sign*.082,.277,.015]);
    box(g,.038,.014,.016,tape,sign*.113,.045,-.076,.005).rotation.y=-sign*.68;
  }
  box(g,.107,.036,.012,ink,0,.13,-.157,.008);
  for(const sign of [-1,1])box(g,.046,.009,.01,tape,sign*.021,.132,-.164,.003).rotation.z=-sign*.32;
  if(style===3){
    for(let i=-4;i<=4;i++){
      const p=Math.PI+i*.176;
      shell(g,i%2?bone:ink,[[.088,.163,.18,.029],[.108,.164,.183,.026]],p-.088,p+.088,3);
    }
  }
  bakePlain(g,[...g.children].filter(o=>o.material===tape||o.material===lens));
  flattenRigid(g);
}
function jacket(upper,cloth,bag,trim,id){
  const g=new T.Group();g.name='streetJacket';upper.add(g);
  shell(g,cloth,[
    [.003,.14,.105],[.024,.161,.128],[.069,.162,.13],[.083,.174,.143],
    [.11,.164,.129],[.138,.171,.135],[.17,.163,.126],[.255,.169,.129],
    [.34,.186,.14,.008],[.395,.198,.133,.014],[.424,.192,.122,.013],
    [.456,.131,.093,.018],[.473,.08,.064,.016]
  ]);
  shell(g,webbing,[[.007,.153,.118],[.025,.166,.132],[.058,.165,.134]]);
  shell(g,bag,[[.414,.154,.11,.005],[.456,.132,.113,.001],[.492,.109,.088,.02],[.515,.075,.064,.026]]);
  shell(g,ink,[[.472,.091,.085,.03],[.519,.082,.079,.03],[.566,.069,.073,.033]]);
  seam(g,ink,.006,[0,.06,.134],[0,.112,.138],[0,.255,.132],[0,.37,.15],[0,.463,.105]);
  box(g,.014,.036,.012,zip,0,.393,.154,.004);
  for(const s of [-1,1]){
    seam(g,bag,.005,[s*.166,.096,.022],[s*.146,.217,.067],[s*.159,.332,.08],[s*.168,.421,.056]);
    seam(g,webbing,.012,[s*.118,.125,.08],[s*.143,.376,.113],[s*.128,.45,.007],[s*.098,.371,-.123]);
    seam(g,trim,.007,[s*.165,.414,.069],[s*.114,.416,.112],[s*.048,.416,.135]);
    seam(g,ink,.006,[s*.137,.208,.081],[s*.125,.178,.102],[s*.096,.136,.116]);
    for(let k=0;k<3;k++)box(g,.014,.008,.008,trim,s*.121,.163+.009*k,.104);
  }
  // The rear bag is shallow enough to leave room for the second rider.
  const low=id===1;
  const satchel=new T.Group();g.add(satchel);
  satchel.position.set(low?.041:0,low?.206:.249,-.153);
  satchel.rotation.z=low?.126:0;
  const h=low?.179:.267;
  box(satchel,.251,h,.115,bag,0,0,0,.036);
  box(satchel,.229,h-.015,.049,bag,0,0,-.052,.019);
  box(satchel,.213,.093,.032,webbing,0,-h*.19,-.076,.015);
  box(satchel,.193,.013,.016,tape,0,-h*.16,-.094,.004);
  box(satchel,.196,.008,.009,ink,0,.023,-.083);
  box(satchel,.013,.029,.013,brass,.074,.015,-.093,.004);
  for(const s of [-1,1]){
    rod(satchel,[s*.098,-h*.42,-.067],[s*.098,h*.38,-.067],.007,ink);
    box(satchel,.032,.035,.011,zip,s*.097,-h*.25,-.088,.005);
  }
  if(id===2){
    for(const [w,y] of [[.05,.013],[.013,.05]])box(satchel,w,y,.011,bone,0,.07,-.081);
  }else if(id===3){
    for(let i=0;i<8;i++)for(let j=0;j<2;j++)box(satchel,.017,.017,.009,(i+j)%2?brass:ink,-.0595+i*.017,.062+j*.017,-.081);
  }else if(!low){
    for(const s of [-1,1])box(satchel,.081,.016,.011,trim,s*.036,.07,-.081).rotation.z=s*.34;
  }
  bakePlain(g,g.children.flatMap(o=>o.children.length?o.children:[o]).filter(o=>o.material===tape));
  flattenRigid(g);
}
// Keep the rig's original bone lengths. The arm solver scales each sleeve
// and the trouser legs by geometry.parameters.height every pose change.
function tailoring(o,cloth){
  const old=o.geometry,h=old.parameters.height,r=old.parameters.radiusTop;
  const profile=[[0,.91],[.13,1.06],[.31,1.09],[.47,1.03],[.63,1],[.69,1.055],[.75,.94],[.83,1.02],[.91,.935],[1,.89]];
  const geo=new T.LatheGeometry(profile.map(([t,m])=>new T.Vector2(m*r,(t-.5)*h)),13);
  geo.parameters.height=h;
  o.geometry=geo;o.material=cloth;
  if(o.userData.partType==='jacket'){
    const band=new T.Group();o.add(band);
    const wrist=r<.05;
    for(const [v,w,color] of wrist?[[.94,.12,ink],[.85,.037,webbing]]:[[.36,.08,webbing],[.301,.033,tape],[.422,.027,tape]]){
      const radius=r*(wrist?1.06:1.124);
      part(band,new T.CylinderGeometry(radius,radius,w*h,22),color,0,(v-.5)*h,0);
    }
    flattenRigid(band);
  }
}
function sneaker(o){
  const side=Math.sign(o.position.x);
  const boot=new T.Group();o.add(boot);
  // A contoured rubber sole and higher tongue keep the ankle inside the shoe.
  const sole=part(boot,new T.CylinderGeometry(1,1,.02,24),bone,0,-.036,.002);
  sole.scale.set(.071,1,.135);
  box(boot,.121,.02,.202,bone,0,-.036,0,.01);
  box(boot,.115,.072,.117,ink,0,.035,-.055,.031);
  box(boot,.075,.075,.096,webbing,0,.02,.009,.026).rotation.x=.28;
  for(let i=0;i<3;i++)box(boot,.074,.008,.01,bone,0,.058-.006*i,.006+.021*i,.003);
  for(let i=0;i<2;i++)box(boot,.009,.025,.014,webbing,side*.064,.004,.009+i*.022,.003).rotation.x=-.47;
  box(boot,.061,.016,.01,tape,0,.001,-.124,.004);
  bakePlain(boot,boot.children.filter(part=>part.material===tape));
}
export function ridingGear(rig,style=0){
  const upper=rig.getObjectByName('riderUpper'),head=rig.getObjectByName('riderHead');
  if(!head||!upper||upper.getObjectByName('streetJacket'))return;
  const [color,helmet,pocket,accent]=looks[style];
  const cloth=paint(color,.78),hat=paint(helmet,.23,.21),bag=paint(pocket,.78),stripe=paint(accent,.48);
  for(const o of [...head.children])o.visible=false;
  for(const o of [...upper.children,...rig.children]){
    const kind=o.userData.partType;
    if(o.userData.outfitOnly||['backpack','accent'].includes(kind))o.visible=false;
    if(kind==='jacket'){
      if(o.geometry.type==='CapsuleGeometry')o.visible=false;
      else if(o.geometry.type==='CylinderGeometry')tailoring(o,cloth);
      else o.material=cloth;
    }
    if(kind==='pants'&&o.geometry.type==='CylinderGeometry')tailoring(o,paint(0x243447,.82));
    if(kind==='sole')o.visible=false;
    if(kind==='shoes')sneaker(o);
  }
  headgear(head,hat,stripe,style);jacket(upper,cloth,bag,stripe,style);
}

// Rotating trim stays on the wheel axles. Fork sleeves, the caliper and
// the exhaust cover stay on the chassis, in the selected kit's coordinates.
export function runningGear(bike){
  const alloy=paint(0xb8c4cf,.23,.57),graphite=paint(0x38424b,.32,.44);
  const rings=['frontWheel','rearWheel'].map(name=>{
    const g=new T.Group();g.name='rimDetail';bike.getObjectByName(name).add(g);
    for(const side of [-1,1]){
      for(const [r,t,x,m] of [[.73,.016,.484,alloy],[.795,.009,.483,graphite],[.22,.025,.444,graphite]]){
        part(g,new T.TorusGeometry(r,t,6,40),m,side*x,0,0).rotation.y=Math.PI/2;
      }
      for(let i=0;i<5;i++){
        const a=i*Math.PI*.4,c=Math.cos(a),s=Math.sin(a);
        const arc=part(g,new T.TorusGeometry(.709,.015,5,8,.71),brass,side*.5,0,0);
        arc.rotation.set(a,Math.PI/2,0);
        part(g,new T.CylinderGeometry(.033,.033,.064,6),brass,side*.455,c*.175,s*.175).rotation.z=Math.PI/2;
      }
    }
    bakePlain(g);return g;
  });
  const deck=new T.Group(),fork=new T.Group(),shield=new T.Group();
  bike.add(deck,fork,shield);
  for(const s of [-1,1]){
    box(deck,.129,.027,.426,ink,s*.198,.372,.282,.013);
    for(let j=0;j<7;j++)box(deck,.112,.008,.015,graphite,s*.201,.386,.126+j*.052,.003);
    box(deck,.007,.016,.34,alloy,s*.263,.369,.275,.003);
    for(const [dy,r,h,m] of [[.076,.03,.17,graphite],[.157,.031,.018,alloy],[.018,.032,.021,ink]]){
      part(fork,new T.CylinderGeometry(r,r,h,14),m,s*.076,dy,-dy*.27).rotation.x=-.268;
    }
    for(const [x,r,h,m] of [[.086,.029,.061,graphite],[.122,.018,.014,alloy],[.132,.01,.011,brass]]){
      part(fork,new T.CylinderGeometry(r,r,h,8),m,s*x,0,0).rotation.z=Math.PI/2;
    }
    box(fork,.009,.044,.016,brass,s*.106,.099,-.029,.004).rotation.x=-.26;
  }
  box(fork,.046,.076,.045,paint(0xac3122),-.066,.065,-.068,.012).rotation.x=.47;
  seam(fork,ink,.005,[-.083,.071,-.073],[-.097,.194,-.127],[-.086,.274,-.122],[-.05,.36,-.092]);
  box(shield,.032,.087,.349,alloy,0,0,0,.015);
  box(shield,.022,.057,.216,graphite,.009,0,0,.011);
  for(let i=-2;i<=2;i++)box(shield,.009,.037,.015,ink,.02,0,.036*i,.004).rotation.x=-.35;
  for(const s of [-1,1])part(shield,new T.CylinderGeometry(.009,.009,.012,6),ink,.017,0,.139*s).rotation.z=Math.PI/2;
  shield.rotation.x=.14;
  for(const g of [fork,shield,deck])bakePlain(g);
  function fit(){
    const {wheels}=bike.userData.rideLayout;
    const {front,rear}=wheels;
    for(const [i,wheel] of [front,rear].entries())rings[i].scale.set(wheel.w,wheel.r,wheel.r);
    const stepThrough=front.r<=.25;
    fork.visible=deck.visible=shield.visible=stepThrough;
    if(stepThrough){
      deck.position.z=front.z-.7;
      fork.position.set(0,front.r,front.z);
      shield.position.set(.261,.302,rear.z-.055);
    }
  }
  fit();
  return fit;
}

// The lamp bracket follows the selected frame's actual lamp mount. Keep
// the controller's lens as the light source for braking and wet-road glow.
export function tailTrim(mesh){
  const anchor=mesh.getObjectByName('playerBrakeLamp'),assembly=new T.Group();
  assembly.name='tourRearLighting';mesh.add(assembly);
  const red=new T.MeshBasicMaterial({color:0xc3221a});
  const turns=[0,1].map(()=>new T.MeshBasicMaterial({color:0xb64816}));
  const chrome=paint(0x596b75,.23,.75);
  box(assembly,.291,.085,.049,ink,0,0,.004,.02);
  box(assembly,.256,.064,.041,paint(0x671725,.23,.34),0,0,-.021,.014);
  for(const [i,s] of [-1,1].entries()){
    seam(assembly,red,.008,[0,-.013,-.044],[s*.039,-.015,-.045],[s*.11,.012,-.042]);
    for(let j=0;j<5;j++)box(assembly,.013,.008,.009,red,s*(.012+j*.019),.013+.001*j,-.042,.002);
    rod(assembly,[s*.114,0,.02],[s*.195,-.01,0],.012,ink);
    const pod=new T.Group();pod.position.set(s*.203,-.008,-.004);pod.rotation.y=-s*.2;assembly.add(pod);
    box(pod,.079,.042,.052,ink,0,0,0,.018);
    for(let k=-1;k<=1;k++)box(pod,.017,.021,.009,turns[i],k*.02,0,-.024,.004);
    rod(assembly,[s*.083,-.027,.021],[s*.069,-.138,.016],.009,chrome);
    box(assembly,.016,.024,.029,chrome,s*.089,-.065,.017,.004);
  }
  box(assembly,.104,.023,.028,ink,0,-.061,-.005,.005);
  box(assembly,.059,.011,.013,tape,0,-.074,-.016);
  flattenRigid(assembly,[],{wholeBody:true});
  return (rider,t)=>{
    assembly.position.copy(anchor.position);
    assembly.position.z-=.024;
    red.color.setHex(anchor.material.emissiveIntensity>1?0xff6951:0xee2022);
    turns.forEach((mat,i)=>mat.color.setHex((i?1:-1)*rider.smoothedSteer<-.33&&t%.72<.38?0xffc43d:0x97400b));
  };
}
