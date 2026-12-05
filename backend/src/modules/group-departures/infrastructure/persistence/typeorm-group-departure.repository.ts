import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import { UserStatus } from '../../../users/domain/users.enums.js';
import type {
  GroupDepartureRepository,
  OpenDeparturesFilter,
} from '../../application/ports/group-departure.repository.js';
import type {
  GroupDeparture,
  NewGroupDeparture,
} from '../../domain/group-departure.js';
import { GroupDepartureStatus } from '../../domain/group-departures.enums.js';
import { toDomainDeparture, toOrmDeparture } from './group-departure.mapper.js';
import { GroupDeparture as GroupDepartureOrm } from './group-departure.entity.js';

const RELATIONS = { route: true, agency: true };

const OPEN_PAGE_ROUTE_COLUMNS = [
  'route.id',
  'route.slug',
  'route.nameEs',
  'route.nameEn',
  'route.difficulty',
  'route.days',
  'route.startLatitude',
  'route.startLongitude',
];

const OPEN_PAGE_AGENCY_COLUMNS = [
  'agency.id',
  'agency.userId',
  'agency.legalName',
  'agency.ratingAverage',
  'agency.hiddenUntil',
];

@Injectable()
export class TypeOrmGroupDepartureRepository implements GroupDepartureRepository {
  constructor(
    @InjectRepository(GroupDepartureOrm)
    private readonly repository: Repository<GroupDepartureOrm>,
  ) {}

  private repo(tx?: TransactionContext): Repository<GroupDepartureOrm> {
    return (
      (tx as EntityManager | undefined)?.getRepository(GroupDepartureOrm) ??
      this.repository
    );
  }

  async insert(data: NewGroupDeparture): Promise<GroupDeparture> {
    const saved = await this.repository.save(this.repository.create(data));
    return toDomainDeparture(saved);
  }

  async save(
    departure: GroupDeparture,
    tx?: TransactionContext,
  ): Promise<GroupDeparture> {
    const saved = await this.repo(tx).save(toOrmDeparture(departure));
    return toDomainDeparture(saved);
  }

  async findById(
    id: string,
    tx?: TransactionContext,
  ): Promise<GroupDeparture | null> {
    const found = await this.repo(tx).findOne({
      where: { id },
      relations: RELATIONS,
    });
    return found ? toDomainDeparture(found) : null;
  }

  async lockById(
    id: string,
    tx: TransactionContext,
  ): Promise<GroupDeparture | null> {
    await (tx as EntityManager)
      .getRepository(GroupDepartureOrm)
      .createQueryBuilder('departure')
      .where('departure.id = :id', { id })
      .setLock('pessimistic_write')
      .getOne();
    return this.findById(id, tx);
  }

  async findOpenPage(
    filters: OpenDeparturesFilter,
  ): Promise<Page<GroupDeparture>> {
    const query = this.repository
      .createQueryBuilder('departure')
      .innerJoin('departure.route', 'route')
      .innerJoin('departure.agency', 'agency')
      .addSelect(OPEN_PAGE_ROUTE_COLUMNS)
      .addSelect(OPEN_PAGE_AGENCY_COLUMNS)
      .where('departure.status = :published', {
        published: GroupDepartureStatus.PUBLISHED,
      })
      .andWhere('departure.closesAt > :now', { now: filters.now })
      .andWhere('route.isPublished = true')
      .andWhere('(agency.hiddenUntil IS NULL OR agency.hiddenUntil <= :now)', {
        now: filters.now,
      })
      .orderBy('departure.departureDate', 'ASC')
      .addOrderBy('departure.meetingTime', 'ASC')
      .skip(filters.skip)
      .take(filters.take);
    if (filters.routeSlug) {
      query.andWhere('route.slug = :slug', { slug: filters.routeSlug });
    }
    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainDeparture), total };
  }

  async findOpenOfSuspendedAgencies(now: Date): Promise<GroupDeparture[]> {
    const found = await this.repository
      .createQueryBuilder('departure')
      .innerJoin('departure.agency', 'agency')
      .innerJoin('agency.user', 'agencyUser')
      .where('agencyUser.status = :suspended', {
        suspended: UserStatus.SUSPENDED,
      })
      .andWhere('departure.status IN (:...open)', {
        open: [GroupDepartureStatus.PUBLISHED, GroupDepartureStatus.CONFIRMED],
      })
      .andWhere(
        "((departure.departure_date + departure.meeting_time) AT TIME ZONE 'America/La_Paz') > :now",
        { now },
      )
      .getMany();
    return found.map(toDomainDeparture);
  }

  async findByAgency(agencyId: string): Promise<GroupDeparture[]> {
    const found = await this.repository.find({
      where: { agencyId },
      relations: RELATIONS,
      order: { departureDate: 'DESC' },
    });
    return found.map(toDomainDeparture);
  }

  async findDueToCloseIds(now: Date): Promise<string[]> {
    const found = await this.repository
      .createQueryBuilder('departure')
      .select(['departure.id'])
      .where('departure.status = :published', {
        published: GroupDepartureStatus.PUBLISHED,
      })
      .andWhere('departure.closesAt <= :now', { now })
      .getMany();
    return found.map((departure) => departure.id);
  }

  async completeFinished(today: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder()
      .update(GroupDepartureOrm)
      .set({ status: GroupDepartureStatus.COMPLETED })
      .where('status = :confirmed', {
        confirmed: GroupDepartureStatus.CONFIRMED,
      })
      .andWhere(
        'departure_date + (SELECT days FROM routes WHERE routes.id = group_departures.route_id) <= :today',
        { today },
      )
      .execute();
    return result.affected ?? 0;
  }
}
