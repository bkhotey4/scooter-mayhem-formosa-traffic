import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,MeshStandardMaterial} from 'three';
import {createDetailedRider as gearRig} from '../src/models/VehicleModels.js';
import {ridingGear,runningGear,tailTrim} from '../src/tour/RidingGear.js';
import * as Shop from '../src/tour/Mart.js';
import {NightFare,restoreFares,fareRoute} from '../src/tour/NightFare.js';

test('riding gear stays on each rider through changes in pose, steering and head movement',()=>{
  const mat=new MeshStandardMaterial();
  for(const style of [0,1,2,3]){
    const body=gearRig({materials:{skin:mat,blackPlastic:mat,glassTinted:mat,chrome:mat,taillight:mat}});
    ridingGear(body,style);ridingGear(body,style);
    const head=body.getObjectByName('riderHead');
    assert.equal(head.children.filter(o=>o.name==='crashHelmet').length,1);
    assert.ok(body.getObjectByName('streetJacket').visible);
    for(const [grip,foot,lean] of [
      [[.199,.185,.418],[.231,-.422,.083],.117],
      [[.32,.17,.43],[.23,-.39,.24],.44],
      [[.21,.04,.09],[.16,-.68,.05],0]
    ]){
      body.userData.setPose({grip,foot,lean});
      body.userData.followBars(null,grip,.03,.12,.22,.005);
      body.updateMatrixWorld(true);
      assert.equal(head.rotation.y,.22);
      let sleeves=0,hands=0;
      body.traverseVisible(o=>{
        assert.ok(o.matrixWorld.elements.every(Number.isFinite));
        if(!o.isMesh)return;
        assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
        if(o.geometry.type==='LatheGeometry')sleeves++;
        if(o.userData.partType==='hands'){
          hands++;
          const coords=o.matrixWorld.elements.slice(12,15);
          assert.ok(coords.every((n,i)=>Math.abs(Math.abs(n)-grip[i])<1e-6));
        }
      });
      assert.equal(sleeves,8);assert.equal(hands,2);
    }
  }
});

test('wheel trim fits every vehicle and survives repeated changes without rebuilding the rims',()=>{
  const bike=new Group(),stem=new Group(),frontWheel=new Group(),rearWheel=new Group();
  frontWheel.name='frontWheel';rearWheel.name='rearWheel';bike.add(stem,frontWheel,rearWheel);
  const mat=new MeshStandardMaterial();
  const fitted=installRides(bike,{materials:{headlight:mat,turnSignal:mat,taillight:mat}},{stem,frontWheel,rearWheel});
  const fit=runningGear(bike);
  const rings=[frontWheel,rearWheel].map(wheel=>wheel.getObjectByName('rimDetail'));
  assert.equal(rings[0].scale.y,bike.userData.rideLayout.wheels.front.r);
  for(const id of [...RIDE_IDS,'cygnus','bike_sport','breeze50']){
    fitted(id);fit();
    for(const [i,wheel] of [frontWheel,rearWheel].entries()){
      const dim=bike.userData.rideLayout.wheels[i?'rear':'front'];
      assert.equal(wheel.children.filter(o=>o.name==='rimDetail').length,1);
      assert.equal(rings[i].parent,wheel);
      assert.deepEqual(rings[i].scale.toArray(),[dim.w,dim.r,dim.r]);
    }
  }
});

test('rear lamp follows the bike mount, braking and turn flashes independently',()=>{
  const bike=new Group(),lens=new Mesh(undefined,new MeshStandardMaterial());
  lens.name='playerBrakeLamp';bike.add(lens);
  const update=tailTrim(bike),lights=bike.getObjectByName('tourRearLighting');
  const colors=()=>{
    const values=new Set();
    lights.traverseVisible(o=>{if(o.isMesh)values.add(o.material.color.getHex());});
    return values;
  };
  update({smoothedSteer:0},.1);
  assert.ok(colors().has(0xee2022));assert.ok(!colors().has(0xffc43d));
  lens.position.set(0,.74,-.84);lens.material.emissiveIntensity=2;
  update({smoothedSteer:-1},.1);
  assert.equal(lights.position.z,lens.position.z-.024);
  assert.equal(lights.position.y,lens.position.y);
  assert.ok(colors().has(0xff6951));assert.ok(colors().has(0xffc43d));
  update({smoothedSteer:-1},.5);
  assert.ok(colors().has(0xff6951));assert.ok(!colors().has(0xffc43d));
});

function fareFixture(id=0,region=0){
  const city=district(region);
  const route=fareRoute(city,region?regions[region].stops:stops);
  return new NightFare(id,region,route);
}
function stopAtGoal(fare){
  for(let i=0;i<18;i++)fare.advance(.05,{...fare.target,kph:0});
}
test('night fares have a reachable curb pickup and two successive district destinations',()=>{
  for(const region of regions){
    const f=fareFixture(0,region.id),[pickup,a,b]=f.route;
    assert.ok(pickup.x>=-39&&pickup.x<=-16);
    assert.ok(pickup.z<=17&&a.z<=12&&b.z<=12);
    assert.ok(a.x>pickup.x+145&&b.x>a.x+350);
    assert.equal(a.name,region.id?region.stops[1].name:'光復口');
    const city=district(region.id);
    for(const q of [pickup,a,b]){
      assert.ok(nearest(city.data.roads,city.at(q.x,q.z),32/city.scale,{scale:city.scale,margin:5}));
    }
  }
});
test('riding through or stopping briefly does not complete a pickup',()=>{
  const f=fareFixture(),{w}=martSetup();
  assert.equal(f.extend(),false);assert.equal(f.settle(w),null);
  f.advance(2,{...f.target,kph:12});assert.equal(f.hold,0);
  f.advance(.69,{...f.target,kph:0});
  f.advance(.45,{...f.target,z:-3,kph:0});assert.equal(f.hold,0);
  assert.equal(f.stage,'riding');stopAtGoal(f);assert.equal(f.stage,'arrived');
  const result=f.settle(w);assert.equal(result.stars,3);assert.equal(result.pay,185);
  assert.equal(f.settle(w),result);assert.equal(w.cash,185);assert.equal(f.extend(),false);
});
test('time, comfort and steady throttle score independently, with a cooldown on continuous contact',()=>{
  const timed=fareFixture(),calm=fareFixture(1),stable=fareFixture(2);
  timed.advance(timed.limit+1,{x:30,z:6,kph:4});
  assert.equal(timed.goalMet,false);
  for(let i=0;i<10;i++)calm.advance(.05,{x:30,z:6,kph:7,impact:true});
  assert.equal(calm.impacts,1);assert.equal(calm.comfort,82);assert.equal(calm.goalMet,false);
  stable.advance(2,{x:31,z:6,kph:-42});assert.equal(stable.steady,0);
  for(let i=0;i<120;i++)stable.advance(.05,{x:31+i,z:6,kph:42});
  assert.ok(stable.goalMet);
  stable.advance(.05,{x:151,z:6,kph:59,braking:true});
  assert.equal(stable.comfort,93);
});
test('an extension carries forward passenger history, reserves pay until the last stop and records the city once',()=>{
  const {w,load}=martSetup();
  const f=fareFixture(0,21);
  f.advance(f.limit+1,{x:2,z:8,kph:12});
  stopAtGoal(f);assert.equal(f.extend(),true);
  assert.equal(f.firstGoal,false);assert.equal(f.hold+f.elapsed+f.steady,0);
  assert.equal(f.settle(w),null);assert.equal(w.cash,0);
  stopAtGoal(f);
  const paid=f.settle(w);assert.equal(paid.extra,true);assert.equal(paid.personal,false);
  assert.equal(paid.pay,310);assert.equal(load().fares.cities,1<<21);
  const again=fareFixture(0,21);stopAtGoal(again);
  assert.equal(again.settle(w).pay,135);assert.equal(load().fares.count,2);
  assert.deepEqual(load().fares.stars,[3,0,0]);assert.equal(load().fares.long,1);
});
test('a store customer remembers their wallet and only that passenger tips after loading',()=>{
  const {m,w,load}=martSetup();m.begin();
  const job=new Shop.LostWallet(m.shift.list,m.names,1);
  job.handOver(1,w);const saved=load();
  const a=fareFixture(1),b=fareFixture(0);
  stopAtGoal(a);stopAtGoal(b);
  assert.equal(a.settle(saved).reunion,true);assert.equal(b.settle(saved).reunion,false);
  assert.equal(saved.cash,90+185+25+135);
});
test('passenger can leave after excessive speed and a failed return never pays or changes a saved photo',()=>{
  const {w}=martSetup(44);const f=fareFixture(2);
  stopAtGoal(f);assert.ok(f.extend());f.keepPhoto('data:image/jpeg;base64,YWJj',40);
  for(let i=0;i<300;i++)f.advance(.1,{x:400,z:7,kph:105});
  assert.equal(f.stage,'refused');assert.equal(f.settle(w),null);
  assert.equal(w.cash,44);assert.deepEqual(w.fares,restoreFares());
});
test('the chosen postcard is saved once on arrival, with a separate stable-ride tip',()=>{
  const {w,load}=martSetup(),f=fareFixture(1);
  f.keepPhoto('data:image/jpeg;base64,YQ==',0);assert.equal(f.bonusShot,false);
  const photo='data:image/jpeg;base64,YWJj';f.keepPhoto(photo,44);
  assert.equal(w.fares.photos[1],'');stopAtGoal(f);
  assert.equal(f.settle(w).pay,245);assert.equal(f.settle(w).photo,60);
  assert.deepEqual(load().fares.photos,['',photo,'']);
  assert.equal(f.keepPhoto('bad',26),false);
  assert.deepEqual(restoreFares({stars:[9,-1,NaN],cities:1<<22,count:-2,photos:['https://invalid','bad','data:image/png;base64,YQ==']}),restoreFares());
});
test('a browser full of postcards can still save wallet and passenger progress',()=>{
  let data;
  const storage={getItem:()=>data,setItem:(_,s)=>{if(s.includes('base64'))throw Error('quota');data=s;}};
  const w=new Errands(storage),f=fareFixture(1);
  f.keepPhoto('data:image/jpeg;base64,YWJj',32);stopAtGoal(f);f.settle(w);
  const saved=new Errands(storage);
  assert.equal(saved.cash,245);assert.equal(saved.fares.count,1);
});

