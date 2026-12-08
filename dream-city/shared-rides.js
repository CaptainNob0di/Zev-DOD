const TIMEOUT = 4500;
export const validRideId = id => typeof id === 'string' && /^[a-f0-9-]{8,36}$/.test(id);

export function createSharedRides({ id, peers, send, now = Date.now, makeId, localDriver, canBoard, nearDriver, onBoard, onExit, notice }) {
  let trip = null, pending = null, passenger = null;

  const signal = (op, to, tripId, token) => send({ t: 'shared-ride', op, to, trip: tripId, token });
  const fresh = peer => peer && now() - peer.visitPacketAt < TIMEOUT;

  function endTrip() {
    if (trip?.guest) signal('end', trip.guest.id, trip.id, trip.guest.token);
    trip = null;
  }

  function leave(notify = true) {
    if (!passenger) return;
    const { driver, trip, token } = passenger;
    passenger = null;
    if (notify) signal('leave', driver, trip, token);
    onExit(peers.get(driver));
  }

  function update() {
    const car = localDriver();
    if (trip && trip.car !== car) endTrip();
    if (car && !trip) trip = { car, id: makeId(), guest: null };
    if (trip?.guest && (!peers.has(trip.guest.id) || trip.guest.until <= now())) trip.guest = null;
    if (pending && pending.until <= now()) {
      pending = null;
      notice('Passenger seat unavailable');
    }
    if (passenger) {
      const peer = peers.get(passenger.driver);
      if (!fresh(peer) || peer.rideTrip !== passenger.trip || !peer.inCar ||
          (now() > passenger.grace && peer.rideGuest !== id)) leave();
    }
  }

  function request(driver) {
    const peer = peers.get(driver);
    if (pending || passenger || !canBoard() || !fresh(peer) || !peer.inCar || !validRideId(peer.rideTrip) ||
        peer.rideGuest || !nearDriver(peer)) return false;
    pending = { driver, trip: peer.rideTrip, token: makeId(), until: now() + TIMEOUT };
    signal('request', driver, pending.trip, pending.token);
    notice('Requesting passenger seat');
    return true;
  }

  function receive(msg) {
    if (msg.to !== id || !peers.has(msg.from) || !validRideId(msg.trip) || !validRideId(msg.token)) return;
    const peer = peers.get(msg.from);
    if (msg.op === 'request' && trip?.id === msg.trip) {
      const car = localDriver();
      if (!car || car !== trip.car || Math.abs(car.speed) > 3.5 || !fresh(peer) ||
          peer.inCar || peer.rideDriver || peer.cu || peer.ko || Math.abs(peer.ty ?? 0) > .8 ||
          Math.hypot(peer.tx - car.x, peer.tz - car.z) >= 4 || trip.guest) return;
      trip.guest = { id: msg.from, token: msg.token, until: now() + TIMEOUT };
      signal('board', msg.from, trip.id, msg.token);
    } else if (msg.op === 'board' && pending?.driver === msg.from && pending.trip === msg.trip && pending.token === msg.token) {
      pending = null;
      if (!canBoard() || !fresh(peer) || peer.rideTrip !== msg.trip || !nearDriver(peer, true)) {
        signal('leave', msg.from, msg.trip, msg.token);
        return;
      }
      passenger = { driver: msg.from, trip: msg.trip, token: msg.token, grace: now() + TIMEOUT };
      onBoard(peer);
    } else if (msg.op === 'leave' && trip?.id === msg.trip && trip.guest?.id === msg.from && trip.guest.token === msg.token) {
      trip.guest = null;
    } else if (msg.op === 'end' && passenger?.driver === msg.from && passenger.trip === msg.trip && passenger.token === msg.token) {
      leave(false);
    }
  }

  function refreshGuest(peer, packet) {
    const guest = trip?.guest;
    if (!guest || peer !== guest.id || packet.rideDriver !== id ||
        packet.passengerTrip !== trip.id || packet.rideToken !== guest.token) return;
    guest.until = now() + TIMEOUT;
  }

  const vehicleFor = peer => {
    if (peer.rideDriver === id && trip?.guest?.id === peer.id && trip.id === peer.passengerTrip) return trip.car;
    const driver = peers.get(peer.rideDriver);
    return fresh(driver) && driver.inCar && driver.rideGuest === peer.id && driver.rideTrip === peer.passengerTrip ? driver.c : null;
  };

  return {
    update, request, receive, leave, endTrip, refreshGuest, vehicleFor,
    get pending() { return !!pending; },
    get passenger() { return passenger; },
    get trip() { return trip; },
  };
}
