import type { Booking } from '../../bookings/domain/booking.js';
import { providerOf } from './provider.js';

describe('providerOf', () => {
  it('uses the guide profile of a private booking', () => {
    expect(providerOf({ guideProfileId: 'guide-1' } as Booking)).toEqual({
      kind: 'GUIDE',
      id: 'guide-1',
    });
  });

  it('uses the agency of the departure of a group booking', () => {
    const booking = {
      guideProfileId: null,
      groupDeparture: { agencyId: 'agency-1' },
    } as Booking;
    expect(providerOf(booking)).toEqual({ kind: 'AGENCY', id: 'agency-1' });
  });
});