function martSetup(cash=0,id=0){
  let data=JSON.stringify({cash,count:2});
  const store={getItem:()=>data,setItem:(_,value)=>{data=value;}};
  const w=new Errands(store);
  return {w,m:new Shop.Mart(w,regions[id]),load:()=>new Errands(store)};
}
test('a mart opens on a walkable sidewalk in each of the 22 districts',()=>{
  assert.equal(Shop.doorFor(null),null);
  for(const {id} of regions){
    const city=district(id),door=Shop.doorFor(city);
    assert.ok(city.x(door)>=31.99&&city.x(door)<=55.01);
    assert.ok(Math.abs(city.z(door)-14.1)<.001);
    for(const {points} of city.data.blocks){
      const xs=points.map(city.x),zs=points.map(city.z);
      assert.ok(city.x(door)<Math.min(...xs)||city.x(door)>Math.max(...xs)||
        city.z(door)<Math.min(...zs)||city.z(door)>Math.max(...zs));
    }
    const main=city.data.roads.find(r=>Math.abs(city.z(r.a))<.01&&Math.abs(city.z(r.b))<.01&&city.x(r.a)<=city.x(door)&&city.x(r.b)>=city.x(door));
    assert.ok(main&&city.z(door)<main.width/2+5);
    assert.ok(city.data.trees.every(t=>Shop.gap(t,door)*city.scale>1.5));
  }
});
test('tap routes visit every fixture from every other fixture without crossing a shelf',()=>{
  const {m}=martSetup();
  for(const from of Object.values(Shop.points))for(const [k,to] of Object.entries(Shop.points)){
    m.p={...from};m.aim(k);
    let result;
    for(let i=0;i<200&&!result;i++){
      result=m.step(.035,0,0,false);
      assert.ok(Shop.walkable(m.p.x,m.p.z));
    }
    assert.equal(result,k);assert.ok(Shop.gap(m.p,to)<.001);
  }
  m.p={...Shop.points.rice};m.aim('coffee');
  for(let i=0;i<80;i++)m.step(.06,0,-1,true);
  assert.ok(m.p.z>=1.32);assert.equal(m.goal,'');
});
test('checkout checks funds, pays only once and restores coffee and delivery benefits over older progress',()=>{
  const {w,m,load}=martSetup(119);
  for(const k of Shop.stock)m.pick(k);
  assert.equal(m.begin(),false);assert.equal(m.buy(),null);assert.equal(w.cash,119);
  assert.equal(w.mart.stamps,0);w.cash++;
  assert.equal(m.buy().total,120);assert.equal(m.buy(),null);
  const saved=load();assert.equal(saved.cash,0);assert.equal(saved.count,2);
  assert.equal(saved.mart.stamps,1);assert.equal(saved.mart.coffee,90);assert.equal(saved.mart.meals,3);
  for(let i=0;i<4;i++){
    saved.job={goal:avenueStart,elapsed:0,par:0,hold:0,pay:50,clean:false};
    saved.update(1,avenueStart,0);
  }
  assert.equal(saved.cash,260);assert.equal(load().mart.meals,0);assert.equal(load().mart.coffee,86);
  assert.deepEqual(Shop.restoreMart({debt:-1,coffee:Infinity,meals:10,stamps:1<<22}),Shop.restoreMart());
});
test('local snacks give five milestone bonuses and a single full set bonus',()=>{
  const {w,load}=martSetup(3000);let total=0;
  for(const city of regions){
    const m=new Shop.Mart(w,city);m.pick('special');
    const r=m.buy();assert.equal(r.count,city.id+1);
    total+=r.bonus;m.pick('special');assert.equal(m.buy().bonus,0);
  }
  assert.equal(total,2100);assert.equal(Shop.stampCount(load().mart),22);
  assert.equal(load().cash,3000+total-22*90);
});
test('a zero balance can fund a shift, a wrong basket costs time and no till action awards free items',()=>{
  const {w,m,load}=martSetup();
  assert.ok(m.begin());assert.equal(m.begin(),false);
  const s=m.shift;
  m.pick(s.list[1][0]);assert.equal(m.serve(),null);assert.equal(s.time,46);
  m.pick(s.list[1][0]);
  for(const order of s.list){
    for(const k of order)m.pick(k);
    assert.equal(m.buy(),null);assert.equal(m.leaveUnpaid(),false);
    const r=m.serve();assert.equal(r.complete,s.n===3);
  }
  assert.equal(w.cash,156);assert.equal(m.serve(),null);assert.equal(w.mart.best,156);
  assert.equal(load().mart.shifts,1);assert.equal(w.mart.meals+w.mart.stamps+w.mart.coffee,0);
  m.begin();m.pick(m.shift.list[0][0]);m.shift.time=0;
  assert.equal(m.serve(),null);m.stop();assert.equal(m.total,0);assert.equal(w.cash,156);
});
test('every receipt can lead to a verified return and a single tip, even after reload',()=>{
  for(let owner=0;owner<3;owner++){
    const {m,w,load}=martSetup(0,21);m.begin();
    let result;
    for(const items of m.shift.list){for(const k of items)m.pick(k);result=m.serve();}
    const job=new Shop.LostWallet(result.orders,m.names,owner);
    assert.equal(new Set(job.orders).size,3);
    const other=(owner+1)%3;
    assert.notEqual(job.ask(other),job.receipt);assert.ok(job.excluded.has(other));
    assert.equal(job.ask(owner),job.receipt);
    assert.equal(job.handOver(owner,w),120);assert.equal(job.handOver(owner,w),undefined);
    assert.equal(load().mart.returns,1);assert.equal(load().cash,result.paid+120);
  }
});
test('a mistaken handover rules one person out and leaves a second chance',()=>{
  const {m,w}=martSetup();m.begin();
  const job=new Shop.LostWallet(m.shift.list,m.names,1);
  assert.equal(job.handOver(0,w),0);assert.equal(job.handOver(0,w),undefined);
  assert.equal(job.handOver(2,w),0);assert.equal(job.handOver(1,w),40);
  assert.equal(w.cash,40);assert.equal(job.done,true);
});
test('unpaid exit does not grant the purchase and requires repayment even after an escape',()=>{
  const {m,w,load}=martSetup(80);
  m.pick('special');w.story.report=1;assert.equal(m.leaveUnpaid(),false);
  w.story.report=null;assert.ok(m.leaveUnpaid());assert.equal(w.mart.stamps,0);
  const run=drivePatrol(-2);
  assert.equal(settlePursuit(w,run).win,true);assert.equal(load().mart.debt,45);
  assert.equal(w.cash,80);assert.deepEqual(w.pool.times,[]);
  m.pick('coffee');assert.equal(m.buy(),null);assert.equal(m.leaveUnpaid(),false);
  assert.equal(m.payDebt(),true);assert.equal(m.payDebt(),false);assert.equal(load().cash,35);
  assert.ok(m.buy());assert.equal(w.cash,0);
});
test('a store pursuit can charge a fine once and never turn a balance negative',()=>{
  for(const cash of [12,150]){
    const {w,m,load}=martSetup(cash);
    m.pick('egg');m.leaveUnpaid();
    const run=new Pursuit(-2,0);run.outcome='caught';
    const paid=settlePursuit(w,run);
    assert.equal(paid.amount,-Math.min(cash,62));assert.equal(settlePursuit(w,run),paid);
    assert.equal(w.cash,Math.max(0,cash-62));assert.equal(load().mart.debt,0);
    assert.equal(w.story.report,null);assert.deepEqual(w.pool.times,[]);
  }
});
test('foot patrol catches an idle player and requires actual separation to escape',()=>{
  for(const speed of [0,5.35]){
    const patrol=new Shop.FootPatrol();
    for(let i=0;i<480&&!patrol.outcome;i++)patrol.tick(.05,{x:i*.05*speed,z:0});
    assert.equal(patrol.outcome,speed?'escaped':'caught');
  }
});
import {sidewalkTalk} from '../src/tour/SidewalkTalk.js';
import {Exposure,restoreAlbum,aunt,exposure} from '../src/tour/Exposure.js';

test('a passer-by remembers a dispute but it does not affect a stranger',()=>{
  const one={},two={},lines=['同好','你好','又見面了'];
  let dialog;
  const open=sidewalkTalk((who,text,answers)=>{dialog={text,answers};},new Errands(),{playDeny(){}});
  open(one,lines,false);dialog.answers[2][1]();
  open(two,lines,false);assert.equal(dialog.text,'你好');
  open(one,lines,false);assert.match(dialog.text,/不爽/);
  dialog.answers[0][1]();open(one,lines,false);assert.equal(dialog.text,'又見面了');
});
test('a passer-by pays for one best-of-three win, even after a rematch',()=>{
  const w=new Errands(),person={},random=Math.random;
  let opts;
  try{
    Math.random=()=>.4;
    const open=sidewalkTalk((who,text,answers)=>opts=answers,w,{playCash(){}});
    open(person,['跑者','你好','嗨'],true);
    for(let i=0;i<2;i++){opts[0][1]();opts[0][1]();opts[0][1]();}
    assert.equal(w.cash,25);
  }finally{Math.random=random;}
});

