export const CORNER_DEFENSE_RADIUS = 18;
export const CORNER_CHECK_RADIUS = 10;

function cornerDistance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function inDefendedCorner(point, district, roadWidth, radius = CORNER_DEFENSE_RADIUS) {
  const { x0, x1, z0, z1 } = district.L, halfway = roadWidth / 2;
  return cornerDistance(point, district) < radius && point.x >= x0 - halfway &&
    point.x < x1 + halfway && point.z >= z0 - halfway && point.z < z1 + halfway;
}

export function cornerChallenger(player, district, crew, roadWidth) {
  return Boolean(player && crew && player.corner === district.id && player.crew !== crew &&
    !player.cornerSafe && !player.car && !player.ko && !player.cu &&
    Math.abs(player.y) < 1.1 && inDefendedCorner(player, district, roadWidth));
}

export function cornerVisitor(player, district, crew, roadWidth) {
  return Boolean(player && player.crew !== crew && !player.safe &&
    !player.car && !player.ko && !player.cu && Math.abs(player.y) < 1.1 &&
    inDefendedCorner(player, district, roadWidth, CORNER_CHECK_RADIUS));
}
