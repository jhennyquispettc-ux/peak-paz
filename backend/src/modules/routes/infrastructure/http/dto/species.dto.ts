import { ApiProperty } from '@nestjs/swagger';
import type { Species } from '../../../domain/route.js';
import { SpeciesKind } from '../../../domain/routes.enums.js';

export class SpeciesDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  commonNameEs: string;

  @ApiProperty()
  commonNameEn: string;

  @ApiProperty({ nullable: true })
  scientificName: string | null;

  @ApiProperty({ enum: SpeciesKind })
  kind: SpeciesKind;

  @ApiProperty({ nullable: true })
  photoUrl: string | null;

  static fromDomain(species: Species): SpeciesDto {
    return {
      id: species.id,
      commonNameEs: species.commonNameEs,
      commonNameEn: species.commonNameEn,
      scientificName: species.scientificName,
      kind: species.kind,
      photoUrl: species.photoUrl,
    };
  }
}