test('the press pass chase can finish on foot or via the douhua stand',()=>{
  const m=new Exposure();m.begin();
  assert.equal(m.recover(m.runner,true),false);
  assert.equal(m.recover(aunt,false),false);
  assert.equal(m.call({x:1000,z:0}),false);
  assert.equal(m.call(aunt),true);
  for(let i=0;i<800;i++)m.advance(.05);
  assert.equal(m.runner.x,1097);
  assert.equal(m.stage,'run');
  assert.equal(m.recover(m.runner,false),true);
  assert.equal(m.stage,'lift');
  assert.equal(m.recover(m.runner,false),false);
});
test('a missed runner leaves a lead and a reachable pass',()=>{
  const m=new Exposure();m.begin();
  for(let i=0;i<600;i++)m.advance(.05);
  assert.equal(m.stage,'miss');
  assert.equal(m.recover(m.runner,false),false);
  assert.equal(m.recover(aunt,false),true);
  assert.equal(m.stage,'lift');
});
test('the shutter checks colour, phase, aim, and repeat exposures',()=>{
  const m=new Exposure();
  m.clock=1;assert.equal(m.snap(0,0),0);
  m.stage='deck';assert.equal(m.snap(1,0),0);
  assert.equal(m.snap(0,1.1),0);
  assert.equal(exposure(0,2.12,0),0);
  assert.equal(exposure(0,1,NaN),0);
  assert.equal(m.snap(0,0),100);
  assert.equal(m.snap(0,0),0);
  assert.equal(m.snap(1,.2),0);
  m.clock=3.16;assert.equal(m.snap(1,.2),93);
  m.clock=5.32;assert.equal(m.snap(2,0),100);
  assert.equal(m.score,293);assert.equal(m.stage,'edit');
});
test('cover credits and street exhibition tips persist without double-paying',()=>{
  let data;
  const store={getItem:()=>data,setItem:(_,v)=>data=v};
  const publish=(choice)=>{
    const m=new Exposure(),w=new Errands(store);
    m.stage='edit';m.shots=[90,96,84];
    const pay=m.publish(w,choice,'data:image/jpeg;base64,YWJj');
    assert.equal(m.publish(w,choice,''),0);return pay;
  };
  assert.equal(publish(2),440);assert.equal(publish(1),280);assert.equal(publish(1),150);
  const w=new Errands(store);
  assert.equal(w.cash,870);assert.equal(w.album.best,270);assert.equal(w.album.covers,3);
  assert.equal(w.album.last,1);
  w.job={goal:avenueStart,elapsed:0,par:0,hold:0,pay:50,clean:false};
  w.update(1,avenueStart,0);assert.equal(w.cash,928);assert.equal(w.count,1);
});
test('invalid or oversized frames are discarded without losing the save',()=>{
  const a=restoreAlbum({image:'javascript:bad()',covers:99,last:7,best:-1});
  assert.equal(a.image,'');assert.equal(a.best,0);
  let saved;
  const store={setItem:(_,s)=>{if(JSON.parse(s).album.image)throw new Error('quota');saved=s;}};
  const w=new Errands(store);w.album.image='data:image/jpeg;base64,YWJj';w.cash=312;w.save();
  assert.equal(JSON.parse(saved).cash,312);assert.equal(JSON.parse(saved).album.image,'');
});
import { starts, project, unproject, bearing, visibleTiles, metres, nearest, inRegion } from '../src/tour/Geo.js';
import { StreetStream } from '../src/tour/Stream.js';
import { panoramaUrl } from '../src/tour/Google.js';
import { decodeTile } from '../src/tour/Shortbread.js';
import { nextRoad, safeSpeed, Neighbours } from '../src/tour/Neighbours.js';
import { planErrand, guidance, Errands } from '../src/tour/Errands.js';
import { cartSpot } from '../src/tour/StreetDetails.js';
import { RingRound, inMarketRange } from '../src/tour/Rings.js';
import { avenue, avenueStart, landmark } from '../src/tour/Xinyi.js';
import { parkedNear, parking } from '../src/tour/OnFoot.js';
import { StreetStories, canInvite, duel, friendLevel } from '../src/tour/StreetStories.js';
import { closestStop, routesFrom, stationOrder, stops, travelPosition } from '../src/tour/Transit.js';
import { readFileSync } from 'node:fs';
import { taipei } from '../src/tour/Streets.js';
import { resident } from '../src/tour/Residents.js';
import { trainset } from '../src/tour/Trainsets.js';
import { Box3, Scene, PerspectiveCamera } from 'three';
import { FootTraffic, phaseAt, capacity } from '../src/tour/FootTraffic.js';
import { sweptContact } from '../src/tour/Neighbours.js';

test('Xinyi has busy platforms, adjustable density and independently batched pedestrian limbs',()=>{
  const city=avenue(),n=Object.create(Neighbours.prototype);
  n.setRoads(city.roads,city.blocks);
  const scene=new Scene(),crowd=new FootTraffic(scene);
  const camera=new PerspectiveCamera(64,1.7,.1,400);
  camera.position.set(-5,2,0);camera.lookAt(9,1,0);
  for(const p of [stops[0],stops[3]]){
    const scale=metres(p);
    crowd.rebuild(city.roads,p,q=>n.wall(q),stops,city.trees);
    for(const density of [1,.58,.25]){
      crowd.density=density;
      crowd.update(0,p,scale,[],null,null,Math.PI/2);
      crowd.draw(camera,p,scale);
      assert.equal(crowd.visible.length,Math.round(capacity*density));
      assert.ok(crowd.visible.some(a=>a.station));
      assert.ok(crowd.visible.every(a=>!n.wall(a)));
      assert.ok(crowd.graphics.coats.count>0&&crowd.graphics.coats.count<crowd.visible.length);
      assert.equal(crowd.graphics.hands.count,crowd.graphics.coats.count*2);
      assert.equal(crowd.graphics.legs.count,crowd.graphics.coats.count*2);
      assert.equal(crowd.graphics.batches.length,12);
      if(density===1)assert.ok(crowd.visible.filter(a=>a.range<1600).length>=100);
    }
  }
});

import { CountdownRun, length as nightLength, deadline, finishRun, restoreCountdown,
  forks as nightForks, track as nightTrack } from '../src/tour/Countdown.js';

import { duels, awardDuel, unlocked, restoreCrew, checkGate, speedGate } from '../src/tour/NightCrew.js';
import { courseItems } from '../src/tour/Countdown.js';
import { crewPaint } from '../src/tour/Tuning.js';

import {Pursuit,contracts,settlePursuit} from '../src/tour/Pursuit.js';
import {catalog,defaultRide,equip,restorePool,applyHandling} from '../src/tour/MotorPool.js';

function drivePatrol(level,useBoost=true){
  const run=new Pursuit(level,0);
  let z=0,speed=0;
  for(let i=0;i<1200&&!run.outcome;i++){
    if(useBoost&&speed>8)run.boost(speed);
    speed=Math.min(run.dash?24:16,speed+.7);
    z+=speed*.05;
    run.step(.05,{x:0,z},speed);
  }
  return run;
}

test('pursuit: patrol follows the route around a building without cutting the corner',()=>{
  const p=new Pursuit(1,0);
  for(let i=0;i<110;i++){
    const d=i*.8;
    p.step(.05,{x:Math.max(0,d-32),z:Math.min(d,32)},16);
    if(p.car.z<31.99)assert.ok(Math.abs(p.car.x)<.001);
    else assert.ok(Math.abs(p.car.z-32)<.001);
  }
  assert.ok(p.car.x>0&&p.car.heading>.5);
  assert.ok(p.path.length<100);
});

test('pursuit: a long straight wins the warmup but the last job needs a burst or cover',()=>{
  assert.equal(drivePatrol(0,false).outcome,'escaped');
  assert.equal(drivePatrol(2,false).outcome,'timeout');
  const r=drivePatrol(2);
  assert.equal(r.outcome,'escaped');
  assert.equal(r.heat,3);
  assert.ok(r.distance>=contracts[2].goal&&r.boosts>=2);
  assert.ok(r.path.length<180);
});

test('pursuit: interception, discontinuities, charge and timeouts have distinct conditions',()=>{
  const r=new Pursuit(0,Math.PI/2);
  assert.equal(r.boost(0),false);
  assert.ok(r.boost(4));assert.equal(r.boost(4),false);
  for(let i=0;i<200;i++)r.step(.05,{x:0,z:0},0);
  assert.equal(r.outcome,'caught');
  assert.equal(r.charge,0);
  const cut=new Pursuit(0,0);
  cut.step(.05,{x:0,z:200},8);
  assert.equal(cut.outcome,'left');
  assert.equal(cut.distance,0);
  const w=new Errands();w.cash=100;
  assert.equal(settlePursuit(w,r).amount,0);
  assert.equal(w.cash,100);
  assert.equal(w.pool.times.length,0);
});

test('pursuit: traffic holds back the police and a clear road releases them',()=>{
  const r=new Pursuit(0,0);
  const start=r.car.along;
  for(let i=0;i<24;i++)r.step(.05,{x:0,z:i*.6},12,false,true);
  assert.equal(r.car.along,start);
  assert.ok(r.gap>30);
  r.step(.05,{x:0,z:14.4},12,false,false);
  assert.ok(r.car.along>start);
});

test('pursuit: holding the lead requires actual distance, cover can break sight and reacquisition decays progress',()=>{
  const r=new Pursuit(1,0,24);
  r.step(.05,{x:0,z:0},15,true);
  assert.equal(r.evade,0);
  r.distance=r.job.goal;
  r.path[0].s=r.distance-24;r.path[1].s=r.distance;r.car.along=r.distance-24;
  r.step(.05,{x:0,z:.5},15,true);
  assert.ok(r.cooling&&r.evade>0);
  r.step(.05,{x:0,z:1},15,false);
  assert.equal(r.evade,0);
});

test('pursuit: prizes, replay rates and collection unlock persist without resetting a delivery',()=>{
  let data;
  const storage={getItem:()=>data,setItem:(_,v)=>{data=v;}};
  const w=new Errands(storage),order=w.job={item:'刈包'};
  assert.equal(settlePursuit(w,drivePatrol(2)),undefined);
  assert.equal(equip(w,{},'bike_cruiser'),false);
  for(const [level,c] of contracts.entries()){
    const r=drivePatrol(level),before=w.cash,rs=settlePursuit(w,r);
    assert.ok(rs.first&&rs.record);
    assert.equal(settlePursuit(w,r),rs);
    assert.equal(w.cash,before+c.prize);
    assert.equal(settlePursuit(w,drivePatrol(level)).amount,Math.floor(c.prize/4));
    assert.equal(w.job,order);
  }
  const wallet=new Errands(storage),slot={};
  assert.equal(wallet.cash,1250);
  assert.ok(equip(wallet,slot,'bike_cruiser'));
  assert.equal(wallet.cash,1250);
  assert.equal(slot.name,'美式巡航');
  assert.equal(new Errands(storage).pool.favorite,'bike_cruiser');
});

test('pursuit: street reports are cleared without friendship gain, rewards or a negative balance',()=>{
  for(const escaped of [true,false]){
    const w=new Errands();
    w.cash=28;w.story.report=0;w.story.angry=1;
    const r=escaped?drivePatrol(-1):new Pursuit(-1,0);
    if(!escaped)r.outcome='stopped';
    const result=settlePursuit(w,r);
    assert.equal(result.win,escaped);
    assert.equal(w.cash,escaped?28:0);
    assert.equal(w.story.report,null);
    assert.equal(w.story.angry,1);
    assert.deepEqual(w.pool.times,[]);
  }
});

test('motor pool: paid selection, free refit, starter, restored favorites and rejected invalid data',()=>{
  const wallet=new Errands(),slot={parked:true};
  assert.deepEqual(catalog.map(b=>b.id),RIDE_IDS);
  assert.equal(equip(wallet,slot,'bike_sport'),false);
  assert.ok(equip(wallet,slot,'haomai'));
  wallet.cash=950;
  assert.ok(equip(wallet,slot,'bike_sport'));
  assert.equal(wallet.cash,0);
  assert.ok(equip(wallet,slot,'bike_sport'));
  const saved=restorePool(wallet.pool),s={};
  defaultRide(saved,s);assert.equal(s.id,'bike_sport');
  const rider={};tune(rider,[0,0,0,0]);applyHandling(rider,s);
  assert.ok(rider.acceleration>18);
  const fake=restorePool({favorite:'bike_cruiser',owned:{bike_cruiser:true},times:[-5,24,30]});
  assert.equal(fake.favorite,null);assert.equal(fake.owned.bike_cruiser,false);
  assert.equal(restorePool({favorite:'toString'}).favorite,null);
});

