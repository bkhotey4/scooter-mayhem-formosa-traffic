import * as T from 'three';
import { paint, part, box, rod } from '../models/StreetArt.js';
import { bakePlain } from '../models/SidewalkModels.js';
import { createShiba } from '../models/PeopleModels.js';

const unit=new T.SphereGeometry(1,16,12);
const ink=paint(0x231d22),gold=paint(0xe5b363,0.29,0.45),ivory=paint(0xfff1dd);
const group=(parent,x,y,z)=>{
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
};
function oval(g,m,x,y,z,a,b,c,tilt=0) {
  const o=part(g,unit,m,x,y,z);o.scale.set(a,b,c);o.rotation.z=tilt;return o;
}
function seam(g,m,r,...points){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return part(g,new T.TubeGeometry(curve,10,r,6,false),m);
}

// Elliptical sections listed from bottom to top. Offset the centre in z to
// define a jaw, arch of the foot or bent elbow without separate joint balls.
function shape(g,m,rows,pleat=0) {
  const pos=[],idx=[],n=28;
  rows.forEach(([y,w,d,z=0],j)=>{
    for(let i=0;i<n;i++){
      const angle=i*2*Math.PI/n,k=1+pleat*Math.cos(angle*7+j*0.13);
      pos.push(k*w*Math.sin(angle),y,z+k*d*Math.cos(angle));
      if(!j)continue;
      const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
      idx.push(a,b,b+n,a,b+n,a+n);
    }
  });
  for(let i=1,end=(rows.length-1)*n;i<n-1;i++)idx.push(0,i+1,i,end,end+i,end+i+1);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
  return part(g,geo,m);
}

function face(p,id,skin) {
  const h=group(p,0,1.565,0.014),older=id<2;
  const hair=paint([0x52403a,0xa8a499,0x221e22,0x36232a][id],0.8);
  const strand=paint([0x847268,0xd5cfc0,0x403537,0x593739][id]);
  const lip=paint(id===3?0xaf5050:0x94594a);
  shape(h,skin,[[-.119,.026,.036,.043],[-.107,.049,.063,.026],[-.078,.073,.078,.014],
    [-.039,.089,.094,.006],[-.016,.096,.101,.003],[.012,.094,.1],[.056,.093,.098,-.002],
    [.092,.078,.083,-.006],[.119,.046,.052,-.01],[.127,.015,.017,-.011]]);
  const eyes=group(h,0,.002,0);
  for(const s of [-1,1]) {
    oval(h,skin,s*.092,-.019,0,.014,.03,.018);
    if(id===0||id===3)oval(h,gold,s*.098,-.048,.012,.007,.01,.007);
    const eye=group(eyes,s*.036,0,.093);
    eye.rotation.y=s*.34;
    oval(eye,ivory,0,0,0,.018,.007,.005);
    oval(eye,paint(0x55332a),0,0,.004,.008,.007,.003);
    oval(eye,ink,0,0,.006,.005,.006,.002);
    oval(eye,ivory,-.002,.003,.008,.002,.002,.001);
    seam(eye,ink,.0019,[-.019,0,0],[0,.007,.005],[.019,.001,0]);
    seam(h,id===1?strand:hair,.0034,[s*.018,.024,.099],[s*.04,.029,.092],[s*.062,.023,.074]);
    if(older) {
      seam(h,paint(0xbf836a),.001,[s*.022,-.012,.103],[s*.039,-.016,.098],[s*.056,-.01,.088]);
      const rim=part(h,new T.TorusGeometry(.029,.0026,6,32),id===0?gold:ink,s*.037,-.004,.109);
      rim.scale.y=.83;rim.rotation.y=s*.14;
      rod(h,[s*.065,.001,.105],[s*.099,.006,.001],.002,ink);
    }
  }
  if(older)rod(h,[-.009,0,.114],[.009,0,.114],.002,ink);
  oval(h,skin,0,-.017,.102,.011,.025,.011).rotation.x=-.23;
  oval(h,skin,0,-.035,.11,.014,.009,.01);
  seam(h,lip,.0035,[-.027,-.058,.092],[0,-.064,.097],[.027,-.058,.092]);
  oval(h,lip,0,-.068,.094,.015,.003,.003);
  oval(h,hair,0,.042,-.039,.103,.102,.09);
  if(id===0) {
    oval(h,hair,0,.107,-.111,.074,.065,.073);
    for(let i=0;i<15;i++) {
      const a=i*2*Math.PI/15;
      oval(h,i%3?hair:strand,.075*Math.sin(a),.072+.027*Math.cos(a),.081*Math.cos(a)-.016,.034,.047,.039,-Math.sin(a)*.48);
    }
  } else if(id===1) {
    oval(h,paint(0x564b40),0,.093,-.002,.117,.063,.134);
    oval(h,paint(0x423b34),0,.064,.084,.096,.009,.079);
    seam(h,paint(0x9e8973),.002,[0,.091,-.13],[0,.157,0],[0,.078,.129]);
    for(const s of [-1,1])oval(h,hair,s*.014,-.049,.1,.021,.006,.006,-s*.21);
  } else {
    if(id===3) {
      oval(h,hair,0,-.054,-.086,.117,.188,.071);
      for(const s of [-1,1]){
        oval(h,hair,s*.099,-.057,-.006,.024,.16,.06,s*.06);
        seam(h,strand,.003,[s*.088,.064,.049],[s*.096,-.032,.053],[s*.1,-.18,.031]);
      }
    }
    for(let i=0;i<7;i++) {
      const s=i<2?-1:1;
      oval(h,i===4?strand:hair,s*(.03+Math.abs(i-2)*.011),.09+Math.abs(i-3)*.005,.064-i*.008,
        .06,.026,.045,-s*.58);
    }
  }
  bakePlain(eyes);bakePlain(h,[eyes]);
  return {head:h,eyes};
}

