import type {
  GuideReference,
  RouteReference,
  UserReference,
} from '../../../common/domain/references.js';
import type { GroupDeparture } from '../../group-departures/domain/group-departure.js';
import { BookingSource, BookingStatus, BookingType } from './bookings.enums.js';

export interface Booking {
  id: string;
  code: string;
  type: BookingType;
  source: BookingSource;
  touristId: string | null;
  tourist?: UserReference | null;
  guideProfileId: string | null;
  guideProfile?: GuideReference | null;
  groupDepartureId: string | null;
  groupDeparture?: GroupDeparture | null;
  routeId: string | null;
  route?: RouteReference | null;
  tourDate: string | null;
  startTime: string | null;
  endsAt: Date | null;
  peopleCount: number;
  manualContact: string | null;
  totalAmount: number;
  status: BookingStatus;
  respondBy: Date | null;
  payBy: Date | null;
  acceptedAt: Date | null;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  termsVersion: string | null;
  termsAcceptedAt: Date | null;
  termsAcceptedIp: string | null;
  reconfirmedAt: Date | null;
  guideStartedAt: Date | null;
  guideStartLatitude: number | null;
  guideStartLongitude: number | null;
  guideStartDistanceM: number | null;
  touristStartedAt: Date | null;
  reconfirmationAlertedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewBooking {
  code: string;
  type: BookingType;
  source: BookingSource;
  touristId: string | null;
  guideProfileId?: string | null;
  groupDepartureId?: string | null;
  routeId?: string | null;
  tourDate?: string | null;
  startTime?: string | null;
  endsAt?: Date | null;
  peopleCount: number;
  manualContact?: string | null;
  totalAmount: number;
  status: BookingStatus;
  respondBy?: Date | null;
  payBy?: Date | null;
  acceptedAt?: Date | null;
  confirmedAt?: Date | null;
}

export interface BookingPageFilters {
  skip: number;
  take: number;
  touristId?: string;
  guideProfileId?: string;
  status?: BookingStatus;
  type?: BookingType;
}

export interface BusyWindow {
  busyFrom: Date;
  busyUntil: Date;
}

export interface TourInterval {
  startsAt: Date;
  endsAt: Date;
}