function chase(run,target=run.to,step=.025){
  while(!run.done&&run.distance<target){
    const d=run.duel;
    const fork=[335,1020].find(x=>x>run.distance);
    const side=run.side||(d.id===0||fork===1020?1:-1);
    const pad=run.items.slice(run.index).find(e=>e.type==='pad'&&(!e.side||e.side===side));
    const lane=fork&&fork-run.distance<52?3*side:pad?.z??0;
    const offset=lane-run.lane-run.steer*(d.id===2?1.6:.77);
    run.step(step,{w:true,' ':true,a:offset<-.15,d:offset>.15});
  }
}

test('night crew: both fork pads are evaluated at the painted line, before either barrier',()=>{
  const items=courseItems();
  for(let i=1;i<items.length;i++)assert.ok(items[i-1].x<=items[i].x);
  const r=new CountdownRun(duels[0]);
  chase(r,435);
  assert.equal(r.checked,1);
  assert.equal(r.gates,1);
  assert.equal(r.coins,45);
  assert.equal(r.lastPad,435);
  assert.ok(r.distance<436);
});

test('night crew: separate one-on-one starts and objectives at different frame rates',()=>{
  for(const step of [.016,.05,.12])for(const supper of [false,true]){
    const wallet=new Errands();
    for(const d of duels){
      const r=new CountdownRun(d,supper);
      assert.equal(r.others.length,1);
      assert.equal(r.others[0].id,d.rival);
      assert.equal(r.distance,d.from);
      assert.equal(r.energy,supper?62:42);
      chase(r,d.to,step);
      assert.ok(r.done&&r.gates>=d.needed&&r.rank===1);
      assert.equal(finishRun(wallet,r),undefined);
      assert.equal(wallet.countdown.wins,0);
      assert.ok(awardDuel(wallet,r).first);
    }
    assert.equal(wallet.cash,1275);
  }
});

test('night crew: a wrong turn, missed lanterns and a timeout do not advance the roster',()=>{
  const wallet=new Errands();
  for(const [keys,reason] of [[{w:true,a:true},'錯過通化夜市'],[{w:true,d:true},'紅燈籠不足'],[{},'時間到']]){
    const r=new CountdownRun(duels[0]);
    r.step(50,keys);
    assert.ok(r.done&&r.distance<r.to);
    const result=awardDuel(wallet,r);
    assert.equal(result.reason,reason);
    assert.equal(result.reward,0);
    assert.ok(!unlocked(wallet.crew,1));
  }
  const locked=new CountdownRun(duels[1]);chase(locked);
  assert.equal(awardDuel(wallet,locked),undefined);
  assert.equal(wallet.cash,0);
});

test('night crew: a speed gate counts once at the threshold and two misses end the trial',()=>{
  const r=new CountdownRun(duels[1]);
  for(const [i,x] of duels[1].gates.entries()){
    r.distance=x;r.speed=(speedGate-(i===0?0:.01))/3.6;
    checkGate(r,()=>{});checkGate(r,()=>{});
    assert.equal(r.gates,1);assert.equal(r.checked,i+1);
    assert.equal(r.done,i===2);
  }
});

test('night crew: personal records, once-only prizes and the exclusive finish survive reload',()=>{
  let data;
  const store={getItem:()=>data,setItem:(_,v)=>{data=v;}};
  const w=new Errands(store),paint={levels:[0,0,0,0],color:crewPaint};
  w.cash=1000;
  assert.equal(install(w,paint),false);
  const job=w.job={item:'既有委託'};
  for(const d of duels){
    const r=new CountdownRun(d);chase(r);
    const first=awardDuel(w,r),cash=w.cash;
    assert.equal(first.reward,d.prize+r.coins);
    assert.equal(awardDuel(w,r),first);
    assert.equal(w.cash,cash);
    assert.equal(w.job,job);
    assert.equal(new Errands(store).tuning.colors[crewPaint],d.id===2);
    const again=new CountdownRun(d);chase(again);
    const repeat=awardDuel(w,again);
    assert.ok(!repeat.first&&!repeat.record);
    assert.equal(repeat.reward,Math.floor(d.prize/4)+again.coins);
  }
  const restored=new Errands(store);
  assert.deepEqual(restored.crew,w.crew);
  assert.equal(install(restored,paint),true);
  assert.equal(restored.cash,w.cash);
  assert.equal(new Errands(store).tuning.color,crewPaint);
});

test('night crew: supper bonus requires actual delivery and applies only in duels',()=>{
  let data;
  const store={getItem:()=>data,setItem:(_,v)=>{data=v;}};
  const w=new Errands(store),goal={x:1200,z:1350};
  w.begin({length:222,goal},0);
  w.job.crewSupper=true;
  w.update(.9,goal,15);
  assert.equal(w.crew.supper,false);
  w.update(.9,goal,0);
  const saved=new Errands(store);
  assert.equal(saved.crew.supper,true);
  assert.equal(new CountdownRun(duels[0],saved.crew.supper).energy,62);
  assert.equal(new CountdownRun(null,saved.crew.supper).energy,42);
});

test('night crew: incomplete saves stop at the first invalid finish',()=>{
  assert.deepEqual(restoreCrew({times:[24,null,50],supper:'yes'}),{times:[24],supper:false});
  assert.deepEqual(restoreCrew({times:[-1,22,55]}),restoreCrew());
  assert.deepEqual(restoreCrew({times:[24,21,71]}).times,[24,21]);
  const colors=[];colors[crewPaint]=true;
  const w=new Errands({getItem:()=>JSON.stringify({cash:19,count:0,tuning:{colors,color:crewPaint}})});
  assert.equal(w.cash,19);
  assert.deepEqual(w.crew,restoreCrew());
  assert.equal(w.tuning.color,0);
});

function rideCountdown(expedite) {
  const run=new CountdownRun();
  let ticks=0;
  while(!run.done&&ticks++<3200){
    const fork=nightForks.find(f=>f.at>run.distance);
    const side=run.side||(fork?fork.fast*(expedite?1:-1):0);
    const pad=run.items.slice(run.index).find(e=>e.type==='pad'&&(!e.side||e.side===side));
    // Begin the next fork in the chosen lane even if the approach pad is across the road.
    const lane=fork&&fork.at-run.distance<55?side*3:pad?.z??0;
    const offset=lane-run.lane-run.steer*.77;
    run.step(.025,{w:true,' ':true,a:offset<-.15,d:offset>.15});
  }
  return run;
}

test('101 race forks join smoothly and only the chosen street pays out',()=>{
  for(const f of nightForks){
    for(const x of [f.at,f.at+310])assert.equal(nightTrack(x,-1),nightTrack(x,1));
    assert.equal(nightTrack(f.at+120,1)-nightTrack(f.at+120,-1),26);
  }
  const express=rideCountdown(true),markets=rideCountdown(false);
  assert.deepEqual(express.route,['信義快線','市府快線']);
  assert.deepEqual(markets.route,['通化夜市','松山燈街']);
  assert.equal(express.coins,0);
  assert.equal(markets.coins,6*45);
  assert.ok(express.time<markets.time);
  for(const run of [express,markets]){
    assert.equal(run.distance,nightLength);
    assert.equal(run.rank,1);
    assert.ok(run.hits>=6&&run.hits<=19);
    assert.equal(run.side,0);
  }
});

test('101 race drafting, braking and boost change the outcome',()=>{
  const run=new CountdownRun();
  run.step(.375,{w:true,d:true});
  assert.ok(run.wake&&run.energy>42);
  run.step(1,{w:true});
  assert.ok(run.energy>=50);
  run.step(.02,{w:true,' ':true});
  assert.ok(run.burst>2&&run.energy<50);
  const speed=run.speed;
  run.step(.2,{s:true});
  assert.ok(run.speed<speed);
  const straight=new CountdownRun();
  const cues=[];
  straight.step(deadline,{w:true},event=>cues.push(event));
  assert.ok(cues.includes('hit'));
  assert.ok(straight.rank>1&&straight.time>rideCountdown(true).time);
});

test('101 race deadline freezes the run and never pays a missed finish',()=>{
  const run=new CountdownRun(),wallet=new Errands();
  assert.equal(finishRun(wallet,run),undefined);
  run.step(deadline+2,{});
  run.step(1,{w:true});
  assert.equal(run.time,deadline);
  assert.equal(run.distance,0);
  assert.deepEqual(finishRun(wallet,run),{win:false,reward:0,stars:0,record:false});
  assert.equal(wallet.cash,0);
  assert.equal(wallet.countdown.wins,0);
});

test('101 race stores records with the wallet and only awards new stars once',()=>{
  let data;
  const storage={getItem:()=>data,setItem:(_,v)=>{data=v;}};
  const wallet=new Errands(storage),run=rideCountdown(false);
  const job=wallet.job={item:'宵夜'};
  const first=finishRun(wallet,run);
  assert.equal(first.stars,7);
  assert.equal(first.record,true);
  assert.equal(finishRun(wallet,run),first);
  assert.equal(wallet.cash,first.reward);
  assert.equal(wallet.job,job);
  const restored=new Errands(storage);
  assert.deepEqual(restored.countdown,{stars:7,wins:1,best:run.time});
  const repeat=finishRun(restored,rideCountdown(false));
  assert.equal(first.reward-repeat.reward,480);
  assert.equal(repeat.record,false);
  assert.equal(restored.cash,first.reward+repeat.reward);
  assert.equal(finishRun(restored,rideCountdown(true)).record,true);
  assert.ok(new Errands(storage).countdown.best<run.time);
});

test('old and invalid 101 logs do not lose existing tour cash or grant stars',()=>{
  const empty={stars:0,wins:0,best:0};
  const wallet=new Errands({getItem:()=>JSON.stringify({count:4,cash:255})});
  assert.equal(wallet.cash,255);
  assert.deepEqual(wallet.countdown,empty);
  for(const stars of [-1,8,2.1,'7']){
    assert.deepEqual(restoreCountdown({stars,wins:-2,best:2}),empty);
  }
});

