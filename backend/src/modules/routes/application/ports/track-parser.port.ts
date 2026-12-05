import type { ParsedTrack } from '../../domain/track.js';

export interface TrackParser {
  parse(content: Buffer): ParsedTrack;
}

export const TRACK_PARSER = Symbol('TRACK_PARSER');
