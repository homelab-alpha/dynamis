// The positions of the sun and the moon, the phase of the moon, and the best angle of solar panels, with the usual
// short formulas. They need no internet and no other integration. A spot is { lat, lon } in degrees. The height of the
// sun is right to a quarter of a degree, and that of the moon to one degree.

const DYNAMIS_RAD = Math.PI / 180;
/**
 * The height at which the sun and the moon rise and set: the upper edge is on the horizon, with the bend of the air.
 */
const DYNAMIS_SUN_LEVEL = -0.833;
const DYNAMIS_MOON_LEVEL = -0.83;

/** Right ascension and declination of a place in the sky, from its longitude and latitude along the path of the sun. */
function dynamisEquator(l, b) {
  const tilt = 23.4397 * DYNAMIS_RAD;
  return {
    ra: Math.atan2(Math.sin(l) * Math.cos(tilt) - Math.tan(b) * Math.sin(tilt), Math.cos(l)),
    dec: Math.asin(Math.sin(b) * Math.cos(tilt) + Math.cos(b) * Math.sin(tilt) * Math.sin(l)),
  };
}

/** Days since the first of January 2000 at noon, UTC. */
function dynamisDays(ms) {
  return ms / 86400000 - 10957.5;
}

function dynamisSunCoords(ms) {
  const d = dynamisDays(ms);
  const m = (357.5291 + 0.98560028 * d) * DYNAMIS_RAD;
  const c = (1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m)) * DYNAMIS_RAD;
  const lon = m + c + 102.9372 * DYNAMIS_RAD + Math.PI;
  return { ...dynamisEquator(lon, 0), lon };
}

function dynamisMoonCoords(ms) {
  const d = dynamisDays(ms);
  const m = (134.963 + 13.064993 * d) * DYNAMIS_RAD;
  const f = (93.272 + 13.22935 * d) * DYNAMIS_RAD;
  const mean = 218.316 + 13.176396 * d;
  // The angle between the moon and the sun, and the place of the earth on its path. They pull the moon a little.
  const far = (297.85 + 12.190749 * d) * DYNAMIS_RAD;
  const sun = (357.5291 + 0.98560028 * d) * DYNAMIS_RAD;
  const more =
    6.289 * Math.sin(m) +
    1.274 * Math.sin(2 * far - m) +
    0.658 * Math.sin(2 * far) +
    0.214 * Math.sin(2 * m) -
    0.186 * Math.sin(sun) -
    0.114 * Math.sin(2 * f);
  const lat = 5.128 * Math.sin(f) + 0.281 * Math.sin(m + f) + 0.278 * Math.sin(m - f) + 0.173 * Math.sin(2 * far - f);
  const lon = (mean + more) * DYNAMIS_RAD;
  return { ...dynamisEquator(lon, lat * DYNAMIS_RAD), lon };
}

/** The height above the horizon and the compass direction (180 is south) in degrees, for someone on a spot. */
function dynamisPlace({ ra, dec }, ms, { lat, lon }) {
  const h = (280.16 + 360.9856235 * dynamisDays(ms) + lon) * DYNAMIS_RAD - ra;
  const phi = lat * DYNAMIS_RAD;
  const west = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
  return {
    alt: Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(h)) / DYNAMIS_RAD,
    az: (((west / DYNAMIS_RAD + 180) % 360) + 360) % 360,
  };
}

function dynamisSunAt(ms, spot) {
  return dynamisPlace(dynamisSunCoords(ms), ms, spot);
}

/** The moon is so near that it stands almost one degree lower than from the middle of the earth. */
function dynamisMoonAt(ms, spot) {
  const p = dynamisPlace(dynamisMoonCoords(ms), ms, spot);
  return { ...p, alt: p.alt - 0.95 * Math.cos(p.alt * DYNAMIS_RAD) };
}

/** The phase of the moon from 0 (new) to 1, with 0.5 for the full moon, and its number from 0 to 7. */
function dynamisMoonPhase(ms) {
  const turn = (dynamisMoonCoords(ms).lon - dynamisSunCoords(ms).lon) / (2 * Math.PI);
  const phase = ((turn % 1) + 1) % 1;
  return { phase, grows: phase < 0.5, n: Math.round(phase * 8) % 8 };
}

