import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMinimapWindow} from '../minimap-window.js';
const make=(x,z,size=18,tag='bldg')=>({x0:x,x1:x+size,z0:z,z1:z+size,tag});
test('map window returns the same footprint coverage as a full scan',()=>{
 const solids=[];
 for(let x=-500;x<=500;x+=20)for(let z=-500;z<=500;z+=37)solids.push(make(x,z));
 const w=createMinimapWindow({solids});
 for(const [px,pz,rad] of [[0,0,125],[-436,-43,63],[50,101,150],[390,412,55]]){
  const found=w.pick(px,pz,rad);
  const truth=solids.filter(b=>b.x0<=px+rad&&b.x1>=px-rad&&b.z0<=pz+rad&&b.z1>=pz-rad);
  assert.equal(found.length,truth.length);
  assert.deepEqual(new Set(found),new Set(truth));
  assert.ok(w.scanned<solids.length/3);
 }
});
test('supports late footprints and negative cells without duplicate overdraw',()=>{
 const crossing=make(-40,-41,90),ignore=make(-10,0,6,'fence');
 const city={solids:[crossing,ignore]};
 const w=createMinimapWindow(city);
 assert.deepEqual(w.pick(-10,-12,80),[crossing]);
 const newFootprint=make(0,-37);
 city.solids.push(newFootprint);
 assert.deepEqual(new Set(w.pick(-5,-5,60)),new Set([crossing,newFootprint]));
 assert.deepEqual(w.pick(500,500,8),[]);
});
