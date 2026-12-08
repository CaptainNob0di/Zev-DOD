import assert from 'node:assert/strict';
import { createSharedRides } from '../shared-rides.js';

let clock = 1000, nextId = 0;
const wire = [], clients = new Map();
const makeId = () => (++nextId).toString(16).padStart(12, '0');
function client(id) {
  const peers = new Map();
  let car = null, boardable = true, events = [];
  const rides = createSharedRides({
    id, peers, now: () => clock, makeId, send: message => wire.push({ ...message, from: id }),
    localDriver: () => car, canBoard: () => boardable, nearDriver: () => true,
    onBoard: () => events.push('board'), onExit: () => events.push('exit'), notice: () => {},
  });
  const result = {
    id, peers, rides, events,
    drive(value) { car = value; rides.update(); },
    setBoardable(value) { boardable = value; },
    snapshot() {
      return {
        id, inCar: !!car, c: car, ty: 0, tx: 0, tz: 0, visitPacketAt: clock,
        rideTrip: rides.trip?.id, rideGuest: rides.trip?.guest?.id,
        rideDriver: rides.passenger?.driver, rideToken: rides.passenger?.token, passengerTrip: rides.passenger?.trip,
      };
    },
  };
  clients.set(id, result);
  return result;
}

function deliver() {
  while (wire.length) {
    const packet = wire.shift();
    clients.get(packet.to).rides.receive(packet);
  }
}
function updatePositions() {
  for (const client of clients.values()) for (const other of clients.values()) {
    if (client === other) continue;
    const snapshot = other.snapshot();
    client.peers.set(other.id, snapshot);
    client.rides.refreshGuest(other.id, snapshot);
  }
}

const host = client('host'), guest = client('guest'), extra = client('extra');
const car = { x: 0, z: 0, speed: 8 };
host.drive(car);
updatePositions();
assert.equal(guest.rides.request(host.id), true);
deliver();
assert.equal(host.rides.trip.guest, null, 'the driver cannot accept boarding while moving');
assert.equal(guest.rides.passenger, null);
clock += 4501;
guest.rides.update();

car.speed = 0;
updatePositions();
assert.equal(guest.rides.request(host.id), true);
assert.equal(extra.rides.request(host.id), true);
deliver();
updatePositions();
assert.equal(host.rides.trip.guest.id, guest.id);
assert.equal(guest.rides.passenger.driver, host.id);
assert.equal(extra.rides.passenger, null, 'simultaneous requests cannot claim the same seat');
assert.equal(extra.rides.vehicleFor(extra.peers.get(guest.id)), car);

const { trip, token } = guest.rides.passenger;
host.rides.receive({ to: host.id, from: extra.id, op: 'leave', trip, token });
assert.equal(host.rides.trip.guest.id, guest.id);
clock += 4000;
updatePositions();
clock += 600;
host.rides.update();
assert.equal(host.rides.trip.guest.id, guest.id, 'position updates renew the active seat');
host.drive(null);
deliver();
assert.deepEqual(guest.events, ['board', 'exit']);
assert.equal(guest.rides.passenger, null);

clock += 4501;
extra.rides.update();
host.drive(car);
updatePositions();
guest.setBoardable(true);
assert.equal(guest.rides.request(host.id), true);
guest.setBoardable(false);
deliver();
assert.equal(host.rides.trip.guest, null, 'a player can lose eligibility while their request is in flight');

guest.setBoardable(true);
assert.equal(guest.rides.request(host.id), true);
deliver();
updatePositions();
guest.peers.delete(host.id);
guest.rides.update();
assert.equal(guest.rides.passenger, null, 'disconnect releases the passenger');
deliver();
assert.equal(host.rides.trip.guest, null);