/** How far the lit side of the moon turns, in degrees, so that it looks at the sun. */
function dynamisMoonTilt(moon, sun, grows) {
  const away = (sun.az - moon.az) * DYNAMIS_RAD;
  const [m, s] = [moon.alt * DYNAMIS_RAD, sun.alt * DYNAMIS_RAD];
  // The direction to the sun: 0 is up, and 90 is to the right for someone who looks at the moon.
  const y = Math.cos(m) * Math.sin(s) - Math.sin(m) * Math.cos(s) * Math.cos(away);
  const to = Math.atan2(Math.sin(away) * Math.cos(s), y) / DYNAMIS_RAD;
  return grows ? to - 90 : to + 90;
}

/** The light of the sun through the air, from 0 to 1. A low sun shines through more air. */
function dynamisSunLight(alt) {
  const air = 1 / (Math.sin(alt * DYNAMIS_RAD) + 0.50572 * (6.07995 + alt) ** -1.6364);
  return 0.7 ** (air ** 0.678);
}

/**
 * The power that solar panels can give with a clear sky and the sun at this place, as a part of the installed power.
 * The panels have a common angle. With more `sides`, in degrees, the worst one counts: in doubt, the sky is clear.
 */
function dynamisClearPower({ alt, az }, sides) {
  if (alt <= 0) return 0;
  const [tilt, h] = [36 * DYNAMIS_RAD, alt * DYNAMIS_RAD];
  const front = sides.map((side) =>
    Math.max(0, Math.sin(h) * Math.cos(tilt) + Math.cos(h) * Math.cos((az - side) * DYNAMIS_RAD) * Math.sin(tilt)),
  );
  return 0.8 * 1.35 * dynamisSunLight(alt) * (Math.min(...front) + 0.05 * (1 + Math.cos(tilt)));
}

/** The seasons north of the equator, with their first month from 0. They start on the first day of a month. */
const DYNAMIS_SEASONS = [
  ["winter", 11],
  ["spring", 2],
  ["summer", 5],
  ["autumn", 8],
];

/** The number of the season of a month in DYNAMIS_SEASONS. South of the equator, the seasons turn around. */
function dynamisSeason(month, lat) {
  return (Math.floor(((month + 1) % 12) / 3) + (lat < 0 ? 2 : 0)) % 4;
}

/**
 * The best fixed angle of panels that look to the direction `to`, in degrees from flat, for some days with a clear sky.
 * It adds the light of the sun, weaker when the sun is low, and a tenth of it from the sky around it.
 */
function dynamisBestAngle(days, to, spot) {
  const light = [];
  for (const day of days) {
    for (let i = 0; i < 72; i += 1) {
      const p = dynamisSunAt(day + i * 1200000, spot);
      if (p.alt <= 0) continue;
      const h = p.alt * DYNAMIS_RAD;
      light.push([Math.sin(h), Math.cos(h) * Math.cos((p.az - to) * DYNAMIS_RAD), dynamisSunLight(p.alt)]);
    }
  }
  let best = [0, 0];
  for (let angle = 0; angle <= 90; angle += 1) {
    const [c, s] = [Math.cos(angle * DYNAMIS_RAD), Math.sin(angle * DYNAMIS_RAD)];
    const energy = light.reduce((e, [up, front, w]) => e + w * (Math.max(0, up * c + front * s) + 0.05 * (1 + c)), 0);
    if (energy > best[1]) best = [angle, energy];
  }
  return best[0];
}

/**
 * The best angle in each season, in the order of DYNAMIS_SEASONS, and for the whole year. The year comes from a formula
 * that is made with weather data north of the equator (Jacobson and Jadhav, 2018). It is for panels that look to the
 * equator; for another direction it changes as much as the angle for a clear sky does.
 */
function dynamisAngles(to, spot, year) {
  const days = (month, count) => Array.from({ length: count }, (_, i) => Date.UTC(year, month, 5 + i * 10));
  const months = DYNAMIS_SEASONS.map(([, month]) => (spot.lat < 0 ? (month + 6) % 12 : month));
  const seasons = months.map((month) => dynamisBestAngle(days(month, 9), to, spot));
  const lat = Math.abs(spot.lat);
  const formula = 1.3793 + lat * (1.2011 + lat * (-0.014404 + lat * 0.000080509));
  const clear = dynamisBestAngle(days(0, 36), spot.lat < 0 ? 0 : 180, spot);
  const all = clear ? Math.round((formula * dynamisBestAngle(days(0, 36), to, spot)) / clear) : 0;
  return { seasons, all };
}
