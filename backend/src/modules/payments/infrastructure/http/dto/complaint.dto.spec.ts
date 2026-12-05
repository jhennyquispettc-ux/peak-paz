import type { Complaint } from '../../../domain/complaint.js';
import { ComplaintDto, ComplaintPageDto } from './complaint.dto.js';

function complaint(booking: Record<string, unknown>): Complaint {
  return {
    id: 'complaint-1',
    description: 'Descripción',
    reason: 'GUIDE_NO_SHOW',
    status: 'OPEN',
    refundPercent: null,
    deductionAmount: 0,
    deductionSettled: 0,
    resolution: null,
    resolvedAt: null,
    createdAt: new Date('2026-06-01T00:00:00Z'),
    booking: { id: 'booking-1', code: 'PP-1', status: 'CONFIRMED', ...booking },
  } as unknown as Complaint;
}

describe('ComplaintDto.fromEntity', () => {
  it('identifica al guía como proveedor de una reserva individual', () => {
    const dto = ComplaintDto.fromEntity(
      complaint({
        tourDate: '2026-06-20',
        startTime: '07:00',
        route: { nameEs: 'Chacaltaya' },
        guideProfileId: 'guide-1',
        guideProfile: { user: { firstName: 'Luis', lastName: 'Mamani' } },
        tourist: { firstName: 'Ana', lastName: 'Pérez' },
        groupDeparture: null,
      }),
    );
    expect(dto).toMatchObject({
      providerKind: 'GUIDE',
      groupDepartureId: null,
      tourDate: '2026-06-20',
      startTime: '07:00',
      routeNameEs: 'Chacaltaya',
      guideName: 'Luis Mamani',
      agencyId: null,
      agencyName: null,
      touristName: 'Ana Pérez',
    });
  });

  it('identifica a la agencia en una salida grupal', () => {
    const dto = ComplaintDto.fromEntity(
      complaint({
        tourDate: null,
        startTime: null,
        route: null,
        guideProfileId: null,
        guideProfile: null,
        tourist: null,
        groupDeparture: {
          id: 'dep-1',
          departureDate: '2026-08-01',
          meetingTime: '06:30',
          route: { nameEs: 'Huayna Potosí' },
          agencyId: 'agency-1',
          agency: { legalName: 'Andes SRL' },
        },
      }),
    );
    expect(dto).toMatchObject({
      providerKind: 'AGENCY',
      groupDepartureId: 'dep-1',
      tourDate: '2026-08-01',
      startTime: '06:30',
      routeNameEs: 'Huayna Potosí',
      guideName: null,
      agencyId: 'agency-1',
      agencyName: 'Andes SRL',
      touristName: null,
    });
  });

  it('devuelve nulos si no hay ruta ni salida', () => {
    const dto = ComplaintDto.fromEntity(
      complaint({ guideProfileId: null, groupDeparture: null }),
    );
    expect(dto.routeNameEs).toBeNull();
    expect(dto.tourDate).toBeNull();
    expect(dto.startTime).toBeNull();
  });

  it('pagina con metadatos', () => {
    const page = ComplaintPageDto.fromPage(
      { items: [complaint({ groupDeparture: null })], total: 1 },
      { page: 1, limit: 10 },
    );
    expect(page.data).toHaveLength(1);
    expect(page.meta.total).toBe(1);
  });
});
