import * as T from 'three';
import { box, paint, part, rod } from '../models/StreetArt.js';
import { bakePlain } from '../models/SidewalkModels.js';

// Static pieces share one geometry per outfit. Arms and legs are drawn in
// separate batches so each walker has a stride without an individual skeleton.
const colours=[0xe2ae5a,0x4c92a0,0xefebe0,0x315177,0xb64747,0x86904c,0x6b5b85,
  0xf3cdb2,0x486b64,0x353743,0xd48b79,0x5082bf,0xffea99,0xbfdfde,0x97415d,0x719081].map(c=>new T.Color(c));
const skin=paint(0xe8ad88),hair=paint(0x302321),ink=paint(0x242a37),cream=paint(0xefeade);
const egg=new T.SphereGeometry(1,9,7);
function oval(g,m,x,y,z,w,h,d) {
  part(g,egg,m,x,y,z).scale.set(w,h,d);
}
function body(kind) {
  const g=new T.Group();
  const bob=kind===1||kind===4;
  const colour=kind===2?paint(0x784637):hair;
  oval(g,ink,0,.888,0,.171,.111,.112);
  oval(g,skin,0,1.422,0,.052,.088,.047);
  oval(g,skin,0,1.562,.013,.099,.124,.105);
  oval(g,colour,0,1.631,-.019,.109,.087,.108);
  oval(g,colour,0,1.55,-.059,.103,bob?.176:.097,.079);
  for(const s of [-1,1]){
    oval(g,ink,s*.037,1.563,.111,.008,.006,.005);
    oval(g,skin,s*.095,1.547,.008,.012,.023,.011);
    if(bob)oval(g,colour,s*.092,1.532,.009,.021,.122,.058);
    if(kind===0||kind===3){
      part(g,new T.TorusGeometry(.025,.003,4,10),ink,.038*s,1.565,.117);
      rod(g,[.066*s,1.566,.112],[.098*s,1.565,0],.003,ink);
    }
  }
  oval(g,skin,0,1.542,.115,.011,.014,.011);
  oval(g,paint(0xa36150),0,1.509,.111,.022,.004,.005);
  if(kind===0||kind===5){
    box(g,.103,.156,.025,cream,0,1.30,.117);
    box(g,.039,.177,.018,kind===0?paint(0x82383a):ink,0,1.29,.14);
    box(g,.38,.04,.24,ink,0,.971,0);
  }
  if(kind===2||kind===5) {
    const cap=kind===2?paint(0xa43e33):ink;
    oval(g,cap,0,1.668,0,.121,.074,.129);
    oval(g,cap,0,1.647,.108,.104,.011,.107);
  }
  if(kind===1) {
    oval(g,colour,.016,1.717,-.057,.061,.066,.059);
    part(g,new T.CylinderGeometry(.163,.222,.345,12),paint(0x353444),0,.786,0).scale.z=.74;
    rod(g,[-.135,1.389,.058],[.18,.942,.137],.014,paint(0x885332));
    box(g,.152,.179,.113,paint(0xbf7b46),.164,.901,.119);
  }
  if(kind===3||kind===2) {
    const bag=kind===3?paint(0x2b3743):paint(0x97825a);
    box(g,.304,.381,.152,bag,0,1.194,-.173);
    box(g,.246,.149,.064,bag,0,1.124,-.264);
    box(g,.219,.011,.013,cream,0,1.165,-.299);
    for(const s of [-1,1]) {
      rod(g,[s*.123,1.36,-.166],[s*.118,1.405,.066],.018,bag);
      rod(g,[s*.118,1.405,.066],[s*.117,1.043,.113],.018,bag);
    }
  }
  if(kind===4){
    box(g,.105,.264,.23,paint(0xce935e),-.252,.68,.032);
    for(const s of [-1,1])rod(g,[-.245,.782,s*.082+.032],[-.219,.913,.027],.01,ink);
  }
  return g;
}
function torso() {
  const g=new T.Group(),white=paint(0xffffff);
  part(g,new T.CylinderGeometry(.188,.167,.415,12),white,0,1.148,0).scale.z=.68;
  oval(g,white,0,1.337,0,.205,.072,.124);
  return g;
}
function limb(leg){
  const g=new T.Group();
  if(leg) {
    const denim=paint(0xffffff);
    part(g,new T.CylinderGeometry(.084,.062,.424,8),denim,0,-.182,.012);
    part(g,new T.CylinderGeometry(.063,.052,.367,8),denim,0,-.556,.003).rotation.x=.063;
    oval(g,denim,0,-.375,.014,.063,.067,.066);
    oval(g,paint(0x72757b),0,-.745,.042,.066,.051,.131);
    oval(g,paint(0xcacdd3),0,-.774,.042,.067,.023,.136);
  } else {
    part(g,new T.CylinderGeometry(.057,.046,.242,8),paint(0xffffff),0,-.090,0);
    oval(g,paint(0xffffff),0,.027,0,.058,.044,.059);
  }
  return g;
}
function forearm() {
  const g=new T.Group();
  rod(g,[0,-.195,0],[0,-.318,0],.042,skin);
  rod(g,[0,-.31,0],[0,-.539,.053],.035,skin);
  oval(g,skin,0,-.558,.054,.035,.064,.038);
  return g;
}
function umbrella() {
  const g=new T.Group();
  rod(g,[0,.89,0],[0,2.051,0],.01,ink);
  const white=paint(0xffffff);
  part(g,new T.ConeGeometry(.574,.194,12),white,0,1.977,0);
  part(g,new T.CylinderGeometry(.574,.574,.032,12),white,0,1.876,0);
  return g;
}
const slacks=[0x343741,0x6a584a,0x445271,0x293244,0x435462,0x776456].map(c=>new T.Color(c));
const cloth=new T.MeshLambertMaterial({vertexColors:true});
const yAxis=new T.Vector3(0,1,0);
export class Commuters {
  constructor(root,capacity){
    this.batches=[];
    const batch=(g,n=capacity)=>{
      const mesh=new T.InstancedMesh(bakePlain(g).children[0].geometry,cloth,n);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled=false;
      mesh.receiveShadow=true;
      mesh.count=0;root.add(mesh);this.batches.push(mesh);
      return mesh;
    };
    this.styles=Array.from({length:6},(_,i)=>batch(body(i)));
    this.coats=batch(torso());
    this.arms=batch(limb(false),capacity*2);
    this.hands=batch(forearm(),capacity*2);
    this.legs=batch(limb(true),capacity*2);
    this.umbrellas=batch(umbrella());
    const disc=new T.CircleGeometry(.35,12).rotateX(-Math.PI/2);
    this.shadows=new T.InstancedMesh(disc,new T.MeshBasicMaterial({color:0x142030,transparent:true,opacity:.37,depthWrite:false}),capacity);
    this.shadows.frustumCulled=false;this.shadows.count=0;root.add(this.shadows);this.batches.push(this.shadows);
    this.base=new T.Matrix4();this.pose=new T.Matrix4();this.temp=new T.Matrix4();
  }
  begin(){for(const batch of this.batches)batch.count=0;}
  put(batch,matrix,color){
    if(color)batch.setColorAt(batch.count,color);
    batch.setMatrixAt(batch.count++,matrix);
  }
  draw(a,x,z,clock,wet) {
    const {base,pose,temp}=this;
    const pace=a.moving?Math.sin(a.phase+clock*a.cadence):0;
    const shirt=colours[a.tint],trousers=slacks[a.trousers];
    const rain=wet&&a.rain;
    base.makeRotationAxis(yAxis,a.heading);
    base.multiply(temp.makeScale(a.width,a.height,a.width));
    // Lower the pelvis on contact so the planted foot stays on the ground.
    base.setPosition(x,.046-a.height*(.041+.794*(1-Math.cos(pace*.387))),z);
    this.put(this.styles[a.style],base);
    this.put(this.coats,base,shirt);
    for(const s of [-1,1]) {
      pose.makeRotationX(s*pace*.387).setPosition(s*.092,.838,0);
      this.put(this.legs,temp.multiplyMatrices(base,pose),trousers);
      const held=(s===1&&rain)||(s===-1&&a.style===4);
      pose.makeRotationX(held?-.12:-s*pace*.33).setPosition(s*.209,1.335,0);
      temp.multiplyMatrices(base,pose);
      this.put(this.arms,temp,shirt);
      this.put(this.hands,temp);
    }
    if(rain)this.put(this.umbrellas,temp.multiplyMatrices(base,pose.makeTranslation(.218,0,.118)),shirt);
    this.put(this.shadows,pose.makeScale(a.width,1,1.18).setPosition(x,.047,z));
  }
  end(){
    for(const batch of this.batches) {
      batch.instanceMatrix.needsUpdate=true;
      if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
    }
  }
}
