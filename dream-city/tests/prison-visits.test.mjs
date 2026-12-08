import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPrisonVisits, VISIT_MS } from '../prison-visits.js';

function setup() {
  let at=1000, atDesk=true, yard=true, online=true, visits=0;
  const queue=[], notes=[], exits=[];
  const make = id => createPrisonVisits({self:id,boothCount:4,online:()=>online,
    send:m=>queue.push({from:id,...m}), peer:peer=>['a','b','c'].includes(peer),
    canVisit:peer=>peer==='b'&&yard, visitorReady:()=>id==='a'&&atDesk, inmateReady:()=>id==='b'&&yard,
    visitorAtDesk:peer=>peer==='a'&&atDesk, chooseBooth:()=>2,
    enter:()=>{visits++;return true;}, exit:s=>exits.push([id,s.role]),
    activeReady:s=>s.role==='visitor'||yard, changed:m=>{if (m)notes.push(m);},
    now:()=>at,token:()=>'visit-token-0001'});
  const a=make('a'),b=make('b');
  function flush(){while(queue.length){const m=queue.shift();(m.to==='a'?a:b).receive(m);}}
  return {a,b,flush,queue,notes,exits,visits:()=>visits,move:()=>{atDesk=false;},closeYard:()=>{yard=false;},offline:()=>{online=false;},advance:n=>{at+=n;}};
}
test('only an inmate who accepts can bring the checked-in visitor to the same booth',()=>{
  const {a,b,flush,visits,exits}=setup();
  assert.equal(a.leave(),false);
  assert.equal(a.request('b'),true);flush();
  assert.equal(b.pending.phase,'incoming');assert.equal(visits(),0);
  b.receive({to:'b',from:'c',id:b.pending.id,action:'join',booth:2});
  assert.equal(visits(),0);
  b.answer(true);flush();
  assert.equal(visits(),2);assert.equal(a.active.booth,2);assert.equal(b.active.booth,2);
  assert.equal(a.say('  hey  '),true);flush();
  assert.deepEqual(b.active.lines,[{own:false,line:'hey'}]);
  assert.equal(a.say('too fast'),false);
  assert.equal(b.leave(),true);flush();
  assert.equal(a.active,null);assert.equal(b.active,null);
  assert.deepEqual(exits,[['b','inmate'],['a','visitor']]);
});
test('walk-away, declined, closed yard, disconnect and timed-out requests do not leave anyone in a booth',()=>{
  {
    const {a,b,flush,move,visits}=setup();
    a.request('b');flush();move();b.answer(true);flush();
    assert.equal(visits(),0);assert.equal(a.pending,null);
  }
  {
    const {a,b,flush,visits,advance}=setup();
    a.request('b');flush();b.answer(false);flush();assert.equal(a.pending,null);
    advance(21000);a.request('b');flush();advance(21000);a.tick();flush();
    assert.equal(visits(),0);
  }
  {
    const {a,b,flush,closeYard}=setup();
    a.request('b');flush();b.answer(true);flush();closeYard();b.tick();flush();
    assert.equal(a.active,null);assert.equal(b.active,null);
  }
  {
    const {a,b,flush,offline}=setup();
    a.request('b');flush();b.answer(true);flush();offline();a.tick();b.tick();
    assert.equal(a.active,null);assert.equal(b.active,null);
  }
  {
    const {a,b,flush,advance}=setup();
    a.request('b');flush();b.answer(true);flush();advance(VISIT_MS);a.tick();flush();
    assert.equal(a.active,null);assert.equal(b.active,null);
  }
});
