import type { LineString, Position } from './line-string.js';
import { InvalidGpxError } from './routes.errors.js';

const EARTH_RADIUS_KM = 6371;
const ELEVATION_THRESHOLD_M = 5;
const MIN_TRACK_KM = 0.1;

export interface TrackSummary {
  points: number;
  distanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
  maxAltitudeM: number | null;
}

export interface ParsedTrack {
  track: LineString;
  summary: TrackSummary;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineKm(a: Position, b: Position): number {
  const deltaLat = toRadians(b[1] - a[1]);
  const deltaLon = toRadians(b[0] - a[0]);
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(a[1])) *
      Math.cos(toRadians(b[1])) *
      Math.sin(deltaLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function summarizeTrack(coordinates: Position[]): TrackSummary {
  let distanceKm = 0;
  let gain = 0;
  let loss = 0;
  let maxAltitude: number | null = null;
  let reference: number | null = null;

  for (let index = 0; index < coordinates.length; index++) {
    const position = coordinates[index];
    if (index > 0) {
      distanceKm += haversineKm(coordinates[index - 1], position);
    }

    const elevation = position[2];
    if (elevation === undefined) continue;

    maxAltitude =
      maxAltitude === null ? elevation : Math.max(maxAltitude, elevation);

    if (reference === null) {
      reference = elevation;
      continue;
    }
    const delta = elevation - reference;
    if (Math.abs(delta) >= ELEVATION_THRESHOLD_M) {
      if (delta > 0) gain += delta;
      else loss -= delta;
      reference = elevation;
    }
  }

  return {
    points: coordinates.length,
    distanceKm: Math.round(distanceKm * 10) / 10,
    elevationGainM: Math.round(gain),
    elevationLossM: Math.round(loss),
    maxAltitudeM: maxAltitude === null ? null : Math.round(maxAltitude),
  };
}

export function buildParsedTrack(coordinates: Position[]): ParsedTrack {
  const summary = summarizeTrack(coordinates);
  if (summary.distanceKm < MIN_TRACK_KM) {
    throw new InvalidGpxError('The track is shorter than 100 meters.');
  }
  return { track: { type: 'LineString', coordinates }, summary };
}
