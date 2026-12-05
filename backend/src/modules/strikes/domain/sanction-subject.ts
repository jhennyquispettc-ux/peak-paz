import type { Booking } from '../../bookings/domain/booking.js';
import { ProviderKind } from '../../../common/domain/provider.js';
import type { GroupDeparture } from '../../group-departures/domain/group-departure.js';

export interface SanctionSubject {
  providerKind: ProviderKind;
  bookingId: string | null;
  bookingCode: string | null;
  groupDepartureId: string | null;
  tourDate: string | null;
  startTime: string | null;
  routeNameEs: string | null;
  guideProfileId: string | null;
  guideName: string | null;
  agencyId: string | null;
  agencyName: string | null;
}

export function subjectOf(
  booking: Booking | null | undefined,
  departure: GroupDeparture | null | undefined,
): SanctionSubject {
  const guideUser = booking?.guideProfile?.user;
  return {
    providerKind: departure ? ProviderKind.AGENCY : ProviderKind.GUIDE,
    bookingId: booking?.id ?? null,
    bookingCode: booking?.code ?? null,
    groupDepartureId: departure?.id ?? null,
    tourDate: booking?.tourDate ?? departure?.departureDate ?? null,
    startTime: booking?.startTime ?? departure?.meetingTime ?? null,
    routeNameEs: (booking?.route ?? departure?.route)?.nameEs ?? null,
    guideProfileId: booking?.guideProfileId ?? null,
    guideName: guideUser
      ? `${guideUser.firstName} ${guideUser.lastName}`
      : null,
    agencyId: departure?.agencyId ?? null,
    agencyName: departure?.agency?.legalName ?? null,
  };
}