test('crosswalk waves clear the road before car green and return from the opposite kerb',()=>{
  const p=stops[0],scale=metres(p),city=avenue(),crowd=new FootTraffic(new Scene());
  const road=city.roads.find(r=>r.crossing&&nearest([r],p,14/scale));
  crowd.rebuild([road],p,()=>false,[],[]);
  const c=crowd.crossings[0];
  const car={x:c.x-4/scale,z:p.z,dir:1,road,half:2,cruise:9};
  const advance=dt=>crowd.update(dt,p,scale,[],null,null,Math.PI/2);
  advance(0);
  assert.equal(crowd.onRoad.length,24);
  assert.equal(crowd.limitSpeed(car,scale),0);
  advance(12);
  assert.equal(crowd.onRoad.length,0);
  assert.ok(crowd.visible.filter(a=>a.cross).every(a=>Math.abs(a.z-c.z)*scale>road.width/2));
  assert.equal(crowd.limitSpeed(car,scale),car.cruise);
  assert.equal(phaseAt(34).amber,true);
  const walker=crowd.visible.find(a=>a.cross);
  assert.equal(walker.z,walker.B.z);
  advance(16);
  assert.equal(walker.z,walker.B.z);
  advance(20);
  assert.equal(walker.z,walker.A.z);
});

test('a fast scooter cannot skip a crossing walker, and can always back away',()=>{
  const a={x:0,z:0};
  assert.ok(sweptContact({x:0,z:-1.1},{x:0,z:1.1},a,1));
  assert.ok(!sweptContact({x:0,z:-.1},{x:0,z:-.4},a,1));
  assert.ok(!sweptContact({x:2,z:-1.1},{x:2,z:1.1},a,1));
});

test('street and portrait rigs share geometry but keep separate poses',()=>{
  for(let i=0;i<4;i++) {
    const a=resident(i),b=resident(i);
    const {head,eyes,waveArm}=a.userData;
    assert.equal(eyes.parent,head);
    assert.equal(eyes.children[0].geometry,b.userData.eyes.children[0].geometry);
    head.rotation.y=.6;
    assert.equal(b.userData.head.rotation.y,0);
    assert.equal(waveArm.parent,a);
    const bounds=new Box3().setFromObject(a,true);
    assert.ok(bounds.min.y>-.01 && bounds.min.y<.015);
    assert.ok(bounds.max.y>1.57 && bounds.max.y<2.2);
  }
});

test('tour trains sit on the rails and fit between the parapets',()=>{
  for(const express of [false,true]) {
    const train=trainset(express),bounds=new Box3().setFromObject(train,true);
    assert.ok(bounds.min.y>-.01&&bounds.min.y<.01);
    assert.ok(bounds.max.z<2 && bounds.min.z> -2);
    assert.ok(bounds.max.x>13 && Math.abs(bounds.max.x+bounds.min.x)<.01);
    assert.ok(train.children.length<10);
  }
});

test('Zhongxiao E Rd remains passable across Lane 248 in both directions',()=>{
  const district=JSON.parse(readFileSync(new URL('../src/city/real/taipei-east.json',import.meta.url),'utf8'));
  const {roads}=taipei(district),p=project(25.04153,121.55336),scale=metres(p);
  assert.equal(nearest(roads,p).road.name,'忠孝東路四段248巷');
  const road=nearest(roads,p,32/scale,{scale,margin:1.15});
  assert.equal(road.road.name,'忠孝東路四段');
  for(const [margin,offset] of [[1.15,0],[5,4]])for(const dir of [-1,1]) {
    for(let i=-100;i<=100;i++){
      const q={x:p.x+dir*i*0.16/scale,z:p.z+offset/scale};
      assert.ok(nearest(roads,q,35/scale,{scale,margin}));
    }
  }
  assert.equal(nearest([road.road],{x:p.x,z:p.z+5/scale},32/scale,{scale,margin:1.15}),null);
});

test('conversation choices persist, all three photo activities pay only once',()=>{
  let saved=JSON.stringify({cash:10,count:2});
  const storage={getItem:()=>saved,setItem:(_,value)=>{saved=value;}};
  const wallet=new Errands(storage),story=new StreetStories(wallet);
  assert.equal(story.act(1,'photo'),false);
  for(const i of [2,0,1])assert.ok(story.act(i,'stamp'));
  assert.ok(story.act(0,'photo'));
  const restored=new StreetStories(new Errands(storage));
  assert.equal(restored.data.stamps,7);
  assert.equal(restored.act(1,'photo'),false);
  assert.equal(restored.wallet.cash,70);
  assert.equal(restored.wallet.count,2);
});

test('insults escalate, a pending police report survives a reload, resolution is idempotent',()=>{
  let saved;
  const storage={getItem:()=>saved,setItem:(_,value)=>{saved=value;}};
  const ledger=new Errands(storage),story=new StreetStories(ledger);
  ledger.cash=36;
  story.act(0,'insult');
  assert.equal(friendLevel(story.data,0),-1);
  story.act(0,'insult');
  const after=new StreetStories(new Errands(storage));
  assert.equal(after.data.report,0);
  assert.equal(after.act(0,'play'),false);
  assert.equal(after.settle(true),20);
  assert.equal(after.settle(true),0);
  assert.equal(friendLevel(after.data,0),0);
  after.act(2,'shove');
  assert.equal(after.settle(false),16);
  assert.equal(after.wallet.cash,0);
  assert.equal(friendLevel(after.data,2),-1);
});

test('rock paper scissors and personal boundaries are independent of repeated clicks',()=>{
  for(let i=0;i<3;i++) {
    assert.equal(duel(i,i),0);
    assert.equal(duel(i,(i+1)%3),1);
    assert.equal(duel(i,(i+2)%3),-1);
  }
  const story=new StreetStories(new Errands());
  assert.equal(story.act(3,'stay'),false);
  story.act(3,'play');story.act(3,'play');
  assert.equal(canInvite(story.data),false);
  story.act(3,'chat');
  assert.ok(canInvite(story.data));
  assert.equal(story.act(0,'invite'),false);
  assert.ok(story.act(3,'invite'));
  assert.ok(story.act(3,'walk'));
  story.act(3,'friends');
  assert.equal(story.act(3,'stay'),false);
  assert.equal(story.act(3,'invite'),false);
});

test('demo rail service is bidirectional and drops off short of every delivery',()=>{
  assert.equal(routesFrom(1).length,3);
  assert.equal(routesFrom(0).length,5);
  assert.ok(closestStop(avenueStart).station===stops[0]);
  for(const start of stops)for(const route of routesFrom(start.i)) {
    assert.ok(routesFrom(route.to.i).some(r=>r.to===start&&r.service===route.service));
    const ride={...route,duration:10};
    assert.equal(travelPosition(ride,0).x,start.x);
    assert.ok(Math.abs(travelPosition(ride,15).x-route.to.x)<1e-9);
    const order=stationOrder(route),ledger=new Errands();
    ledger.begin(order,1);
    ledger.update(1,route.to,0);
    assert.equal(ledger.count,0);
    assert.ok(Math.abs(Math.abs(order.goal.x-route.to.x)*metres(route.to)-17)<0.02);
    ledger.update(1,order.goal,0);
    ledger.update(1,order.goal,0);
    assert.equal(ledger.count,1);
  }
});

test('Xinyi starts facing 101 with three walk-up vehicles and an errand',()=>{
  const {roads}=avenue(),p=avenueStart,scale=metres(p);
  const lane=nearest(roads,p);
  assert.equal(lane.road.name,'信義路四段');
  assert.ok((landmark.x-p.x)*scale>1000 && landmark.z<p.z);
  assert.ok(nearest(roads,landmark).distance*scale>38);
  const fleet=parking(roads,lane,lane.heading,()=>false);
  assert.equal(new Set(fleet.map(f=>f.id)).size,3);
  assert.equal(parkedNear(fleet,fleet[0],scale),fleet[0]);
  fleet[0].parked=false;
  assert.equal(parkedNear(fleet,fleet[0],scale),null);
  assert.equal(parkedNear(fleet,fleet[1],scale),fleet[1]);
  assert.ok(planErrand(roads,fleet[1],lane.heading,()=>false));
  assert.equal(parking(roads,lane,lane.heading,()=>true).length,0);
});

test('market access depends on both distance and stopping, including reverse',()=>{
  const p={x:1,z:0}, spot={x:1.03,z:0};
  assert.ok(inMarketRange(spot,p,1000,0));
  assert.ok(!inMarketRange(spot,p,1000,-4));
  assert.ok(!inMarketRange(spot,p,2000,0));
  assert.ok(!inMarketRange(null,p,1000,0));
});

test('rings load previous courier saves and debit only once, even during flight',()=>{
  let saved=JSON.stringify({cash:76,count:1});
  const storage={getItem:()=>saved,setItem:(_,v)=>{saved=v;}};
  const wallet=new Errands(storage), game=new RingRound(wallet);
  const bottle={zone:0.42,value:1},cat={zone:0.14,value:5};
  assert.ok(game.start(false));
  assert.equal(wallet.cash,26);
  assert.ok(!game.start(false));
  assert.ok(game.toss(bottle));
  assert.ok(!game.toss(bottle));
  assert.equal(game.land(),false);
  assert.equal(game.left,4);
  for(const target of [cat,bottle,{...bottle},{...bottle}]) {
    game.advance(0.25/0.45,0);
    assert.ok(game.toss(target));
    assert.ok(game.land());
    assert.ok(!game.toss(target));
    assert.equal(game.land(),undefined);
  }
  assert.ok(!game.active);
  assert.ok(!game.start(false));
  const loaded=new Errands(storage);
  assert.equal(loaded.count,1);
  assert.equal(loaded.cash,26);
  assert.equal(loaded.best,8);
  assert.ok(loaded.luckyCat);
});

test('practice is replayable with no balance and no cosmetic or score changes',()=>{
  const wallet=new Errands(), game=new RingRound(wallet);
  assert.ok(!game.start(false));
  assert.ok(game.start(true));
  for(let i=0;i<5;i++) {
    game.advance(0.25/0.66,3);
    game.toss({value:5,zone:0.14});game.land();
  }
  assert.equal(game.score,25);
  assert.equal(wallet.cash,0);
  assert.equal(wallet.best,0);
  assert.equal(wallet.luckyCat,false);
  assert.ok(game.start(true));
});

