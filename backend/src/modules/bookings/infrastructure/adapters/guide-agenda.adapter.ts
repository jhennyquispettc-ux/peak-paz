import { Injectable } from '@nestjs/common';
import { GuidesRepository } from '../../../guides/repositories/guides.repository.js';
import { GuideAvailabilityService } from '../../../guides/services/guide-availability.service.js';
import type {
  GuideAgendaSlice,
  GuideAgendaSource,
} from '../../application/ports/guide-agenda-source.port.js';

@Injectable()
export class GuideAgendaAdapter implements GuideAgendaSource {
  constructor(
    private readonly guides: GuidesRepository,
    private readonly availability: GuideAvailabilityService,
  ) {}

  async load(
    userId: string,
    from: string,
    to: string,
    rangeStart: Date,
    rangeEnd: Date,
  ): Promise<GuideAgendaSlice | null> {
    const profile = await this.guides.findIdByUserId(userId);
    if (!profile) return null;
    const [windows, commitments] = await Promise.all([
      this.availability.windowsBetween(profile, from, to),
      this.availability.commitmentsBetween(profile.id, rangeStart, rangeEnd),
    ]);
    return {
      guideProfileId: profile.id,
      mode: profile.availabilityMode,
      windows,
      commitments: commitments.map((commitment) => ({
        id: commitment.id,
        title: commitment.title,
        startsAt: commitment.startsAt,
        endsAt: commitment.endsAt,
        notes: commitment.notes,
      })),
    };
  }
}
