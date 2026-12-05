import type { CancellationReview } from '../../../domain/strike.js';
import {
  CancellationResolutionDto,
  CancellationReviewDetailDto,
  CancellationReviewDto,
} from './cancellation-review.dto.js';

function review(overrides: Record<string, unknown> = {}): CancellationReview {
  return {
    id: 'review-1',
    reason: 'Motivo de la reseña',
    evidencePublicId: null,
    fineBaseAmount: 300,
    status: 'PENDING',
    decision: null,
    fineAmount: 0,
    fineSettled: 0,
    resolution: null,
    resolvedAt: null,
    createdAt: new Date('2026-06-20T12:00:00Z'),
    booking: null,
    groupDeparture: null,
    ...overrides,
  } as unknown as CancellationReview;
}

describe('CancellationReviewDto.fromReview', () => {
  it('calcula las horas de anticipación con la fecha de cancelación de la reserva', () => {
    const dto = CancellationReviewDto.fromReview(
      review({
        evidencePublicId: 'evidence',
        booking: {
          id: 'booking-1',
          code: 'PP-1',
          tourDate: '2026-06-21',
          startTime: '08:00',
          cancelledAt: new Date('2026-06-21T08:00:00Z'),
          cancellationReason: 'Lluvia',
        },
      }),
    );
    expect(dto.hoursBeforeStart).toBe(4);
    expect(dto.cancellationReason).toBe('Lluvia');
    expect(dto.hasEvidence).toBe(true);
    expect(dto.cancelledAt).toEqual(new Date('2026-06-21T08:00:00Z'));
  });

  it('usa la creación de la revisión y su motivo si la reserva no aporta datos', () => {
    const dto = CancellationReviewDto.fromReview(
      review({
        groupDeparture: {
          id: 'dep-1',
          departureDate: '2026-06-22',
          meetingTime: '06:00',
        },
      }),
    );
    expect(dto.cancellationReason).toBe('Motivo de la reseña');
    expect(dto.cancelledAt).toEqual(new Date('2026-06-20T12:00:00Z'));
    expect(dto.hoursBeforeStart).toBe(46);
    expect(dto.hasEvidence).toBe(false);
  });

  it('deja nulas las horas y el motivo cuando no hay fecha ni motivo', () => {
    const dto = CancellationReviewDto.fromReview(review({ reason: null }));
    expect(dto.hoursBeforeStart).toBeNull();
    expect(dto.cancellationReason).toBeNull();
  });

  it('incluye los strikes activos en el detalle', () => {
    const detail = CancellationReviewDetailDto.fromDetail({
      review: review(),
      activeStrikes: 2,
    } as never);
    expect(detail.activeStrikes).toBe(2);
  });

  it('mapea la resolución con y sin strike', () => {
    const base = {
      review: review(),
      activeStrikes: 1,
      sanction: 'NONE',
      hiddenUntil: null,
    };
    expect(
      CancellationResolutionDto.fromResolution({
        ...base,
        strike: null,
      } as never).strike,
    ).toBeNull();
    const withStrike = CancellationResolutionDto.fromResolution({
      ...base,
      strike: {
        id: 'strike-1',
        reason: 'LATE',
        status: 'ACTIVE',
        weight: 1,
        expiresAt: null,
        createdAt: new Date(),
        booking: null,
        groupDeparture: null,
      },
    } as never);
    expect(withStrike.strike?.id).toBe('strike-1');
  });
});
