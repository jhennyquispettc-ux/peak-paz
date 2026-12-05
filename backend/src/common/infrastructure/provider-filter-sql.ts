import { ProviderKind } from '../domain/provider.js';

export function providerFilterSql(kind: ProviderKind): string {
  return kind === ProviderKind.GUIDE
    ? 'booking.guideProfileId = :providerId'
    : 'departure.agencyId = :providerId';
}
