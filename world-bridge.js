// ZERO DAY world bridge using Open World MIT modules (see vendor/open-world/LICENSE).
// Map source: OpenStreetMap through Overpass, with optional Overture building enrichment.
// Terrain: AWS Terrain Tiles/Terrarium. Missing network data degrades to a flat map.
import {Frame,fromMerc} from './vendor/open-world/geo.js';
import {Terrain} from './vendor/open-world/terrain.js';
import {fetchOverture,mergeOverture} from './vendor/open-world/overture.js';
import {fetchTile} from './vendor/open-world/tiledata.js';

const Z=14,N=2**Z,EXTENT=4096;
function insideRect(poly,b){
 let lo=Infinity,hi=-Infinity,bot=Infinity,top=-Infinity;
 for(const [lon,lat] of poly){lo=Math.min(lo,lon);hi=Math.max(hi,lon);bot=Math.min(bot,lat);top=Math.max(top,lat)}
 return lo<=b[3]&&hi>=b[1]&&bot<=b[2]&&top>=b[0];
}
function nearby(existing, poly){
 const c=poly.reduce((s,p)=>(s[0]+=p[0],s[1]+=p[1],s),[0,0]).map(x=>x/poly.length);
 return existing.some(f=>{if(f.kind!=='building')return false;const p=f.points;let x=0,y=0;for(const q of p){x+=q[0];y+=q[1]}return Math.hypot((x/p.length-c[0])*74000,(y/p.length-c[1])*111320)<14});
}
export class WorldBridge {
 constructor(lat,lon){this.frame=new Frame(lat,lon);this.terrain=new Terrain(this.frame);this.over=new Map();this.baseReady=null;this.overtureActive=true;this.vector=new Map()}
 async prepare(x,y,bounds){
  const centerLat=(bounds[0]+bounds[2])/2,centerLon=(bounds[1]+bounds[3])/2;
  const [xx,zz]=this.frame.toLocal(centerLat,centerLon);
  const t=this.frame.tileAt(xx,zz,Z);
  if(!this.baseReady){const atOrigin=this.frame.tileAt(0,0,Z);this.baseReady=this.terrain.ensure(atOrigin.x,atOrigin.y).then(()=>this.terrain.setBaseAt(0,0));}
  await this.baseReady;
  await this.terrain.ensure(t.x,t.y);
 }
 async overture(tx,ty){
  const key=tx+','+ty;if(this.over.has(key))return this.over.get(key);
  const p=(async()=>{const data=await fetchOverture(Z,tx,ty);
   const d={extent:EXTENT,buildings:[],pois:[]};mergeOverture(d,data,Z,ty);
   return d.buildings.map((b,i)=>({id:'ov-'+tx+'-'+ty+'-'+i,kind:'building',height:b.h>0?b.h:b.l>0?b.l*3:9,tags:{building:b.t||'yes','building:levels':b.l||undefined,'building:colour':b.c||undefined},points:b.o.map(([u,v])=>{const [lat,lon]=fromMerc((tx+u/EXTENT)/N,(ty+v/EXTENT)/N);return [lon,lat]})}));
  })().catch(e=>{this.over.delete(key);console.warn('Overture fallback',e);return []});
  this.over.set(key,p);if(this.over.size>16)this.over.delete(this.over.keys().next().value);
  return p;
 }
 tile(tx,ty){const key=tx+','+ty;if(!this.vector.has(key)){const promise=fetchTile(Z,tx,ty).catch(e=>{this.vector.delete(key);throw e});this.vector.set(key,promise);if(this.vector.size>12)this.vector.delete(this.vector.keys().next().value)}return this.vector.get(key)}
 toGeographic(tx,ty,pts,extent){return pts.map(([u,v])=>{const [lat,lon]=fromMerc((tx+u/extent)/N,(ty+v/extent)/N);return [lon,lat]})}
 async load(bounds,fallback){
  try{
   const a=this.frame.tileAt(...this.frame.toLocal(bounds[0],bounds[1]),Z);
   const b=this.frame.tileAt(...this.frame.toLocal(bounds[2],bounds[3]),Z);
   const tiles=[];for(let tx=Math.min(a.x,b.x);tx<=Math.max(a.x,b.x);tx++)
    for(let ty=Math.min(a.y,b.y);ty<=Math.max(a.y,b.y);ty++)tiles.push([tx,ty]);
   const raws=await Promise.all(tiles.map(([x,y])=>this.tile(x,y)));
   const out=[];for(let j=0;j<tiles.length;j++){const [tx,ty]=tiles[j],d=raws[j],extent=d.extent||EXTENT;
     const put=(id,kind,pts,height=0,tags={})=>{const geo=this.toGeographic(tx,ty,pts,extent);if(geo.length>=2&&insideRect(geo,bounds))out.push({id,kind,points:geo,height,tags})};
     for(const f of d.buildings||[])put('v-'+tx+'-'+ty+'-'+f.id,'building',f.o,f.h||f.l*3||9,{building:f.t||'yes','building:levels':f.l||undefined});
     for(const f of d.roads||[])put('r-'+tx+'-'+ty+'-'+f.id,'road',f.p,0,{highway:f.t||'residential',width:f.w||undefined});
     for(let i=0;i<(d.areas||[]).length;i++){const f=d.areas[i];if(['water','wood','grass','park','farm','wetland'].includes(f.k))put('a-'+tx+'-'+ty+'-'+i,f.k==='water'?'water':'forest',f.o)}
     for(let i=0;i<(d.lines||[]).length;i++){const f=d.lines[i];put('l-'+tx+'-'+ty+'-'+i,'water',f.p)}
   }
   if(!out.length)throw Error('No vector map features');
   return out;
  }catch(e){console.warn('Vector tiles unavailable; switching to Overpass',e);return this.augment(bounds,await fallback())}
 }
 async augment(bounds,osm){
  if(!this.overtureActive)return osm;
  const west=this.frame.tileAt(...this.frame.toLocal(bounds[0],bounds[1]),Z);
  const east=this.frame.tileAt(...this.frame.toLocal(bounds[2],bounds[3]),Z);
  const jobs=[];for(let x=Math.min(west.x,east.x);x<=Math.max(west.x,east.x);x++)
    for(let y=Math.min(west.y,east.y);y<=Math.max(west.y,east.y);y++)jobs.push(this.overture(x,y));
  const results=await Promise.all(jobs);const extra=[];
  for(const list of results)for(const f of list)
   if(insideRect(f.points,bounds)&&!nearby(osm,f.points)&&!nearby(extra,f.points))extra.push(f);
  return osm.concat(extra);
 }
 height(x,z){const h=this.terrain.at(x,z);return Number.isFinite(h)?h:0}
 prune(x,z){this.terrain.prune(x,z,2600)}
}
