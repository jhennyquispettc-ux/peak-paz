import { Injectable } from '@nestjs/common';
import { XMLParser } from 'fast-xml-parser';
import type { TrackParser } from '../../application/ports/track-parser.port.js';
import type { Position } from '../../domain/line-string.js';
import { InvalidGpxError } from '../../domain/routes.errors.js';
import { buildParsedTrack, type ParsedTrack } from '../../domain/track.js';

const MAX_POINTS = 20000;
const LIST_TAGS = new Set(['trk', 'trkseg', 'trkpt', 'rte', 'rtept']);

interface GpxPoint {
  lat?: string;
  lon?: string;
  ele?: number | string;
}

interface GpxDocument {
  gpx?: {
    trk?: { trkseg?: { trkpt?: GpxPoint[] }[] }[];
    rte?: { rtept?: GpxPoint[] }[];
  };
}

@Injectable()
export class FastXmlGpxParser implements TrackParser {
  private readonly parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    removeNSPrefix: true,
    processEntities: false,
    isArray: (name) => LIST_TAGS.has(name),
  });

  parse(content: Buffer): ParsedTrack {
    return buildParsedTrack(this.readCoordinates(content.toString('utf8')));
  }

  private readCoordinates(xml: string): Position[] {
    let document: GpxDocument;
    try {
      document = this.parser.parse(xml, true) as GpxDocument;
    } catch {
      throw new InvalidGpxError('The file is not valid XML.');
    }

    if (!document.gpx) {
      throw new InvalidGpxError('The file has no <gpx> root element.');
    }

    const trackPoints = (document.gpx.trk ?? []).flatMap((track) =>
      (track.trkseg ?? []).flatMap((segment) => segment.trkpt ?? []),
    );
    const routePoints = (document.gpx.rte ?? []).flatMap(
      (route) => route.rtept ?? [],
    );
    const points = trackPoints.length > 0 ? trackPoints : routePoints;

    if (points.length < 2) {
      throw new InvalidGpxError(
        'The file needs at least 2 track or route points.',
      );
    }
    if (points.length > MAX_POINTS) {
      throw new InvalidGpxError(`The file has more than ${MAX_POINTS} points.`);
    }

    return points.map((point) => this.toPosition(point));
  }

  private toPosition(point: GpxPoint): Position {
    const latitude = Number(point.lat);
    const longitude = Number(point.lon);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      throw new InvalidGpxError('A point has invalid coordinates.');
    }

    const lon = Math.round(longitude * 1e6) / 1e6;
    const lat = Math.round(latitude * 1e6) / 1e6;
    const elevation = Number(point.ele);
    if (point.ele === undefined || !Number.isFinite(elevation)) {
      return [lon, lat];
    }
    return [lon, lat, Math.round(elevation * 10) / 10];
  }
}
