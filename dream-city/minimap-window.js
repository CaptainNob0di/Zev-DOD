// Keep buildings outside the minimap's clipped circle out of Canvas.
export function createMinimapWindow(city, cellSize = 64) {
  let indexed = null, count = -1;
  const cells = new Map(), output = [], seen = new Set();
  let lastScanned = 0;
  const cell = v => Math.floor(v / cellSize);
  const key=(x,z)=>x+','+z;
  function index() {
    if (city.solids === indexed && indexed.length === count) return;
    indexed = city.solids;
    count = indexed.length;
    cells.clear();
    for (const b of indexed) {
      if (b.tag !== 'bldg' || ![b.x0,b.x1,b.z0,b.z1].every(Number.isFinite)) continue;
      for (let x=cell(b.x0);x<=cell(b.x1);x++)for(let z=cell(b.z0);z<=cell(b.z1);z++){
        const k=key(x,z);
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(b);
      }
    }
  }
  return {
    pick(px,pz,radius){
      index(); output.length=0; seen.clear(); lastScanned=0;
      const l=px-radius,r=px+radius,t=pz-radius,b=pz+radius;
      for(let x=cell(l);x<=cell(r);x++)for(let z=cell(t);z<=cell(b);z++){
        const bucket=cells.get(key(x,z));
        if(!bucket)continue;
        for(const v of bucket){
          if(seen.has(v))continue;
          seen.add(v);lastScanned++;
          if(v.x0<=r&&v.x1>=l&&v.z0<=b&&v.z1>=t)output.push(v);
        }
      }
      return output;
    },
    get scanned(){return lastScanned;},
  };
}
