export enum ProviderKind {
  GUIDE = 'GUIDE',
  AGENCY = 'AGENCY',
}

export interface SanctionedProvider {
  kind: ProviderKind;
  id: string;
}
