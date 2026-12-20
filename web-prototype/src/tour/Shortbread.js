// Small, read-only subset of the Mapbox Vector Tile 2.1 wire format.
// https://github.com/mapbox/vector-tile-spec/blob/master/2.1/vector_tile.proto
// Coordinates are fractional XYZ tiles (z14). Keep buffered geometry at
// boundaries for roads, but own each building only in its centre tile.
const utf8 = new TextDecoder();
class Reader {
  constructor(bytes) { this.bytes=bytes; this.i=0; }
  get more() { return this.i<this.bytes.length; }
  uint() {
    let value=0;
    for(let shift=0;shift<70 && this.more;shift+=7) {
      const b=this.bytes[this.i++];
      value+=(b&127)*2**shift;
      if(b<128)return value;
    }
    throw Error('Invalid vector tile integer');
  }
  take(n) {
    const start=this.i;
    if(!Number.isSafeInteger(n)||n<0||start+n>this.bytes.length)throw Error('Invalid tile size');
    this.i+=n;
    return this.bytes.subarray(start,this.i);
  }
  fields(visit) {
    while(this.more) {
      const tag=this.uint(), field=tag>>>3;
      switch(tag&7) {
        case 0:visit(field,this.uint());break;
        case 1:this.take(8);break;
        case 2:visit(field,this.take(this.uint()));break;
        case 5:this.take(4);break;
        default:throw Error('Unknown vector tile wire type');
      }
    }
  }
}

const delta=n=>(n>>>1)^-(n&1);
function paths(bytes,extent,tile,emit) {
  let x=0,z=0,pts=[];
  const stream=new Reader(bytes);
  while(stream.more) {
    const cmd=stream.uint(), op=cmd&7, count=cmd>>>3;
    if(op===7)continue;
    if((op!==1 && op!==2)||count===0)throw Error('Invalid vector path');
    for(let i=0;i<count;i++) {
      if(op===1 && pts.length) {emit(pts);pts=[];}
      x+=delta(stream.uint()); z+=delta(stream.uint());
      pts.push({x:tile.x+x/extent,z:tile.z+z/extent});
    }
  }
  if(pts.length)emit(pts);
}

const widths={motorway:18,trunk:15,primary:14,secondary:11,tertiary:9,
  residential:7,unclassified:6,service:5,living_street:5,track:4,road:6};
const supported=new Set(['streets','street_labels','buildings','ocean','water_polygons']);

export function decodeTile(bytes,tile) {
  const roads=[],blocks=[],water=[],names=new Map();
  const key=p=>Math.round(p.x*4096)+','+Math.round(p.z*4096);
  new Reader(bytes).fields((field,chunk)=>{
    if(field!==3)return;
    let layer,extent=4096;
    const features=[],keys=[],values=[];
    new Reader(chunk).fields((n,v)=>{
      if(n===1)layer=utf8.decode(v);
      if(n===2)features.push(v);
      if(n===3)keys.push(utf8.decode(v));
      if(n===4) {
        let value;
        new Reader(v).fields((k,data)=>{value=k===1?utf8.decode(data):data;});
        values.push(value);
      }
      if(n===5)extent=v;
    });
    if(!supported.has(layer)||!extent)return;
    for(const feature of features) {
      let geometry,type;
      const attrs=Object.create(null);
      new Reader(feature).fields((n,v)=>{
        if(n===2) {
          const tags=new Reader(v);
          while(tags.more)attrs[keys[tags.uint()]]=values[tags.uint()];
        }
        if(n===3)type=v;
        if(n===4)geometry=v;
      });
      if(!geometry)continue;
      const kind=String(attrs.kind||'').replace(/_link$/,'');
      if(layer==='streets' && (type!==2 || !Object.hasOwn(widths,kind) || attrs.rail===1))continue;
      paths(geometry,extent,tile,points=>{
        if(layer==='street_labels') {
          const label=attrs.name || attrs.ref;
          if(label)for(const p of points)names.set(key(p),label);
        } else if(layer==='streets') {
          for(let i=1;i<points.length;i++) {
            const a=points[i-1],b=points[i];
            if(a.x!==b.x || a.z!==b.z)roads.push({a,b,width:widths[kind],name:'',
              oneway:attrs.oneway_reverse===1?-1:attrs.oneway===1?1:0});
          }
        } else if(type===3 && points.length>=3) {
          if(layer!=='buildings') {water.push(points);return;}
          let x=0,z=0,area=0;
          for(let i=0;i<points.length;i++) {
            const a=points[i],b=points[(i+1)%points.length];
            x+=a.x; z+=a.z;
            area+=(a.x-tile.x)*(b.z-tile.z)-(b.x-tile.x)*(a.z-tile.z);
          }
          if(area<=0 || Math.floor(x/points.length)!==tile.x || Math.floor(z/points.length)!==tile.z)return;
          // Shortbread has footprints, not measured heights.
          blocks.push({points,height:4+3*(1+Math.floor(area*2e7)%7)});
        }
      });
    }
  });
  for(const r of roads)r.name=names.get(key(r.a))||names.get(key(r.b))||'';
  return {roads,blocks,water};
}
