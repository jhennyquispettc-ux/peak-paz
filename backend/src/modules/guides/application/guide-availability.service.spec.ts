import { weekdayOf } from '../../../common/time/la-paz-time.js';
import { AvailabilityMode } from '../domain/guides.enums.js';
import {
  AvailableDateNotFoundError,
  CommitmentNotFoundError,
  CommitmentOverlapsBookingError,
  DateInPastError,
  GuideNotFoundError,
  InvalidDateRangeError,
} from '../domain/guides.errors.js';
import {
  InvalidTimeRangeError,
  OverlappingSlotsError,
} from '../domain/guides.errors.js';
import { GuideAvailabilityService } from './guide-availability.service.js';

const now = new Date('2026-06-10T16:00:00Z');
const tx = {} as never;

function build(
  options: {
    profile?: Record<string, unknown> | null;
    datesOnDay?: { timeFrom: string; timeTo: string }[];
    blockingBooking?: boolean;
  } = {},
) {
  const profile =
    options.profile === undefined
      ? { id: 'guide-1', availabilityMode: AvailabilityMode.WEEKLY }
      : options.profile;
  const guides = {
    findPlainByUserId: vi.fn(async () => profile),
    save: vi.fn(async (value) => value),
    hasBlockingBooking: vi.fn(async () => options.blockingBooking ?? false),
  };
  const schedule = {
    slotsOf: vi.fn(async () => []),
    datesFrom: vi.fn(async () => []),
    commitmentsEndingAfter: vi.fn(async () => []),
    replaceSlots: vi.fn(async () => undefined),
    datesOn: vi.fn(async () => options.datesOnDay ?? []),
    insertDate: vi.fn(async (value) => ({ id: 'date-1', ...value })),
    deleteDate: vi.fn(async () => true),
    insertCommitment: vi.fn(async (value) => ({ id: 'c-1', ...value })),
    deleteCommitment: vi.fn(async () => true),
    datesBetween: vi.fn(async () => []),
    slotsByTime: vi.fn(async () => []),
    commitmentsBetween: vi.fn(async () => []),
  };
  const settings = { getNumber: vi.fn(async () => 30) };
  const service = new GuideAvailabilityService(
    { run: async (work) => work(tx) },
    { now: () => now },
    settings as never,
    guides as never,
    schedule as never,
  );
  return { service, guides, schedule, settings };
}

