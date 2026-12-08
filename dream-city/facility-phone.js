export const FREE_FACILITY_CALLS = 3;
export const FACILITY_CALL_FEE = 25;
export const BOOKS_DEPOSIT = 50;
const units = n => Number.isSafeInteger(n) && n > 0 ? n : 0;

export function createFacilityBooks(SAVE, save) {
  const balance = () => units(SAVE.inmateBooks);
  function fee() {
    if (!['jail', 'prison'].includes(SAVE.custody?.kind)) return null;
    return units(SAVE.custody.facilityCalls) < FREE_FACILITY_CALLS ? 0 : FACILITY_CALL_FEE;
  }
  function charge() {
    const amount = fee();
    if (amount === null || balance() < amount) return false;
    SAVE.custody.facilityCalls = Math.min(FREE_FACILITY_CALLS, units(SAVE.custody.facilityCalls) + 1);
    SAVE.inmateBooks = balance() - amount;
    save();
    return true;
  }
  function credit(n) { SAVE.inmateBooks = Math.min(Number.MAX_SAFE_INTEGER, balance() + units(n)); }
  function deposit(source) {
    if (fee() === null || !['cash', 'bank'].includes(source) || !(SAVE[source] >= BOOKS_DEPOSIT)) return false;
    SAVE[source] -= BOOKS_DEPOSIT;
    credit(BOOKS_DEPOSIT);
    save();
    return true;
  }
  return { balance, fee, charge, credit, deposit, get free() {
    return Math.max(0, FREE_FACILITY_CALLS - units(SAVE.custody?.facilityCalls));
  } };
}

export function facilityPhoneStations({ base: B, prison: P }) {
  return [
    { kind: 'jail', pod: 'A', x: B.BX + .58, z: B.BZ + 12, turn: Math.PI / 2 },
    { kind: 'jail', pod: 'B', x: B.BX + B.W - .58, z: B.BZ + 12, turn: -Math.PI / 2 },
    { kind: 'prison', pod: 'A', x: P.x0 + 23.65, z: P.z0 + 50.2, turn: -Math.PI / 2 },
    { kind: 'prison', pod: 'B', x: P.x0 + 34.35, z: P.z0 + 50.2, turn: Math.PI / 2 },
  ].map(s => ({ ...s, faceX: s.x + Math.sin(s.turn), name: s.kind === 'jail' ? 'Jail Phone' : 'Prison Phone' }));
}
