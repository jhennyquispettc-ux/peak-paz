import { omit } from '../../../../common/infrastructure/omit.js';
import {
  mapRelation,
  toAgencyReference,
  toRouteReference,
} from '../../../../common/infrastructure/reference-mappers.js';
import type { GroupDeparture } from '../../domain/group-departure.js';
import { GroupDeparture as GroupDepartureOrm } from './group-departure.entity.js';

export function toDomainDeparture(orm: GroupDepartureOrm): GroupDeparture {
  const departure: GroupDeparture = omit(orm, ['agency', 'route']);
  const agency = mapRelation(orm.agency, toAgencyReference);
  const route = mapRelation(orm.route, toRouteReference);
  if (agency) departure.agency = agency;
  if (route) departure.route = route;
  return departure;
}

export function toOrmDeparture(departure: GroupDeparture): GroupDepartureOrm {
  return Object.assign(
    new GroupDepartureOrm(),
    omit(departure, ['agency', 'route', 'createdAt', 'updatedAt']),
  );
}
