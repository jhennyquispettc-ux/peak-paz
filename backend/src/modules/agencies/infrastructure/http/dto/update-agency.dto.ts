import { PartialType, PickType } from '@nestjs/swagger';
import { AGENCY_LEGAL_FIELDS } from '../../../domain/agency.js';
import { RegisterAgencyDto } from './register-agency.dto.js';

export class UpdateAgencyDto extends PartialType(
  PickType(RegisterAgencyDto, [
    ...AGENCY_LEGAL_FIELDS,
    'address',
    'descriptionEs',
    'descriptionEn',
  ] as const),
) {}
