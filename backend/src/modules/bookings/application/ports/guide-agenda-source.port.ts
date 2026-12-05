export interface AgendaWindow {
  date: string;
  timeFrom: string;
  timeTo: string;
}

export interface AgendaCommitment {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  notes: string | null;
}

export interface GuideAgendaSlice {
  guideProfileId: string;
  mode: string;
  windows: AgendaWindow[];
  commitments: AgendaCommitment[];
}

export interface GuideAgendaSource {
  load(
    userId: string,
    from: string,
    to: string,
    rangeStart: Date,
    rangeEnd: Date,
  ): Promise<GuideAgendaSlice | null>;
}

export const GUIDE_AGENDA_SOURCE = Symbol('GUIDE_AGENDA_SOURCE');
