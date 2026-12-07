import assert from 'node:assert/strict';
import test from 'node:test';
import { installOps, chopCoolState, startChopCooling, applyChopCooling } from '../ops.js';

test('saved cooling lowers heat over one minute without allowing a restart or negative heat', () => {
  const shop = { heat: 42 };
  assert.equal(startChopCooling(shop, 1000), true);
  assert.equal(startChopCooling(shop, 3000), false);
  assert.deepEqual(chopCoolState(shop, 31000), { remaining: 30000, heat: 12 });
  const reloaded = JSON.parse(JSON.stringify(shop));
  assert.equal(applyChopCooling(reloaded, 40000), 'closed');
  assert.equal(reloaded.heat, 3);
  assert.equal(applyChopCooling(reloaded, 61001), 'reopened');
  assert.equal(reloaded.heat, 0);
  assert.equal(reloaded.cooling, undefined);
  assert.equal(startChopCooling(reloaded, 62000), false);
});

test('Ops button is crew-owned, free, and blocks stripping until the shop reopens', () => {
  let owns = false, writes = 0;
  const shop = { d:'1-2', stock:0, sup:0, heat:78, earned:0 };
  const SAVE = { cash:100, ops:{ list:{ chop:shop }, last:Date.now() } }, ck = { PLACES:[], police:{ stars:3 }, immune:()=>false };
  const ops = installOps({
    scene:{ add(){}, remove(){} }, city:{ solid(){} }, ck, SAVE, save:()=>writes++, toast(){},
    paintCash(){}, beep(){}, money:n=>'$'+n, DISTRICTS:[{ id:'1-2', name:'Test District', L:{ x0:0, z0:0 } }],
    isMine:()=>owns,
  });
  const cool = { dataset:{ op:'cool:chop' } }, paid = { dataset:{ op:'low:chop' } };
  ops.bind({ querySelectorAll:()=>[cool,paid] });
  assert.match(ops.html(), /data-op="cool:chop" disabled/);
  cool.onclick();
  assert.equal(shop.cooling,undefined);
  owns = true;
  cool.onclick();
  assert.equal(writes,1);
  assert.equal(SAVE.cash,100);
  assert.equal(ck.police.stars,3);
  assert.match(ops.html(), /data-chop-cooling/);
  paid.onclick();
  assert.equal(SAVE.cash,100);
  assert.equal(ops.tryChop(.6,12,0,true),false);
  shop.cooling.startedAt -= 61000;
  shop.cooling.until -= 61000;
  ops.tick(1.1);
  assert.equal(shop.cooling,undefined);
  assert.equal(shop.heat,18);
  assert.equal(ck.police.stars,3);
  assert.equal(ops.tryChop(.6,12,0,true),true);
  assert.equal(shop.heat,30);
});