function outfit(p,id,skin,cloth,pants) {
  const trim=paint([0xf9c6a3,0xb7905e,0x293850,0xca673b][id]);
  shape(p,skin,[[1.36,.069,.061],[1.48,.05,.05,.01]]);
  shape(p,pants,[[.78,.144,.097],[.862,.173,.119],[.99,.15,.106]]);
  if(id===0)shape(p,pants,[[.5,.242,.192],[.52,.24,.19],[.84,.19,.135],[.95,.153,.118]],.044);
  shape(p,cloth,[[.902,.172,.132],[.918,.18,.135],[.95,.169,.128],[.968,.173,.13],[1.01,.161,.121],
    [1.07,.155,.12],[1.21,.18,.136,.007],[1.3,.19,.129],[1.35,.197,.107],[1.39,.159,.084],[1.42,.066,.065]],.016);
  shape(p,trim,[[1.377,.116,.093],[1.401,.098,.085],[1.433,.073,.072]],.015);
  if(id!==2){
    seam(p,trim,.003,[0,.91,.137],[0,1.07,.124],[0,1.225,.147],[0,1.39,.084]);
    for(let j=0;j<5;j++)oval(p,gold,.011,.964+.086*j,[.131,.123,.135,.144,.13][j],.006,.006,.004);
  }
  if(id===0)for(let j=0;j<10;j++){
    const x=(j%2?1:-1)*(j%4<2?.073:.117),y=.98+.079*Math.floor(j/2);
    const flower=group(p,x,y,(j<4?.127:.143)*Math.sqrt(1-(x/.174)**2)+.004);
    flower.rotation.y=x*5;
    for(let k=0;k<5;k++){
      const a=k*1.257;
      oval(flower,trim,.012*Math.sin(a),.012*Math.cos(a),0,.005,.01,.003,-a);
    }
    oval(flower,gold,0,0,.003,.006,.006,.004);
  }
  if(id===3||id===1){
    for(const s of [-1,1])seam(p,ink,.008,[s*.084,1.41,.032],[s*.12,1.32,.107],[s*.098,1.117,.167]);
  }
  if(id===2) {
    for(const s of [-1,1])seam(p,trim,.012,[s*.132,1.367,.073],[s*.137,1.28,.099],[s*.135,1.12,.086]);
    box(p,.105,.09,.014,paint(0x586877),.074,1.204,.132,.006).rotation.y=.25;
  }
}

