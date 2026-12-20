import test from 'node:test';
import assert from 'node:assert/strict';
import { starts, project, unproject, bearing, visibleTiles, metres, nearest, inRegion } from '../src/tour/Geo.js';
import { StreetStream } from '../src/tour/Stream.js';
import { panoramaUrl } from '../src/tour/Google.js';
import { decodeTile } from '../src/tour/Shortbread.js';
import { nextRoad, safeSpeed, Neighbours } from '../src/tour/Neighbours.js';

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