test('county starts use the same frame as the street viewer, including islands and compass wrap',()=>{
  assert.equal(starts.length,22);
  for(const [,lat,lng] of starts) {
    const p=project(lat,lng), result=unproject(p);
    assert.ok(inRegion(lat,lng));
    assert.ok(Math.abs(result.lat-lat)<1e-9 && Math.abs(result.lng-lng)<1e-9);
    assert.ok(metres(p)>2100 && metres(p)<2300);
  }
  const north=bearing(Math.PI),east=bearing(2.5*Math.PI);
  assert.equal(north,0);assert.equal(east,90);
  const url=new URL(panoramaUrl({lat:22.99,lng:120.2,heading:east}));
  assert.equal(url.searchParams.get('viewpoint'),'22.99,120.2');
  assert.equal(url.searchParams.get('heading'),'90');
  assert.ok(!url.searchParams.has('key'));
});

test('a seam keeps both tiles; late old replies never replace a new trip',async()=>{
  const requests=[];
  let changes=0;
  const stream=new StreetStream(()=>changes++,(tile,signal)=>new Promise(resolve=>requests.push({tile,signal,resolve})));
  const a={x:13600.99,z:7100.5}, b={x:13601.01,z:7100.5};
  assert.equal(visibleTiles(a,300).length,2);
  stream.update(a);stream.update(b);
  assert.equal(requests.length,2);
  stream.update({x:13720.5,z:7020.5});
  assert.equal(requests.length,3);
  for(const r of requests.slice(0,2))assert.ok(r.signal.aborted);
  for(const r of requests.reverse())r.resolve({id:r.tile.key});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(changes,1);
  assert.deepEqual(stream.active.map(s=>s.data.id),['13720/7020']);
  stream.reset();
});

// Hand-encoded MVT line with a negative delta and a separate label layer.
test('Shortbread streets join across the tile edge and decode UTF-8 labels',()=>{
  const field=(tag,data)=>[tag*8+2,data.length,...data];
  const str=s=>[...new TextEncoder().encode(s)];
  const layer=(name,key,value,start)=>field(3,[
    ...field(1,str(name)),
    ...field(2,[...field(2,[0,0]),24,2,...field(4,[9,start,16,10,8,3])]),
    ...field(3,str(key)),...field(4,field(1,str(value))),40,16,120,2
  ]);
  const bytes=new Uint8Array([...layer('streets','kind','primary',28),...layer('street_labels','name','民生路',28)]);
  const first=decodeTile(bytes,{x:12,z:20}).roads;
  assert.equal(first[0].name,'民生路');
  assert.equal(first[0].width,14);
  assert.deepEqual(first[0].b,{x:13.125,z:20.375});
  assert.equal(nearest(first,{x:13,z:20.4375}).distance,0);
  assert.throws(()=>decodeTile(bytes.slice(0,-2),{x:12,z:20}));
});

test('road users brake for a rider in lane, choose a legal turn and allow backing away',()=>{
  const road={a:{x:0,z:0},b:{x:0,z:10},width:8};
  const actor={road,dir:1,heading:0,x:0,z:0,half:2,radius:1,cruise:8,active:true};
  const player={active:true,x:0,z:4,half:1,radius:0.5};
  assert.equal(safeSpeed(actor,[player],1),0);
  assert.equal(safeSpeed(actor,[{...player,x:4}],1),8);
  const turn={a:road.b,b:{x:10,z:10},width:8};
  const noEntry={a:road.b,b:{x:0,z:20},width:8,oneway:-1};
  assert.equal(nextRoad(actor,[road,turn,noEntry],1).road,turn);
  const crowd=Object.create(Neighbours.prototype);
  crowd.actors=[actor];
  assert.ok(crowd.blocksMove({x:0,z:-3},{x:0,z:-2},1));
  assert.ok(!crowd.blocksMove({x:0,z:-2},{x:0,z:-2.1},1));
  crowd.near={type:2,visits:0};
  crowd.talk();assert.match(crowd.caption,/豆花/);
});

test('courier directions follow a legal turn and reject blocked and wrong-way exits',()=>{
  const p=project(25.04,121.55),m=metres(p);
  const at=(x,z)=>({x:p.x+x/m,z:p.z+z/m});
  const roads=[
    {a:p,b:at(0,40),width:8,oneway:1,name:'甲路'},
    {a:at(0,40),b:at(180,40),width:8,oneway:1,name:'乙路'}
  ];
  const plan=()=>planErrand(roads,p,0,()=>false);
  const route=plan();
  assert.ok(Math.abs(route.length-155)<0.01);
  assert.equal(route.name,'乙路');
  assert.ok(guidance(route,p,0).includes('左轉'));
  assert.ok(guidance(route,at(-22,2),0).includes('偏離路線'));
  assert.equal(planErrand(roads,p,0,q=>q.z>at(0,20).z),null);
  roads[1].oneway=-1;
  assert.equal(plan(),null);
});

test('passing through a delivery circle resets the hold, and a receipt pays only once',()=>{
  let saved;
  const storage={getItem:()=>saved,setItem:(_,value)=>{saved=value;}};
  const ledger=new Errands(storage);
  const goal=project(25.04,121.55),route={goal,length:155};
  assert.ok(ledger.begin(route,0));
  assert.equal(ledger.begin(route,1),false);
  ledger.update(0.6,goal,0);
  ledger.update(0.1,goal,-12);
  ledger.update(0.5,goal,0);
  assert.equal(ledger.count,0);
  ledger.update(0.4,goal,0);
  ledger.update(2,goal,0);
  assert.equal(ledger.cash,76);
  assert.equal(new Errands(storage).count,1);
  const next=new Errands(storage);
  next.begin(route,1);
  next.update(50,goal,10,true);
  next.update(1,goal,0);
  assert.equal(next.cash,127);
  assert.equal(next.count,2);
});

test('night market carts stay clear of streets and skip a blocked sidewalk',()=>{
  const p=project(25.04,121.55),m=metres(p);
  const roads=[{a:{...p,x:p.x-30/m},b:{...p,x:p.x+30/m},width:8}];
  const spot=cartSpot(roads,p,q=>q.z>p.z);
  assert.ok(spot.z<p.z);
  assert.ok(nearest(roads,spot).distance*m>5.35);
  assert.equal(cartSpot(roads,p,()=>true),null);
});

import { SideTrips, direction } from '../src/tour/SideTrips.js';

test('side jobs require the clue, save once and do not replace an active delivery',()=>{
  let data;
  const store={getItem:()=>data,setItem:(_,s)=>{data=s;}};
  const wallet=new Errands(store),board=new SideTrips(wallet);
  wallet.begin({length:100},0);
  const order=wallet.job;
  assert.equal(board.start(0,false),true);
  assert.equal(board.start(1,true),false);
  assert.equal(board.advance('film'),0);
  assert.equal(board.advance('clue'),0);
  assert.equal(board.advance('film'),90);
  assert.equal(board.advance('film'),0);
  assert.equal(wallet.job,order);
  assert.equal(wallet.count,0);
  const reload=new Errands(store),next=new SideTrips(reload);
  assert.equal(reload.cash,90);
  assert.equal(next.reward(0),45);
  next.start(1,false);
  assert.equal(next.advance('clue'),0);
  assert.equal(next.advance('taxi'),120);
  assert.equal(reload.sideStamps,3);
});

test('rail relay counts two distinct services in either order and can be cancelled',()=>{
  const board=new SideTrips(new Errands());
  assert.equal(board.start(2,false),false);
  board.start(2,true);board.advance('捷運');board.reset();
  board.start(2,true);
  assert.equal(board.advance('台鐵快車'),0);
  assert.equal(board.advance('台鐵快車'),0);
  assert.equal(board.advance('捷運'),180);
  board.start(2,true);
  assert.equal(board.advance('捷運'),0);
  assert.equal(board.advance('台鐵快車'),90);
  assert.equal(direction({x:0,z:0},{x:0,z:1},Math.PI/2,12),'右側 12 m');
});

import { TeaOrders, orders, restoreTea, sweetness } from '../src/tour/TeaOrders.js';
import { Sprint, courses, settleSprint, restoreRecords } from '../src/tour/Sprint.js';

test('tea orders are gated by friendships and resolve independently of errands',()=>{
  let data;
  const storage={getItem:()=>data,setItem:(_,s)=>{data=s;}};
  const w=new Errands(storage),tea=new TeaOrders(w);
  w.begin({length:300},0);const job=w.job;
  assert.equal(tea.unread(),1);
  assert.equal(tea.accept(1),false);
  w.story.stamps=4;
  assert.equal(tea.unread(),3);
  w.story.angry=4;
  assert.equal(tea.accept(1),false);
  w.story.angry=0;
  assert.equal(tea.accept(0),true);
  assert.equal(tea.accept(1),false);
  assert.equal(tea.mix(1,2,50),false);
  assert.equal(tea.mix(2,0,39),false);
  assert.equal(tea.mix(2,0,50),true);
  assert.equal(tea.deliver(2),0);
  assert.equal(tea.deliver(1),110);
  assert.equal(tea.deliver(1),0);
  assert.equal(w.job,job);
  const reload=new Errands(storage);
  assert.equal(reload.cash,110);
  assert.equal(new TeaOrders(reload).accept(0),false);
  for(let i=1;i<4;i++){
    const o=orders[i];
    assert.equal(tea.accept(i),true);
    assert.equal(tea.mix(o.tea,o.extra,o.sugar+8),true);
    assert.equal(tea.deliver(o.id),o.pay);
  }
  assert.equal(w.tea.done,15);
  assert.equal(w.tea.perfect,1);
  assert.equal(tea.unread(),0);
  assert.deepEqual(restoreTea({done:42,read:NaN,perfect:15}),{done:0,read:0,perfect:0});
  assert.deepEqual([0,1000,2000,3000].map(sweetness),[0,50,100,50]);
});

test('both sprint courses can be cleared, settle once and keep the best time',()=>{
  for(const [i,course] of courses.entries()){
    const wallet=new Errands();
    const r=new Sprint(i);
    for(let n=0;!r.finished&&n<3600;n++){
      const delta=course.lanes[r.next]-r.z;
      r.step(.02,{w:true,d:delta>.55,a:delta<-.55});
    }
    assert.equal(r.won,true);
    assert.equal(r.hits,course.lanes.length);
    assert.equal(settleSprint(wallet,i,r),course.prize+5*r.hits);
    assert.equal(settleSprint(wallet,i,r),0);
    assert.equal(wallet.records[i],r.split);
    const late=new Sprint(i);late.step(70,{});
    assert.equal(late.finished,true);assert.equal(late.won,false);
    assert.equal(settleSprint(wallet,i,late),0);
    const straight=new Sprint(i);straight.step(60,{w:true});
    assert.ok(straight.penalty>0);
  }
  assert.deepEqual(restoreRecords([-2,Infinity]),[0,0]);
});

import {regions,districtMap} from '../src/tour/Regions.js';
import {games,BoothRound,award,stampCount,restorePassport} from '../src/tour/Passport.js';

