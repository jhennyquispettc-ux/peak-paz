import type { Booking } from '../../bookings/domain/booking.js';

export type ProviderKindName = 'GUIDE' | 'AGENCY';

export interface ProviderRef {
  kind: ProviderKindName;
  id: string;
}

export function providerOf(booking: Booking): ProviderRef {
  return booking.guideProfileId
    ? { kind: 'GUIDE', id: booking.guideProfileId }
    : { kind: 'AGENCY', id: booking.groupDeparture!.agencyId };
}