function limbs(p,id,s,skin,cloth,pants) {
  const leg=group(p,s*.09,.854,0),arm=group(p,s*.201,1.334,0);
  shape(leg,id===0?skin:pants,[[-.776,.044,.049],[-.74,.055,.06],[-.715,.053,.057],[-.57,.068,.071,-.012],
    [-.45,.059,.065],[-.407,.067,.068,.013],[-.38,.065,.068,.01],[-.198,.08,.083],[.038,.08,.09]],.012);
  leg.rotation.y=s*.1;
  shape(leg,ink,[[-.853,.054,.137,.049],[-.834,.06,.141,.049],[-.821,.058,.136,.048]]);
  shape(leg,id===2?paint(0x284e85):paint(0x52443f),[[-.825,.059,.134,.049],[-.794,.06,.126,.041],[-.76,.058,.085,.003],[-.739,.052,.06,-.003]]);
  for(let k=0;k<3;k++)rod(leg,[-.037,-.781+k*.008,.115-k*.015],[.037,-.781+k*.008,.115-k*.015],.003,ivory);
  shape(arm,cloth,[[-.292,.051,.054],[-.277,.059,.065],[-.25,.057,.062],[-.228,.061,.065],
    [-.113,.067,.071],[-.02,.068,.075],[.028,.054,.055],[.046,.026,.033]],.02);
  const elbow=group(arm,0,-.275,0);
  shape(elbow,id===1?cloth:skin,[[-.262,.031,.031],[-.232,.032,.036],[-.11,.047,.048],[-.055,.048,.049],[.02,.041,.045]]);
  elbow.rotation.x=id===0&&s>0?-1.62:id===1?-.97:-.19;
  oval(elbow,skin,0,-.285,0,.031,.055,.041);
  oval(elbow,skin,-s*.024,-.288,.028,.015,.035,.016,-s*.24);
  for(let i=0;i<4;i++)oval(elbow,skin,0,-.336+Math.abs(i-1.5)*.008,.029-i*.019,.014,.034,.011);
  arm.rotation.z=s*.055;
  return {arm,leg,elbow};
}

function props(p,id) {
  if(id===0) {
    const parasol=group(p,.217,1.065,.287);
    parasol.rotation.x=-.21;
    rod(parasol,[0,-.08,0],[0,1.02,0],.009,gold);
    const plum=paint(0x69446e),rose=paint(0xb77e91);
    shape(parasol,plum,[[.778,.014,.014],[.781,.618,.618],[.81,.596,.596],[.946,.342,.342],[1,.08,.08],[1.012,.016,.016]]);
    for(let i=0;i<14;i++){
      const x=Math.cos(i*Math.PI/7),z=Math.sin(i*Math.PI/7);
      seam(parasol,rose,.004,[.618*x,.78,.618*z],[.501*x,.855,.501*z],[.335*x,.951,.335*z],[0,1.014,0]);
      rod(parasol,[0,.611,0],[.478*x,.782,.478*z],.004,gold);
    }
    const bag=group(p,-.233,.554,.054);
    box(bag,.105,.253,.248,paint(0xb78748),0,0,0,.033);
    for(const s of [-1,1])seam(bag,paint(0x6a4431),.011,[.03*s,.094,-.09],[0,.194,0],[.03*s,.094,.09]);
  } else if(id===1) {
    const cart=group(p,0,0,.332);
    rod(cart,[-.255,.897,-.063],[.255,.897,-.063],.019,ink);
    for(const s of [-1,1]) {
      rod(cart,[s*.184,.08,.073],[s*.184,.897,-.063],.012,gold);
      part(cart,new T.CylinderGeometry(.08,.08,.044,20),ink,s*.19,.082,.074).rotation.z=Math.PI/2;
    }
    box(cart,.35,.501,.28,paint(0x205751),0,.395,.07,.043);
    for(let i=0;i<5;i++)box(cart,.352,.014,.285,paint(0x90a785),0,.225+i*.08,.07);
    box(cart,.369,.114,.3,paint(0x133838),0,.64,.075,.034);
  } else if(id===2) {
    const dog=createShiba();dog.position.set(.687,0,.276);p.add(dog);
    seam(p,paint(0x982b2b),.006,[.232,.764,.057],[.432,.495,.221],[.685,.404,.49]);
  }
}

