import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type {
  GroupDeparture,
  NewGroupDeparture,
} from '../../domain/group-departure.js';

export interface OpenDeparturesFilter {
  skip: number;
  take: number;
  routeSlug?: string;
  now: Date;
}

export interface GroupDepartureRepository {
  insert(data: NewGroupDeparture): Promise<GroupDeparture>;
  save(
    departure: GroupDeparture,
    tx?: TransactionContext,
  ): Promise<GroupDeparture>;
  findById(id: string, tx?: TransactionContext): Promise<GroupDeparture | null>;
  lockById(id: string, tx: TransactionContext): Promise<GroupDeparture | null>;
  findOpenPage(filter: OpenDeparturesFilter): Promise<Page<GroupDeparture>>;
  findOpenOfSuspendedAgencies(now: Date): Promise<GroupDeparture[]>;
  findByAgency(agencyId: string): Promise<GroupDeparture[]>;
  findDueToCloseIds(now: Date): Promise<string[]>;
  completeFinished(today: string): Promise<number>;
}

export const GROUP_DEPARTURE_REPOSITORY = Symbol('GROUP_DEPARTURE_REPOSITORY');