test('21 new districts have accessible starts, taxi stops and uninterrupted sprint lanes',()=>{
  assert.equal(new Set(regions.map(r=>r.name)).size,22);
  for(const r of regions.slice(1)){
    const map=districtMap(r);
    assert.ok(map.blocks.length&&map.trees.length);
    const origin=nearest(map.roads,r.origin);
    assert.equal(origin.road.name,r.road);
    assert.ok(parking(map.roads,origin,origin.heading,()=>false).length);
    assert.ok(planErrand(map.roads,r.origin,origin.heading,()=>false,0));
    for(const stop of r.stops)assert.ok(nearest(map.roads,stop).distance*r.scale<12);
    for(let x=0;x<1120;x+=5)assert.ok(nearest(map.roads,r.at(x,0)).distance*r.scale<.01);
    for(let j=0;j<2;j++){
      const race=new Sprint(j,r.id);
      for(let n=0;n<2600&&!race.finished;n++){
        const drift=race.lanes[race.next]-race.z;
        race.step(.02,{w:true,d:drift>.6,a:drift<-.6});
      }
      assert.ok(race.won,r.name);
    }
  }
});

test('night market has cooldowns, moving fish and matched cards that cannot score twice',()=>{
  const balloons=new BoothRound(regions[0]);balloons.tick(0);
  assert.equal(balloons.hit(0),2);assert.equal(balloons.hit(0),undefined);
  assert.equal(balloons.hit(3),-2);assert.equal(balloons.score,0);
  const fish=new BoothRound(regions[2]);fish.fish[0].phase=.5;
  assert.equal(fish.hit(0),1);assert.equal(fish.hit(0),undefined);
  fish.tick(1);assert.notEqual(fish.fishX(fish.fish[0]),320);
  const pair=new BoothRound(regions[1]);
  pair.hit(0);pair.hit(0);assert.equal(pair.score,0);
  pair.hit(pair.deck.lastIndexOf(pair.deck[0]));
  assert.equal(pair.score,1);
  for(let i=0;i<6;i++){
    pair.hit(pair.deck.indexOf(i));pair.hit(pair.deck.lastIndexOf(i));
  }
  assert.equal(pair.score,6);assert.equal(pair.left,0);
});

test('each stamp and milestone pays once, records survive wallet reload and reject invalid saves',()=>{
  let data;
  const storage={getItem:()=>data,setItem:(_,s)=>{data=s;}};
  const wallet=new Errands(storage);
  for(const r of regions){
    const round=new BoothRound(r);
    assert.equal(award(wallet,round),null);
    round.score=games[r.game].goal;round.tick(60);
    assert.equal(award(wallet,round).fresh,true);
    assert.equal(award(wallet,round),null);
  }
  assert.equal(wallet.cash,22*120+3000);
  const again=new Errands(storage);
  assert.equal(stampCount(again.tour),22);
  const replay=new BoothRound(regions[2]);replay.score=7;replay.tick(30);
  assert.equal(award(again,replay).pay,25);
  assert.equal(stampCount(restorePassport({scores:[-2,Infinity,'9']})),0);
});

import {district,adjacent,crossing,loop,islands,mode,redirect,credit} from '../src/tour/IslandRoad.js';
import {intercityView} from '../src/tour/IntercityView.js';

test('mainland loop joins all 19 districts in both directions without bouncing',()=>{
  assert.equal(new Set([...loop,...islands]).size,22);
  assert.equal(loop.length,19);
  for(const dir of [-1,1]){
    let id=0;
    const visited=new Set();
    for(let i=0;i<loop.length;i++){
      visited.add(id);
      const city=district(id),gate=city.gates.find(g=>g.dir===dir);
      const next=adjacent(id,dir);
      assert.equal(adjacent(next,-dir),id);
      assert.equal(crossing(city,city.at(gate.edge-dir*.1,3)),null);
      assert.equal(crossing(city,city.at(gate.edge+dir*.3,19)),null);
      for(const lateral of [-11,-3,0,4,11]){
        const p=city.at(gate.edge+dir*.35,lateral);
        const handoff=crossing(city,p);
        assert.equal(handoff.to.id,next);
        const {to,point}=handoff;
        assert.ok(Math.abs(to.z(point)-lateral)<.001);
        assert.ok(nearest(to.data.roads,point).distance*to.scale<12);
        assert.equal(crossing(to,point),null);
        const back=crossing(to,to.at(to.x(point)-dir*.6,lateral));
        assert.equal(back.to.id,id);
      }
      id=next;
    }
    assert.equal(id,0);assert.equal(visited.size,19);
  }
  for(const id of islands){
    assert.equal(district(id).gates.length,0);
    assert.equal(mode(id,0),'渡輪');
  }
  assert.equal(mode(0,2),'高鐵');
  assert.equal(mode(0,18),'火車');
});

test('road awards are unique across direction changes, reloads and the full loop',()=>{
  let data;
  const storage={getItem:()=>data,setItem:(_,v)=>{data=v;}};
  const w=new Errands(storage);
  assert.equal(credit(w,0,19),0);
  for(const id of loop){
    const to=adjacent(id,1);
    assert.equal(credit(w,id,to),id===loop.at(-1)?1620:120);
    assert.equal(credit(w,to,id),0);
    assert.equal(credit(new Errands(storage),id,to),0);
  }
  assert.equal(w.cash,3780);
});

test('cross-city delivery redirects retain item, contact damage, payout, and elapsed time',()=>{
  const w=new Errands();w.begin({length:140},1);
  const j=w.job;
  j.hold=.75;j.elapsed=40;j.clean=false;
  const pay=j.pay,item=j.item;
  for(const id of [...loop,...islands]){
    const city=district(id);
    for(const [x,dir] of [[0,1],[-380,1],[1520,-1]]){
      redirect(j,city,city.at(x,4),dir);
      assert.equal(j.item,item);assert.equal(j.pay,pay);
      assert.equal(j.clean,false);assert.equal(j.elapsed,40);assert.equal(j.hold,0);
      assert.ok(nearest(city.data.roads,j.goal).distance*city.scale<=5.51);
      assert.ok(j.path.length&&j.path[0].length>0);
    }
  }
  w.update(.81,j.goal,0);w.update(.81,j.goal,0);
  assert.equal(w.count,1);assert.equal(w.cash,pay);
});

test('intercity trains and ferry produce distinct finite camera scenes',()=>{
  const view=intercityView();
  let frames=0;
  for(const transport of ['火車','高鐵','渡輪'])for(const t of [0,.5,1]){
    view({render(scene,camera){
      assert.ok(camera.position.toArray().every(Number.isFinite));
      assert.ok(scene.children.length>3);frames++;
    }},transport,t,.7);
  }
  assert.equal(frames,9);
});

import {CollectionRide,SortRun,restoreCleanup} from '../src/tour/Cleanup.js';

test('collection truck pulls over three times within all 22 districts and honours both directions',()=>{
  for(const id of [...loop,...islands]){
    const city=district(id),[lo,hi]=city.ends;
    for(const x of [lo-95,lo+20,0,hi-40,hi+95])for(const sign of [-1,1]){
      const p=city.at(x,0),ride=new CollectionRide(city,p,sign*Math.PI/2);
      const seen=new Set();
      for(let i=0;i<1600&&!ride.finished;i++){
        ride.update(.1,p);
        if(!ride.wait)continue;
        seen.add(ride.index);
        assert.ok(ride.x>lo&&ride.x<hi);
        assert.ok(ride.ready(ride.target,0));assert.ok(!ride.ready(ride.target,5));
        assert.ok(!ride.ready(city.at(ride.x+13,ride.z),0));
      }
      assert.equal(seen.size,3);assert.ok(ride.finished);
      assert.ok(!ride.ready(ride.target,0));
    }
  }
});
test('truck waits for riders and red lights, allows backing away and releases after service',()=>{
  const city=district(0),r=new CollectionRide(city,city.at(0),Math.PI/2);
  const start=r.x,a=city.at(start-4.5,r.z),b=city.at(start-3.9,r.z);
  assert.ok(r.blocks(a,b));assert.ok(!r.blocks(b,a));
  r.update(1,city.at(start+4,r.z));r.update(1,a,0);
  assert.equal(r.x,start);
  r.update(1,a);assert.ok(r.x>start);
});
test('sorting includes all bins and eight distinct items, penalizes mistakes and rejects late answers',()=>{
  const run=new SortRun(5);
  assert.equal(new Set(run.hand.map(c=>c.name)).size,8);
  assert.equal(new Set(run.hand.map(c=>c.bin)).size,3);
  assert.equal(run.choose(5),null);assert.ok(run.choose(run.hand[0].bin).hit);
  assert.ok(!run.choose((run.hand[1].bin+1)%3).hit);
  assert.equal(run.remaining,18);assert.equal(run.streak,0);
  run.update(18);assert.ok(run.done);assert.equal(run.choose(0),null);
  const w=new Errands();assert.equal(run.settle(w).amount,0);
  assert.equal(w.cash,0);
});
test('cleanup bonus is local, paid once, persists with orders and does not alter stamps or parcel',()=>{
  let data;
  const store={getItem:()=>data,setItem:(_,v)=>{data=v;}};
  const w=new Errands(store);w.begin({length:100},0);const order=w.job;
  function play(id,n){
    const run=new SortRun(id);
    assert.equal(run.settle(w),undefined);
    for(const [i,c] of run.hand.entries())run.choose(i<n?c.bin:(c.bin+1)%3);
    const result=run.settle(w),balance=w.cash;
    assert.equal(run.settle(w),result);assert.equal(w.cash,balance);
    return result.amount;
  }
  assert.equal(play(0,6),170);assert.equal(play(0,8),140);assert.equal(play(0,8),80);
  assert.equal(play(19,8),240);assert.equal(w.job,order);assert.equal(w.count,0);
  assert.equal(w.links.some(Boolean),false);
  const restored=new Errands(store);assert.equal(restored.cash,630);
  assert.deepEqual(restored.cleanup,w.cleanup);assert.equal(restored.cleanup[19],8);
  assert.deepEqual(restoreCleanup([-2,10,1.5,8]).slice(0,5),[0,0,0,8,0]);
});

import {restoreTuning,estimate,install,tune,valueText} from '../src/tour/Tuning.js';
import {RIDE_IDS,buildRide,repaintRide,installRides} from '../src/models/RideModels.js';

