import { Injectable } from '@nestjs/common';
import { GuideDirectoryService } from '../../../guides/application/guide-directory.service.js';
import type {
  GuideAgendaSlice,
  GuideAgendaSource,
} from '../../application/ports/guide-agenda-source.port.js';

@Injectable()
export class GuideAgendaAdapter implements GuideAgendaSource {
  constructor(private readonly guides: GuideDirectoryService) {}

  load(
    userId: string,
    from: string,
    to: string,
    rangeStart: Date,
    rangeEnd: Date,
  ): Promise<GuideAgendaSlice | null> {
    return this.guides.loadAgenda(userId, from, to, rangeStart, rangeEnd);
  }
}
