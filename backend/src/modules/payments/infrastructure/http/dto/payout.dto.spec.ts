import type { Payout } from '../../../domain/payment.js';
import { PayoutDto } from './payout.dto.js';

const timing = {
  stage: 'READY' as never,
  payableAt: new Date('2026-07-01T00:00:00Z'),
};

function payout(booking: Record<string, unknown>): Payout {
  return {
    id: 'payout-1',
    bookingId: 'booking-1',
    grossAmount: 100,
    commissionRate: 10,
    commissionAmount: 10,
    penaltyDeduction: 0,
    netAmount: 90,
    status: 'PENDING',
    paidAt: null,
    createdAt: new Date('2026-06-01T00:00:00Z'),
    booking: { code: 'PP-1', ...booking },
  } as unknown as Payout;
}

describe('PayoutDto.fromEntity', () => {
  it('describe una reserva de guía', () => {
    const dto = PayoutDto.fromEntity(
      payout({
        tourDate: '2026-06-20',
        route: { nameEs: 'Chacaltaya' },
        groupDeparture: null,
        guideProfile: { user: { firstName: 'Luis', lastName: 'Mamani' } },
      }),
      timing,
    );
    expect(dto).toMatchObject({
      bookingCode: 'PP-1',
      tourDate: '2026-06-20',
      routeNameEs: 'Chacaltaya',
      providerName: 'Luis Mamani',
      stage: 'READY',
      payableAt: timing.payableAt,
    });
  });

  it('describe una salida grupal con el nombre de la agencia', () => {
    const dto = PayoutDto.fromEntity(
      payout({
        tourDate: null,
        route: null,
        groupDeparture: {
          departureDate: '2026-08-01',
          route: { nameEs: 'Huayna Potosí' },
          agency: { legalName: 'Andes SRL' },
        },
        guideProfile: null,
      }),
      timing,
    );
    expect(dto).toMatchObject({
      tourDate: '2026-08-01',
      routeNameEs: 'Huayna Potosí',
      providerName: 'Andes SRL',
    });
  });

  it('devuelve nulos si la reserva no tiene relaciones cargadas', () => {
    const dto = PayoutDto.fromEntity(payout({}), timing);
    expect(dto).toMatchObject({
      tourDate: null,
      routeNameEs: null,
      providerName: null,
    });
  });

  it('mapea la fila con su etapa', () => {
    const dto = PayoutDto.fromRow({
      payout: payout({}),
      ...timing,
    } as never);
    expect(dto.stage).toBe('READY');
  });
});
