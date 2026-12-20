import { visibleTiles } from './Geo.js';
import { decodeTile } from './Shortbread.js';

const source=import.meta.env?.VITE_TOUR_TILES || 'https://vector.openstreetmap.org/shortbread_v1/{z}/{x}/{y}.mvt';
export async function fetchTile(tile,signal) {
  const url=source.replace('{z}',14).replace('{x}',tile.x).replace('{y}',tile.z);
  const response=await fetch(url,{signal,credentials:'omit'});
  if(!response.ok)throw Error('Tile HTTP '+response.status);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes.length>16000000)throw Error('Tile too large');
  return decodeTile(bytes,tile);
}

// Fetch only tiles intersecting the visible riding neighbourhood. Superseded
// requests cannot replace a later trip, even if a transport ignores abort().
export class StreetStream {
  constructor(changed,load=fetchTile) {
    this.changed=changed;
    this.load=load;
    this.tiles=new Map();
  }
  reset() {
    for(const slot of this.tiles.values())slot.controller.abort();
    this.tiles.clear();
  }
  update(p) {
    const wanted=visibleTiles(p,300);
    let removed=false;
    for(const [key,slot] of this.tiles) {
      if(!wanted.some(t=>t.key===key)) {
        slot.controller.abort();
        this.tiles.delete(key);
        if(!slot.pending)removed=true;
      }
    }
    for(const t of wanted) {
      if(this.tiles.has(t.key))continue;
      const slot={controller:new AbortController(),pending:true};
      this.tiles.set(t.key,slot);
      const deadline=setTimeout(()=>slot.controller.abort(),12000);
      this.load(t,slot.controller.signal).then(data=>{slot.data=data;})
        .catch(()=>{slot.failed=true;})
        .finally(()=>{
          clearTimeout(deadline);
          slot.pending=false;
          if(this.tiles.get(t.key)===slot)this.changed();
        });
    }
    if(removed)this.changed();
  }
  get active() {return [...this.tiles.values()];}
}
