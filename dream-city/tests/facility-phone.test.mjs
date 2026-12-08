import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFacilityBooks, facilityPhoneStations } from '../facility-phone.js';
import { createLobbyCalls } from '../lobby-calls.js';

test('first three calls are free; subsequent calls require books and never draw from cash automatically', () => {
  const save = {cash: 100, bank: 80, custody: {kind: 'jail'}};
  let writes = 0;
  const a = createFacilityBooks(save, () => writes++);
  for (let n = 3; n > 0; n--) {
    assert.equal(a.free,n); assert.equal(a.fee(),0); assert.equal(a.charge(),true);
  }
  assert.equal(a.charge(),false);
  assert.equal(writes,3);
  assert.equal(save.cash,100);
  assert.equal(a.deposit('cash'),true);
  assert.equal(a.deposit('bank'),true);
  assert.equal(a.deposit('inmateBooks'),false);
  assert.equal(save.cash,50); assert.equal(save.bank,30);
  assert.equal(a.charge(),true); assert.equal(a.balance(),75);
  save.custody = {...save.custody, kind:'prison'};
  const b = createFacilityBooks(JSON.parse(JSON.stringify(save)), () => {});
  assert.equal(b.free,0); assert.equal(b.fee(),25); assert.equal(b.balance(),75);
  save.custody = null; assert.equal(a.charge(),false);
  save.custody = {kind:'jail'}; assert.equal(a.free,3);
  a.credit(150);
  assert.equal(a.balance(),225);
});

test('each housing pod gets a station facing its own accessible side', () => {
  const stations = facilityPhoneStations({base:{BX:100,BZ:200,W:44},prison:{x0:150,z0:250,S:58}});
  assert.deepEqual(stations.map(p => [p.kind,p.pod, Math.sign(p.faceX - p.x)]),
    [['jail','A',1],['jail','B',-1],['prison','A',-1],['prison','B',1]]);
});

test('voice is billed on first connection only, not when dialing, reconnecting or declined', async () => {
  const descriptors = {
    RTCPeerConnection: Object.getOwnPropertyDescriptor(globalThis,'RTCPeerConnection'),
    addEventListener: Object.getOwnPropertyDescriptor(globalThis,'addEventListener'),
  };
  const nav = Object.getOwnPropertyDescriptor(navigator,'mediaDevices');
  const restore = (obj,key,desc) => desc ? Object.defineProperty(obj,key,desc) : delete obj[key];
  const wire = [];
  let links = 0, pc;
  class Peer {
    constructor(){ pc=this; }
    addTrack(){}
    close(){}
    async createOffer(){return { type:'offer' };}
    async setLocalDescription(d){this.localDescription={toJSON:()=>d};}
    change(state){this.connectionState=state; this.onconnectionstatechange();}
  }
  Object.defineProperty(globalThis,'RTCPeerConnection',{value:Peer,configurable:true});
  Object.defineProperty(globalThis,'addEventListener',{value:()=>{},configurable:true});
  Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>({getAudioTracks:()=>[],getTracks:()=>[]})},configurable:true});
  let a;
  try {
    a=createLobbyCalls({self:'me', roster:()=>new Map([['peer',{name:'Player',voiceCall:true}]]), online:()=>true,
      send:m=>wire.push(m),changed:()=>{},notify:()=>{},ring:()=>{},allowIncoming:()=>false,
      connected:s=>{assert.ok(s.facility);links++;return true;}});
    await a.receive({from:'peer',to:'me',id:'incoming-12345',action:'ring'});
    assert.equal(a.active,null);assert.equal(wire.at(-1).action,'busy');
    await a.dial('peer',true);
    assert.equal(links,0);
    const reply = action => a.receive({from:'peer',to:'me',id:a.active.id,action});
    await reply('busy');assert.equal(links,0);
    await a.dial('peer',true);await reply('accept');
    assert.equal(links,0);
    pc.change('connected');pc.change('disconnected');pc.change('connected');
    assert.equal(links,1);
  } finally {
    a?.hangUp();
    for (const [key,desc] of Object.entries(descriptors)) restore(globalThis,key,desc);
    restore(navigator,'mediaDevices',nav);
  }
});