test('workshop bills only new levels and colors, keeps the current job and allows free refits',()=>{
  let data;
  const store={getItem:()=>data,setItem:(_,v)=>{data=v;}};
  const w=new Errands(store);w.begin({length:120},0);
  const job=w.job,kit={levels:[1,2,0,1],color:2};
  assert.equal(estimate(w.tuning,kit),620);
  w.cash=619;assert.equal(install(w,kit),false);
  assert.deepEqual(w.tuning,restoreTuning());assert.equal(w.cash,619);
  w.cash=620;assert.ok(install(w,kit));assert.equal(w.cash,0);
  assert.equal(w.job,job);assert.equal(install(w,kit),false);
  assert.deepEqual(new Errands(store).tuning,w.tuning);
  assert.equal(estimate(w.tuning,{levels:[2,2,0,1],color:2}),220);
  assert.ok(install(w,{levels:[0,0,0,0],color:0}));assert.ok(install(w,kit));
  assert.equal(w.cash,0);assert.equal(estimate(w.tuning,{levels:[0,0,-1,0],color:2}),null);
});
test('old saves use stock parts and corrupt selections cannot exceed ownership',()=>{
  const w=new Errands({getItem:()=>JSON.stringify({cash:135,count:4})});
  assert.equal(w.cash,135);assert.deepEqual(w.tuning.levels,[0,0,0,0]);
  const t=restoreTuning({levels:[2,2,-1,12],owned:[1,3,1,2],colors:[false,1],color:1});
  assert.deepEqual(t.levels,[1,0,0,0]);assert.equal(t.color,0);
  assert.equal(estimate(t,{levels:[1,2,1,2],color:200}),null);
});
test('performance profiles use absolute settings, avoiding cumulative boosts after swapping rides',()=>{
  const r={};tune(r,[2,2,2,2]);tune(r,[2,2,2,2]);
  assert.ok(Math.abs(r.acceleration-23.4)<.0001);
  assert.equal(r.brakeForce,35.84);assert.equal(r.steerAgility,1.24);
  assert.equal(r.maxSpeed,32);assert.equal(valueText(3,2),'79 km/h');
  tune(r,[0,0,0,0]);assert.deepEqual(r,{acceleration:18,brakeForce:28,steerAgility:1,maxSpeed:20});
});
test('all ten rides can change body color and restore the original paint without altering neighboring bikes',()=>{
  const make=id=>{
    const obj=new Scene(),{kit,stem}=buildRide(id,{materials:{}});
    obj.add(kit,stem);obj.userData.vehicleId=id;return obj;
  };
  function vertices(obj){
    const list=[];
    obj.traverse(m=>{if(m.geometry?.attributes.color)list.push(m.geometry.attributes.color.array.slice());});
    return list;
  }
  assert.equal(RIDE_IDS.length,10);
  for(const id of RIDE_IDS){
    const a=make(id),b=make(id),before=vertices(a);
    repaintRide(a,0xffb316);
    assert.ok(vertices(a).some((v,i)=>v.some((n,k)=>n!==before[i][k])),id);
    assert.deepEqual(vertices(b),before);
    repaintRide(a,0x13b886);repaintRide(a,null);
    assert.deepEqual(vertices(a),before);
  }
});

import {MarketBlock,Spar,blockHint,restoreBlock,standing,stops as blockStops,allowed,directions,distance as blockGap} from '../src/tour/MarketBlock.js';

function marketSession(cash=0){
  let saved;
  const storage={getItem:()=>saved,setItem:(_key,json)=>{saved=json;}};
  const w=new Errands(storage);
  w.cash=cash;
  const m=new MarketBlock(w);
  return {w,m,reload:()=>new Errands(storage)};
}
function pursue(m,friend=true){
  if(friend)m.act('friend');
  assert.ok(m.act('run'));
  for(let i=0;i<170;i++){
    const d=blockGap(m.p,m.runner);
    if(d<1.9)break;
    m.step(.02,{x:(m.runner.x-m.p.x)/d,z:(m.runner.z-m.p.z)/d,sprint:true});
  }
  assert.equal(m.act('stop'),true);
}
test('old saves keep the same story, cash, collection and job when entering a market',()=>{
  const {m,w,reload}=marketSession(25);
  w.story.met=2;w.job={elapsed:14};w.save();
  for(let i=0;i<150;i++)m.step(.02,{z:-1,x:0});
  assert.deepEqual(restoreBlock({wins:-1,losses:3.2,best:Infinity,debt:'true',result:'fake'}),restoreBlock());
  assert.equal(reload().cash,25);assert.equal(w.job.elapsed,14);assert.equal(w.story.met,2);
  assert.deepEqual(reload().pool,w.pool);
});
test('walking routes to all four corners avoid the fruit carts and store counter',()=>{
  for(const a of [...Object.values(blockStops),{x:0,z:-26}])for(const b of Object.values(blockStops)){
    const path=directions(a,b);
    assert.ok(path.every(t=>allowed(t.x,t.z)));
    assert.ok(blockGap(path.at(-1)||a,b)<.41);
  }
  assert.equal(allowed(0,-10),false);
  assert.equal(allowed(4,-5),false);
});
test('chase requires close range, times out and permits a retry',()=>{
  const {m,w}=marketSession();
  assert.ok(m.act('run'));assert.ok(!m.act('stop'));assert.ok(!m.act('sell'));
  let last;
  for(let i=0;i<500;i++)last=m.step(.02)||last;
  assert.equal(last,'lost');assert.equal(w.cash,0);
  pursue(m,false);assert.equal(m.phase,'deal');
});
test('returning the bag requires the owner, rewards once and persists the discount',()=>{
  const {m,w,reload}=marketSession();pursue(m);
  assert.ok(m.act('take'));assert.ok(!m.act('deliver'));
  Object.assign(m.p,blockStops.sunny);assert.ok(m.act('deliver'));
  assert.ok(!m.act('sell'));assert.ok(!m.act('deliver'));
  assert.equal(w.cash,180);assert.equal(reload().story.met,8);assert.equal(m.price,10);
  assert.match(blockHint(reload().block),/底片/);
  assert.equal(standing(reload().block),2);
  pursue(m,false);assert.equal(m.phase,'finish');assert.ok(!m.act('sell'));assert.ok(m.act('record'));assert.equal(w.cash,180);
});
test('the bribe changes the street dialogue and must be surrendered to try again',()=>{
  const {m,w,reload}=marketSession();pursue(m);assert.ok(m.act('sell'));
  assert.equal(w.cash,300);assert.equal(standing(reload().block),-2);assert.ok(!m.act('run'));
  assert.match(blockHint(w.block),/封口費/);assert.ok(!m.act('sell'));
  w.cash=299;assert.ok(!m.act('apologise'));w.cash=300;
  assert.ok(m.act('apologise'));assert.equal(w.cash,0);assert.ok(m.act('run'));
});
test('an angry local will not volunteer until the street dispute is resolved',()=>{
  const {m,w}=marketSession();w.story.angry=12;
  assert.ok(!m.act('friend'));assert.ok(!m.act('run'));
  const people=new StreetStories(w);people.act(2,'sorry');people.act(3,'sorry');
  assert.ok(m.act('friend'));assert.ok(m.act('run'));
});
test('store requires pickup and payment, returning a bottle costs nothing',()=>{
  const {m,w,reload}=marketSession(20);assert.ok(!m.act('pick'));
  Object.assign(m.p,blockStops.tea);assert.ok(m.act('pick'));assert.ok(!m.act('buy'));
  assert.ok(m.act('put'));assert.equal(w.cash,20);
  assert.ok(m.act('pick'));Object.assign(m.p,blockStops.till);
  assert.ok(m.act('buy'));assert.equal(reload().cash,0);assert.ok(!m.act('buy'));
  for(let i=0;i<150;i++)m.step(.02,{x:0,z:1,sprint:true});
  assert.ok(m.boost>50);assert.ok(m.energy>.7);assert.equal(m.phase,'walk');
});
test('guard follows unpaid shopper, takes the drink back and cannot overdraw cash',()=>{
  const {m,w,reload}=marketSession(12);
  Object.assign(m.p,blockStops.tea);m.act('pick');
  Object.assign(m.p,{x:4.15,z:-.46});assert.equal(m.step(.02,{x:0,z:1}),'alarm');
  assert.equal(reload().block.debt,true);let last;
  for(let i=0;i<160;i++)last=m.step(.02)||last;
  assert.equal(last,'caught');assert.equal(w.cash,0);assert.equal(m.fine,12);
  assert.equal(reload().block.debt,false);assert.equal(m.boost,0);
});
test('escaping leaves a persistent shop debt until the player pays it back',()=>{
  const {m,reload}=marketSession(80);
  Object.assign(m.p,blockStops.tea);m.act('pick');Object.assign(m.p,{x:4.1,z:-.47});
  assert.equal(m.step(.02,{x:0,z:1}),'alarm');
  let result;
  for(let i=0;i<120&&!result;i++){
    const d=blockGap(m.p,blockStops.exit);
    result=m.step(.02,{x:-m.p.x/d,z:(8.4-m.p.z)/d,sprint:true});
  }
  assert.equal(result,'escaped');const fresh=new MarketBlock(reload());
  Object.assign(fresh.p,blockStops.tea);assert.ok(!fresh.act('pick'));
  Object.assign(fresh.p,blockStops.till);assert.ok(fresh.act('repay'));assert.equal(reload().cash,40);
  assert.ok(!fresh.act('repay'));assert.equal(reload().block.debt,false);
});
test('boxing differentiates a late parry, a held block and an unguarded hit',()=>{
  for(const [delay,expect] of [[70,'parry'],[0,'block'],[110,'hurt']]){
    const f=new Spar();let event;
    for(let i=0;i<100;i++)event=f.step(.02,{block:i>=delay})||event;
    assert.equal(event,expect);assert.equal(f.hp,expect==='hurt'?4:5);
    if(expect==='parry'){assert.equal(f.step(.02,{hit:true}),'counter');assert.equal(f.foe,2);}
  }
});
test('boxing win, loss and rematch are settled once, with no charge on defeat',()=>{
  const {m,w,reload}=marketSession();
  assert.ok(m.act('box'));assert.ok(!m.act('result'));
  for(let i=0;i<800;i++)m.step(.02,{hit:i%31===0});
  assert.equal(m.fight.result,'win');assert.ok(m.act('result'));assert.ok(!m.act('result'));
  assert.equal(w.cash,160);assert.ok(m.act('box'));assert.equal(m.fight.max,6);
  for(let i=0;i<1800;i++)m.step(.02,{block:true});
  assert.equal(m.fight.result,'loss');assert.ok(m.act('result'));
  assert.equal(reload().block.losses,1);assert.equal(w.cash,160);
});

