import type { TourHelpRequest } from '../../../domain/tour-help-request.js';
import { AdminTourHelpDto } from './tour-help.dto.js';

function help(booking: Record<string, unknown>): TourHelpRequest {
  return {
    id: 'help-1',
    bookingId: 'booking-1',
    description: 'Necesitamos ayuda',
    status: 'OPEN',
    adminNote: null,
    attendedAt: null,
    createdAt: new Date('2026-06-01T00:00:00Z'),
    booking: { code: 'PP-1', ...booking },
  } as unknown as TourHelpRequest;
}

const tourist = {
  firstName: 'Ana',
  lastName: 'Pérez',
  phone: '700',
  email: 'ana@test.com',
};

describe('AdminTourHelpDto.fromHelp', () => {
  it('describe una reserva de guía con ruta y turista', () => {
    const dto = AdminTourHelpDto.fromHelp(
      help({
        tourDate: '2026-07-01',
        route: { nameEs: 'Chacaltaya' },
        tourist,
        guideProfile: {
          user: { firstName: 'Luis', lastName: 'Mamani', phone: '711' },
        },
        groupDeparture: null,
      }),
    );
    expect(dto).toMatchObject({
      bookingCode: 'PP-1',
      tourDate: '2026-07-01',
      routeNameEs: 'Chacaltaya',
      touristName: 'Ana Pérez',
      touristPhone: '700',
      touristEmail: 'ana@test.com',
      providerName: 'Luis Mamani',
      providerPhone: '711',
    });
  });

  it('prefiere la agencia y la fecha de la salida grupal', () => {
    const dto = AdminTourHelpDto.fromHelp(
      help({
        tourDate: null,
        route: null,
        tourist,
        guideProfile: null,
        groupDeparture: {
          departureDate: '2026-08-02',
          route: { nameEs: 'Huayna Potosí' },
          agency: { legalName: 'Andes SRL', user: { phone: '722' } },
        },
      }),
    );
    expect(dto).toMatchObject({
      tourDate: '2026-08-02',
      routeNameEs: 'Huayna Potosí',
      providerName: 'Andes SRL',
      providerPhone: '722',
    });
  });

  it('devuelve nulos cuando faltan todas las relaciones', () => {
    const dto = AdminTourHelpDto.fromHelp(
      help({ tourDate: null, route: null, tourist: null }),
    );
    expect(dto).toMatchObject({
      tourDate: null,
      routeNameEs: null,
      touristName: null,
      touristPhone: null,
      touristEmail: null,
      providerName: null,
      providerPhone: null,
    });
  });
});