describe('GuideAvailabilityService', () => {
  it('falla si el usuario no tiene perfil de guía', async () => {
    const { service } = build({ profile: null });
    await expect(service.getSchedule('user-1')).rejects.toBeInstanceOf(
      GuideNotFoundError,
    );
  });

  it('devuelve la agenda con el modo del perfil', async () => {
    const { service } = build();
    expect(await service.getSchedule('user-1')).toMatchObject({
      mode: AvailabilityMode.WEEKLY,
      slots: [],
    });
  });

  it('cambia el modo de disponibilidad', async () => {
    const { service, guides } = build();
    await service.setMode('user-1', AvailabilityMode.BY_DATE);
    expect(guides.save).toHaveBeenCalledWith(
      expect.objectContaining({ availabilityMode: AvailabilityMode.BY_DATE }),
    );
  });

  it('valida y reemplaza las franjas semanales', async () => {
    const { service, schedule } = build();
    await service.setSlots('user-1', [
      { weekday: 1, timeFrom: '08:00', timeTo: '12:00' },
    ]);
    expect(schedule.replaceSlots).toHaveBeenCalledWith(
      'guide-1',
      [
        {
          guideProfileId: 'guide-1',
          weekday: 1,
          timeFrom: '08:00',
          timeTo: '12:00',
        },
      ],
      tx,
    );
    await expect(
      service.setSlots('user-1', [
        { weekday: 1, timeFrom: '12:00', timeTo: '08:00' },
      ]),
    ).rejects.toBeInstanceOf(InvalidTimeRangeError);
    await expect(
      service.setSlots('user-1', [
        { weekday: 1, timeFrom: '08:00', timeTo: '10:00' },
        { weekday: 1, timeFrom: '09:00', timeTo: '11:00' },
      ]),
    ).rejects.toBeInstanceOf(OverlappingSlotsError);
  });

  describe('fechas disponibles', () => {
    it('rechaza fechas pasadas', async () => {
      const { service } = build();
      await expect(
        service.addAvailableDate('user-1', {
          date: '2026-06-01',
          timeFrom: '08:00',
          timeTo: '12:00',
        }),
      ).rejects.toBeInstanceOf(DateInPastError);
    });

    it('rechaza una ventana que se cruza con otra del mismo día', async () => {
      const { service } = build({
        datesOnDay: [{ timeFrom: '08:00:00', timeTo: '12:00:00' }],
      });
      await expect(
        service.addAvailableDate('user-1', {
          date: '2026-06-20',
          timeFrom: '10:00',
          timeTo: '14:00',
        }),
      ).rejects.toBeInstanceOf(OverlappingSlotsError);
    });

    it('registra una ventana válida', async () => {
      const { service, schedule } = build();
      await service.addAvailableDate('user-1', {
        date: '2026-06-20',
        timeFrom: '08:00',
        timeTo: '12:00',
      });
      expect(schedule.insertDate).toHaveBeenCalledWith({
        guideProfileId: 'guide-1',
        date: '2026-06-20',
        timeFrom: '08:00',
        timeTo: '12:00',
      });
    });

    it('elimina una fecha propia y falla si no existe', async () => {
      const { service, schedule } = build();
      await service.removeAvailableDate('user-1', 'date-1');
      schedule.deleteDate.mockResolvedValueOnce(false);
      await expect(
        service.removeAvailableDate('user-1', 'date-2'),
      ).rejects.toBeInstanceOf(AvailableDateNotFoundError);
    });
  });

  describe('compromisos', () => {
    const base = {
      title: 'Viaje',
      dateFrom: '2026-06-20',
      dateTo: '2026-06-21',
    };

    it('rechaza rangos invertidos', async () => {
      const { service } = build();
      await expect(
        service.addCommitment('user-1', {
          ...base,
          dateFrom: '2026-06-22',
          timeFrom: '10:00',
          timeTo: '09:00',
        }),
      ).rejects.toBeInstanceOf(InvalidDateRangeError);
    });

    it('rechaza compromisos que ya terminaron', async () => {
      const { service } = build();
      await expect(
        service.addCommitment('user-1', {
          title: 'Pasado',
          dateFrom: '2026-06-01',
          dateTo: '2026-06-02',
        }),
      ).rejects.toBeInstanceOf(DateInPastError);
    });

    it('rechaza compromisos que chocan con una reserva', async () => {
      const { service, schedule } = build({ blockingBooking: true });
      await expect(
        service.addCommitment('user-1', base),
      ).rejects.toBeInstanceOf(CommitmentOverlapsBookingError);
      expect(schedule.insertCommitment).not.toHaveBeenCalled();
    });

    it('registra un compromiso de días completos con notas nulas', async () => {
      const { service, schedule } = build();
      await service.addCommitment('user-1', base);
      const saved = schedule.insertCommitment.mock.calls[0][0];
      expect(saved.notes).toBeNull();
      expect(saved.endsAt.getTime() - saved.startsAt.getTime()).toBe(
        2 * 24 * 3_600_000,
      );
    });

    it('registra un compromiso con horas y notas', async () => {
      const { service, schedule } = build();
      await service.addCommitment('user-1', {
        ...base,
        dateTo: '2026-06-20',
        timeFrom: '09:00',
        timeTo: '11:00',
        notes: 'Reunión',
      });
      const saved = schedule.insertCommitment.mock.calls[0][0];
      expect(saved.notes).toBe('Reunión');
      expect(saved.endsAt.getTime() - saved.startsAt.getTime()).toBe(
        2 * 3_600_000,
      );
    });

    it('elimina un compromiso propio y falla si no existe', async () => {
      const { service, schedule } = build();
      await service.removeCommitment('user-1', 'c-1');
      schedule.deleteCommitment.mockResolvedValueOnce(false);
      await expect(
        service.removeCommitment('user-1', 'c-2'),
      ).rejects.toBeInstanceOf(CommitmentNotFoundError);
    });
  });

  describe('ventanas disponibles', () => {
    it('en modo por fecha recorta las horas de las fechas registradas', async () => {
      const { service, schedule } = build();
      schedule.datesBetween.mockResolvedValueOnce([
        { date: '2026-06-20', timeFrom: '08:00:00', timeTo: '12:00:00' },
      ] as never);
      const windows = await service.windowsBetween(
        { id: 'guide-1', availabilityMode: AvailabilityMode.BY_DATE } as never,
        '2026-06-20',
        '2026-06-21',
      );
      expect(windows).toEqual([
        { date: '2026-06-20', timeFrom: '08:00', timeTo: '12:00' },
      ]);
    });

    it('en modo semanal expande las franjas a los días del rango', async () => {
      const { service, schedule } = build();
      const weekday = weekdayOf('2026-06-20');
      schedule.slotsByTime.mockResolvedValueOnce([
        { weekday, timeFrom: '08:00:00', timeTo: '12:00:00' },
        {
          weekday: (weekday + 1) % 7,
          timeFrom: '09:00:00',
          timeTo: '10:00:00',
        },
      ] as never);
      const windows = await service.windowsBetween(
        { id: 'guide-1', availabilityMode: AvailabilityMode.WEEKLY } as never,
        '2026-06-20',
        '2026-06-26',
      );
      expect(windows.filter((w) => w.date === '2026-06-20')).toEqual([
        { date: '2026-06-20', timeFrom: '08:00', timeTo: '12:00' },
      ]);
      expect(windows).toHaveLength(2);
    });

    it('delega la consulta de compromisos', async () => {
      const { service, schedule } = build();
      await service.commitmentsBetween('guide-1', now, now);
      expect(schedule.commitmentsBetween).toHaveBeenCalledWith(
        'guide-1',
        now,
        now,
      );
    });
  });
});
