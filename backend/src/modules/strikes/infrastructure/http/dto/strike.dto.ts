import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { PaginationMetaDto } from '../../../../../common/dto/pagination-meta.dto.js';
import { PaginationQueryDto } from '../../../../../common/dto/pagination-query.dto.js';
import { ProviderKind } from '../../../../../common/domain/provider.js';
import { subjectOf } from '../../../domain/sanction-subject.js';
import type { SanctionsSummary, Strike } from '../../../domain/strike.js';
import { StrikeReason, StrikeStatus } from '../../../domain/strikes.enums.js';

export class StrikeQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: StrikeStatus })
  @IsOptional()
  @IsEnum(StrikeStatus)
  status?: StrikeStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  guideProfileId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  agencyId?: string;
}

export class SanctionSubjectDto {
  @ApiProperty({
    enum: ProviderKind,
    description:
      'GUIDE para reservas particulares, AGENCY para salidas grupales',
  })
  providerKind: ProviderKind;

  @ApiProperty({ format: 'uuid', nullable: true })
  bookingId: string | null;

  @ApiProperty({ example: 'PP-7K3M9QX2', nullable: true })
  bookingCode: string | null;

  @ApiProperty({ format: 'uuid', nullable: true })
  groupDepartureId: string | null;

  @ApiProperty({ example: '2026-12-05', nullable: true })
  tourDate: string | null;

  @ApiProperty({ example: '07:00:00', nullable: true })
  startTime: string | null;

  @ApiProperty({ nullable: true })
  routeNameEs: string | null;

  @ApiProperty({ format: 'uuid', nullable: true })
  guideProfileId: string | null;

  @ApiProperty({ example: 'Juan Mamani', nullable: true })
  guideName: string | null;

  @ApiProperty({ format: 'uuid', nullable: true })
  agencyId: string | null;

  @ApiProperty({ example: 'Andes Trek SRL', nullable: true })
  agencyName: string | null;
}

export class StrikeDto extends SanctionSubjectDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: StrikeReason })
  reason: StrikeReason;

  @ApiProperty({ enum: StrikeStatus })
  status: StrikeStatus;

  @ApiProperty({ example: 1, description: 'Una no presentación cuenta como 2' })
  weight: number;

  @ApiProperty()
  expiresAt: Date;

  @ApiProperty()
  createdAt: Date;

  static fromStrike(strike: Strike): StrikeDto {
    return Object.assign(subjectOf(strike.booking, strike.groupDeparture), {
      id: strike.id,
      reason: strike.reason,
      status: strike.status,
      weight: strike.weight,
      expiresAt: strike.expiresAt,
      createdAt: strike.createdAt,
    });
  }
}

export class StrikePageDto {
  @ApiProperty({ type: [StrikeDto] })
  data: StrikeDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export class SanctionsSummaryDto {
  @ApiProperty({ example: 1, description: 'Strikes activos y sin vencer' })
  activeStrikes: number;

  @ApiProperty({ example: 2 })
  strikesToHide: number;

  @ApiProperty({ example: 3 })
  strikesToSuspend: number;

  @ApiProperty({
    nullable: true,
    description: 'Fecha hasta la que el perfil no aparece en el catálogo',
  })
  hiddenUntil: Date | null;

  @ApiProperty({
    example: 30,
    description: 'Multas en bolivianos que todavía se descontarán',
  })
  pendingFines: number;

  @ApiProperty({ type: [StrikeDto] })
  strikes: StrikeDto[];

  static fromSummary(summary: SanctionsSummary): SanctionsSummaryDto {
    return {
      ...summary,
      strikes: summary.strikes.map((strike) => StrikeDto.fromStrike(strike)),
    };
  }
}
