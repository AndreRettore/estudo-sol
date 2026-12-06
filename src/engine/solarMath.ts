import * as THREE from 'three';
import type { SiteConfig, SolarPosition, SunriseSunset } from '../types/solar';

export const MONTH_NAMES_PT: readonly string[] = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const MONTH_SHORT_PT: readonly string[] = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export const DAYS_IN_MONTH: readonly number[] = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
];

const CARDINAL_DIRS_PT: readonly string[] = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];

export function dayOfYearToDateParts(doy: number): { month: number; day: number } {
  let d = Math.max(1, Math.min(365, Math.round(doy)));
  let m = 0;
  while (m < 11 && d > DAYS_IN_MONTH[m]) {
    d -= DAYS_IN_MONTH[m];
    m++;
  }
  return { month: m + 1, day: d };
}

export function datePartsToDayOfYear(month: number, day: number): number {
  const clampedMonth = Math.max(1, Math.min(12, Math.round(month)));
  const maxDay = DAYS_IN_MONTH[clampedMonth - 1];
  const clampedDay = Math.max(1, Math.min(maxDay, Math.round(day)));
  let doy = clampedDay;
  for (let i = 0; i < clampedMonth - 1; i++) {
    doy += DAYS_IN_MONTH[i];
  }
  return Math.max(1, Math.min(365, doy));
}

export function formatMinutes(mins: number): string {
  const clamped = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDateShort(doy: number): string {
  const { month, day } = dayOfYearToDateParts(doy);
  return `${String(day).padStart(2, '0')} ${MONTH_SHORT_PT[month - 1]}`;
}

export function formatDateInputValue(doy: number): string {
  const { month, day } = dayOfYearToDateParts(doy);
  return `2025-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getTodayDayOfYear(): number {
  const now = new Date();
  return datePartsToDayOfYear(now.getMonth() + 1, now.getDate());
}

interface SolarPositionInternal extends SolarPosition {
  eqtime: number;
}

function calcSolarPositionInternal(
  dayOfYear: number,
  hourDecimal: number,
  latDeg: number,
  lonDeg: number,
  tz: number
): SolarPositionInternal {
  const lat = THREE.MathUtils.degToRad(latDeg);
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (hourDecimal - 12) / 24);

  const eqtime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const timeOffset = eqtime + 4 * lonDeg - 60 * tz;
  const tst = hourDecimal * 60 + timeOffset; // True solar time in minutes
  const ha = THREE.MathUtils.degToRad(tst / 4 - 180);

  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const elevationRad = Math.asin(Math.max(-1, Math.min(1, sinEl)));
  let elevation = THREE.MathUtils.radToDeg(elevationRad);

  // Atmospheric refraction correction near horizon
  if (elevation > -0.575) {
    const te = Math.tan(elevationRad);
    let refr = 0;
    if (elevation > 85) {
      refr = 0;
    } else if (elevation > 5) {
      refr = 58.1 / te - 0.07 / (te * te * te) + 0.000086 / Math.pow(te, 5);
    } else {
      refr =
        1735 +
        elevation *
          (-518.2 + elevation * (103.4 + elevation * (-12.79 + elevation * 0.711)));
    }
    elevation += refr / 3600;
  }

  // Unambiguous azimuth clockwise from True North (0=N, 90=E, 180=S, 270=W)
  const sinAz = -Math.cos(decl) * Math.sin(ha);
  const cosAz = Math.sin(decl) * Math.cos(lat) - Math.cos(decl) * Math.sin(lat) * Math.cos(ha);
  const azimuth = (THREE.MathUtils.radToDeg(Math.atan2(sinAz, cosAz)) + 360) % 360;

  return { azimuth, elevation, decl, eqtime };
}

export function calcSolarPosition(
  dayOfYear: number,
  hourDecimal: number,
  latDeg: number,
  lonDeg: number,
  tz: number
): SolarPosition {
  const { azimuth, elevation, decl } = calcSolarPositionInternal(
    dayOfYear,
    hourDecimal,
    latDeg,
    lonDeg,
    tz
  );
  return { azimuth, elevation, decl };
}

export function calcSunriseSunset(dayOfYear: number, site: SiteConfig): SunriseSunset {
  const lat = THREE.MathUtils.degToRad(site.lat);
  const noon = calcSolarPositionInternal(dayOfYear, 12, site.lat, site.lon, site.tz);
  const zenith = THREE.MathUtils.degToRad(90.833);
  const cosHA =
    Math.cos(zenith) / (Math.cos(lat) * Math.cos(noon.decl)) -
    Math.tan(lat) * Math.tan(noon.decl);

  if (cosHA > 1 || cosHA < -1) {
    return { sunriseMin: 360, sunsetMin: 1080, dayLengthMin: 720 };
  }

  const haDeg = THREE.MathUtils.radToDeg(Math.acos(cosHA));
  const solarNoonMin = 720 - 4 * site.lon - noon.eqtime + site.tz * 60;
  const sunriseMin = solarNoonMin - haDeg * 4;
  const sunsetMin = solarNoonMin + haDeg * 4;

  return {
    sunriseMin,
    sunsetMin,
    dayLengthMin: Math.max(0, sunsetMin - sunriseMin),
  };
}

/**
 * Convert Azimuth (deg CW from True North) & Elevation (deg) to 3D World Vector
 * (-Z = N, +X = E, +Z = S, -X = W, +Y = Up).
 */
export function sunAnglesToVector(
  azimuthDeg: number,
  elevationDeg: number,
  radius = 1
): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(azimuthDeg);
  const el = THREE.MathUtils.degToRad(elevationDeg);
  const cosEl = Math.cos(el);
  return new THREE.Vector3(
    radius * cosEl * Math.sin(az),
    radius * Math.sin(el),
    -radius * cosEl * Math.cos(az)
  );
}

export function headingToCardinal(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  return CARDINAL_DIRS_PT[Math.round(normalized / 45) % 8];
}

export function getSunPhaseLabel(
  elevation: number,
  azimuth: number
): { label: string; isNight: boolean } {
  const az = ((azimuth % 360) + 360) % 360;
  const isMorning = az < 180;

  if (elevation <= -4) {
    return { label: '🌙 Noite', isNight: true };
  }
  if (elevation <= 2) {
    return {
      label: isMorning ? '🌅 Alvorada' : '🌇 Crepúsculo',
      isNight: elevation < 0,
    };
  }
  if (elevation <= 16) {
    return {
      label: isMorning ? '🌤️ Amanhecer' : '🌅 Entardecer',
      isNight: false,
    };
  }

  const nearMeridian = az < 25 || az > 335 || (az > 155 && az < 205);
  if (elevation > 35 && nearMeridian) {
    return { label: '☀️ Meio-dia', isNight: false };
  }

  return {
    label: isMorning ? '☀️ Manhã' : '☀️ Tarde',
    isNight: false,
  };
}
