// A local, temporary encounter for occupied civilian traffic. Parked and patrol cars use their existing paths.
export function createDriverResistance({ player, available, spawn, remove, notify }) {
  let active = null;
  const retired = [];
  const distance = car => Math.hypot(car.x - player.x, car.z - player.z);
  function clear(leaveDriver = false) {
    const { driver } = active;
    driver.fight = driver.wind = 0;
    if (leaveDriver) retired.push({ driver, time: 12 });
    else remove(driver);
    active = null;
  }
  return {
    get car() { return active?.car; },
    holds: car => active?.car === car,
    label: car => active?.car !== car ? 'TAKE CAR' : active.driver.down > 0 ? 'TAKE CAR' : 'DRIVER FIGHTING BACK',
    attempt(car) {
      if (!available()) return false;
      if (active?.car === car) {
        if (active.driver.down > 0) { clear(true); return true; }
        notify('The driver is fighting back!');
        return false;
      }
      if (active) clear();
      const driver = spawn(car);
      if (!driver) { notify('No room to take this car'); return false; }
      active = { car, driver, time: 14, ready: false };
      car.speed = 0;
      notify('The driver is fighting back!');
      return false;
    },
    tick(dt, traffic) {
      for (let i = retired.length - 1; i >= 0; i--) {
        if ((retired[i].time -= dt) <= 0) remove(retired.splice(i, 1)[0].driver);
      }
      if (!active) return;
      const { car, driver } = active;
      if (!available() || !traffic.includes(car) || distance(car) > 16) { clear(); return; }
      if (driver.down > 0 && !active.ready) {
        active.ready = true;
        active.time = 8;
        notify('Driver down. Take the car.');
      }
      active.time -= dt;
      if (active.time <= 0 || (active.ready ? !(driver.down > 0) : !(driver.fight > 0))) clear();
    },
  };
}
