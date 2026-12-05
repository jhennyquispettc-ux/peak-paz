import { Logger } from '@nestjs/common';
import type { BookingExpirationService } from '../../application/booking-expiration.service.js';
import type { ReschedulesService } from '../../application/reschedules.service.js';
import type { TourChecksService } from '../../application/tour-checks.service.js';
import {
  BookingExpirationScheduler,
  ReconfirmationAlertScheduler,
  RescheduleExpiryScheduler,
} from './booking-schedulers.js';

Logger.overrideLogger(false);

describe('planificadores de reservas', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('BookingExpirationScheduler', () => {
    it('expira las reservas vencidas', async () => {
      const expireOverdue = vi.fn(async () => undefined);
      await new BookingExpirationScheduler({
        expireOverdue,
      } as unknown as BookingExpirationService).run();
      expect(expireOverdue).toHaveBeenCalledWith(expect.any(Date));
    });

    it('registra el error con su traza sin propagarlo', async () => {
      const error = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      const failure = new Error('base caída');
      await new BookingExpirationScheduler({
        expireOverdue: vi.fn().mockRejectedValue(failure),
      } as unknown as BookingExpirationService).run();
      expect(error).toHaveBeenCalledWith(
        'Booking expiration failed',
        failure.stack,
      );
    });

    it('registra errores que no son instancias de Error', async () => {
      const error = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      await new BookingExpirationScheduler({
        expireOverdue: vi.fn().mockRejectedValue('texto'),
      } as unknown as BookingExpirationService).run();
      expect(error).toHaveBeenCalledWith(
        'Booking expiration failed',
        undefined,
      );
    });
  });

  describe('RescheduleExpiryScheduler', () => {
    it('informa cuántos cambios de fecha expiraron', async () => {
      const log = vi
        .spyOn(Logger.prototype, 'log')
        .mockImplementation(() => undefined);
      await new RescheduleExpiryScheduler({
        expireDue: vi.fn(async () => 2),
      } as unknown as ReschedulesService).run();
      expect(log).toHaveBeenCalledWith('2 date changes expired');
    });

    it('no registra nada si no expiró ninguno', async () => {
      const log = vi
        .spyOn(Logger.prototype, 'log')
        .mockImplementation(() => undefined);
      await new RescheduleExpiryScheduler({
        expireDue: vi.fn(async () => 0),
      } as unknown as ReschedulesService).run();
      expect(log).not.toHaveBeenCalled();
    });

    it('registra el error sin propagarlo', async () => {
      const error = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      await new RescheduleExpiryScheduler({
        expireDue: vi.fn().mockRejectedValue(new Error('fallo')),
      } as unknown as ReschedulesService).run();
      expect(error).toHaveBeenCalledWith(
        'Date change expiry failed',
        expect.any(String),
      );
    });
  });

  describe('ReconfirmationAlertScheduler', () => {
    it('avisa de las reconfirmaciones pendientes', async () => {
      const alertMissedReconfirmations = vi.fn(async () => undefined);
      await new ReconfirmationAlertScheduler({
        alertMissedReconfirmations,
      } as unknown as TourChecksService).run();
      expect(alertMissedReconfirmations).toHaveBeenCalledWith(expect.any(Date));
    });

    it('registra el error sin propagarlo', async () => {
      const error = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      await new ReconfirmationAlertScheduler({
        alertMissedReconfirmations: vi.fn().mockRejectedValue(new Error('x')),
      } as unknown as TourChecksService).run();
      expect(error).toHaveBeenCalledWith(
        'Reconfirmation alerts failed',
        expect.any(String),
      );
    });
  });
});
