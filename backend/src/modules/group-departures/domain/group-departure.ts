import type {
  AgencyReference,
  RouteReference,
} from '../../../common/domain/references.js';
import { GroupDepartureStatus } from './group-departures.enums.js';

export interface GroupDeparture {
  id: string;
  agencyId: string;
  agency?: AgencyReference;
  routeId: string;
  route?: RouteReference;
  departureDate: string;
  meetingTime: string;
  meetingPoint: string;
  pricePerPerson: number;
  minPeople: number;
  maxPeople: number;
  guideName: string;
  status: GroupDepartureStatus;
  closesAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewGroupDeparture {
  agencyId: string;
  routeId: string;
  departureDate: string;
  meetingTime: string;
  meetingPoint: string;
  pricePerPerson: number;
  minPeople: number;
  maxPeople: number;
  guideName: string;
  status: GroupDepartureStatus;
  closesAt: Date;
}

export type DepartureView = GroupDeparture & { seatsTaken: number };

export function isHiddenAgency(departure: GroupDeparture, now: Date): boolean {
  const until = departure.agency?.hiddenUntil;
  return until !== null && until !== undefined && until > now;
}
