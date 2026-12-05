import type { Position } from './line-string.js';
import { InvalidGpxError } from './routes.errors.js';
import { buildParsedTrack, haversineKm, summarizeTrack } from './track.js';

describe('track', () => {
  it('measures one degree of latitude as about 111 km', () => {
    expect(haversineKm([-68, -16], [-68, -17])).toBeCloseTo(111.19, 1);
  });

  it('computes distance and elevation with a noise threshold', () => {
    const coordinates: Position[] = [
      [-68, -16.3, 4700],
      [-68, -16.305, 4702],
      [-68, -16.31, 4760],
      [-68, -16.32, 4600],
    ];
    const summary = summarizeTrack(coordinates);

    expect(summary.points).toBe(4);
    expect(summary.distanceKm).toBeCloseTo(2.2, 1);
    expect(summary.elevationGainM).toBe(60);
    expect(summary.elevationLossM).toBe(160);
    expect(summary.maxAltitudeM).toBe(4760);
  });

  it('reports no maximum altitude when the points have no elevation', () => {
    const summary = summarizeTrack([
      [-68, -16.3],
      [-68, -16.31],
    ]);
    expect(summary.maxAltitudeM).toBeNull();
  });

  it('builds a line string from the coordinates', () => {
    const { track, summary } = buildParsedTrack([
      [-68, -16.3],
      [-68, -16.31],
    ]);
    expect(track).toEqual({
      type: 'LineString',
      coordinates: [
        [-68, -16.3],
        [-68, -16.31],
      ],
    });
    expect(summary.points).toBe(2);
  });

  it('rejects a track shorter than 100 meters', () => {
    expect(() =>
      buildParsedTrack([
        [-68, -16.3],
        [-68, -16.3001],
      ]),
    ).toThrow(InvalidGpxError);
  });
});