// Bake each moving part once and share geometry across street and close-up
// instances. Object3D.clone does not remap references inside userData.
// Separate forearms give night-market actors a guard, jab and recoil.
// Keep the ordinary street templates rigid for the larger crowds.
export function marketActor(shirt,cap,gloves,id=2){
  const g=new T.Group(),skin=paint(0xe5af87),cloth=paint(shirt);
  const {head,eyes}=face(g,id,skin);
  outfit(g,2,skin,cloth,paint(0x272b46));
  if(cap){
    oval(head,paint(cap),0,.103,-.012,.127,.068,.139);
    oval(head,paint(cap),0,.075,.109,.116,.012,.126);
  }
  const arms=[];
  for(const side of [-1,1]){
    const {arm,leg,elbow}=limbs(g,2,side,skin,cloth,paint(0x272b46));
    const mitt=new T.Group();elbow.add(mitt);
    oval(mitt,paint(gloves),0,-.295,.019,.077,.096,.087);
    box(mitt,.135,.072,.124,ivory,0,-.209,0,.016);
    bakePlain(mitt);bakePlain(elbow,[mitt]);bakePlain(arm,[elbow]);bakePlain(leg);
    arms.push({arm,leg,elbow,mitt,side});
  }
  bakePlain(g,[head,...arms.flatMap(a=>[a.arm,a.leg])]);
  g.userData={arms,head,eyes};
  return g;
}
const templates=new Map();
export function resident(id) {
  if(!templates.has(id)) {
    const p=new T.Group();
    const skin=paint([0xe3ab8a,0xd2a080,0xd59870,0xf1b699][id]);
    const cloth=paint([0x97434f,0x607068,0xeee4cc,0x38607b][id]);
    const pants=paint([0x422e45,0x423e36,0x374b58,0x353d4d][id]);
    const {head,eyes}=face(p,id,skin);
    outfit(p,id,skin,cloth,pants);props(p,id);
    const {arm:leftArm,leg:leftLeg}=limbs(p,id,-1,skin,cloth,pants);
    const {arm:rightArm,leg:rightLeg}=limbs(p,id,1,skin,cloth,pants);
    const joints={leftArm,rightArm,leftLeg,rightLeg,head,eyes};
    for(const [key,obj] of Object.entries(joints)) {
      obj.name=key;
      if(obj!==head&&obj!==eyes)bakePlain(obj);
    }
    bakePlain(p,Object.values(joints));
    p.scale.y=[.955,.995,1.046,1][id];
    templates.set(id,p);
  }
  const p=templates.get(id).clone();
  const u=p.userData;
  for(const name of ['leftArm','rightArm','leftLeg','rightLeg','head','eyes'])u[name]=p.getObjectByName(name);
  u.heldArms=id===1?[u.leftArm,u.rightArm]:id===0||id===2?[u.rightArm]:[];
  u.waveArm=id===3?u.rightArm:u.leftArm;
  u.walkPhase=Math.random()*2*Math.PI;
  return p;
}
