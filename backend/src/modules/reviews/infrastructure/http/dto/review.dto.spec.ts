import { plainToInstance } from 'class-transformer';
import type { Review } from '../../../domain/review.js';
import {
  AdminReviewDto,
  AdminReviewQueryDto,
  ReviewDto,
} from './review.dto.js';

function review(booking: Record<string, unknown> | null): Review {
  return {
    id: 'review-1',
    bookingId: 'booking-1',
    rating: 5,
    comment: null,
    hiddenAt: null,
    hiddenReason: null,
    createdAt: new Date('2026-06-01T00:00:00Z'),
    booking,
  } as unknown as Review;
}

describe('ReviewDto', () => {
  it('expone los datos públicos de una reserva individual', () => {
    const dto = ReviewDto.fromReview(
      review({
        tourDate: '2026-06-20',
        route: { nameEs: 'Chacaltaya' },
        tourist: { firstName: 'Ana', country: 'BO' },
      }),
    );
    expect(dto).toMatchObject({
      touristFirstName: 'Ana',
      touristCountry: 'BO',
      routeNameEs: 'Chacaltaya',
      tourDate: '2026-06-20',
    });
  });

  it('toma ruta y fecha de la salida grupal', () => {
    const dto = ReviewDto.fromReview(
      review({
        tourDate: null,
        route: null,
        groupDeparture: {
          departureDate: '2026-08-01',
          route: { nameEs: 'Huayna Potosí' },
        },
      }),
    );
    expect(dto.routeNameEs).toBe('Huayna Potosí');
    expect(dto.tourDate).toBe('2026-08-01');
  });

  it('devuelve nulos si la reserva no está cargada', () => {
    const dto = ReviewDto.fromReview(review(null));
    expect(dto).toMatchObject({
      touristFirstName: null,
      touristCountry: null,
      routeNameEs: null,
      tourDate: null,
    });
  });
});

describe('AdminReviewDto', () => {
  it('identifica al guía como proveedor de una reserva individual', () => {
    const dto = AdminReviewDto.fromReview(
      review({
        groupDepartureId: null,
        guideProfile: { user: { firstName: 'Luis', lastName: 'Mamani' } },
      }),
    );
    expect(dto).toMatchObject({
      providerKind: 'GUIDE',
      guideName: 'Luis Mamani',
      agencyName: null,
    });
  });

  it('identifica a la agencia en una salida grupal', () => {
    const dto = AdminReviewDto.fromReview(
      review({
        groupDepartureId: 'dep-1',
        groupDeparture: { agency: { legalName: 'Andes SRL' } },
      }),
    );
    expect(dto).toMatchObject({
      providerKind: 'AGENCY',
      guideName: null,
      agencyName: 'Andes SRL',
    });
  });
});

describe('AdminReviewQueryDto', () => {
  it.each([
    ['true', true],
    ['false', false],
    ['otro', 'otro'],
  ])('transforma hidden=%s', (value, expected) => {
    const query = plainToInstance(AdminReviewQueryDto, { hidden: value });
    expect(query.hidden).toBe(expected);
  });
});
