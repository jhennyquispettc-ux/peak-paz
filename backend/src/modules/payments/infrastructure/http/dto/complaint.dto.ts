import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { PaginationMetaDto } from '../../../../../common/dto/pagination-meta.dto.js';
import { PaginationQueryDto } from '../../../../../common/dto/pagination-query.dto.js';
import type { SanctionSubject } from '../../../../strikes/domain/sanction-subject.js';
import {
  SanctionSubjectDto,
  StrikeDto,
} from '../../../../strikes/infrastructure/http/dto/strike.dto.js';
import type { Complaint } from '../../../domain/complaint.js';
import type { Booking } from '../../../../bookings/domain/booking.js';
import type { Page } from '../../../../../common/domain/page.js';
import type { ComplaintResolution } from '../../../application/complaints.service.js';
import { ProviderKind } from '../../../../../common/domain/provider.js';
import { SanctionLevel } from '../../../../strikes/domain/sanctions.js';
import {
  ComplaintReason,
  ComplaintStatus,
} from '../../../../strikes/domain/strikes.enums.js';
import { BookingStatus } from '../../../../bookings/domain/bookings.enums.js';
import { RefundDto } from './payment.dto.js';

export class CreateComplaintDto {
  @ApiProperty({
    example:
      'El guía nos dejó solos en el descenso y llegamos de noche sin linterna.',
  })
  @IsString()
  @Length(20, 2000)
  description: string;

  @ApiPropertyOptional({
    enum: ComplaintReason,
    default: ComplaintReason.GENERAL,
    description: 'NO_SHOW si el guía o la agencia no se presentó',
  })
  @IsOptional()
  @IsEnum(ComplaintReason)
  reason?: ComplaintReason;
}

export class ComplaintQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ComplaintStatus })
  @IsOptional()
  @IsEnum(ComplaintStatus)
  status?: ComplaintStatus;
}

export class ResolveComplaintDto {
  @ApiProperty({ enum: [ComplaintStatus.ACCEPTED, ComplaintStatus.REJECTED] })
  @IsIn([ComplaintStatus.ACCEPTED, ComplaintStatus.REJECTED])
  decision: ComplaintStatus.ACCEPTED | ComplaintStatus.REJECTED;

  @ApiPropertyOptional({
    example: 50,
    minimum: 0,
    maximum: 100,
    description:
      'Obligatorio al aceptar, salvo en una no presentación que siempre devuelve el 100%. Porcentaje de lo pagado que se devuelve al turista y se descuenta al proveedor',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  refundPercent?: number;

  @ApiPropertyOptional({
    default: false,
    description: 'Solo al aceptar. Da un strike al guía o a la agencia',
  })
  @IsOptional()
  @IsBoolean()
  strike?: boolean;

  @ApiProperty({ example: 'El guía no acompañó al grupo en el descenso.' })
  @IsString()
  @Length(5, 1000)
  resolution: string;
}

function complaintSubjectOf(booking: Booking): SanctionSubject {
  const departure = booking.groupDeparture;
  const guideUser = booking.guideProfile?.user;
  return {
    providerKind: departure ? ProviderKind.AGENCY : ProviderKind.GUIDE,
    bookingId: booking.id,
    bookingCode: booking.code,
    groupDepartureId: departure?.id ?? null,
    tourDate: booking.tourDate ?? departure?.departureDate ?? null,
    startTime: booking.startTime ?? departure?.meetingTime ?? null,
    routeNameEs: (booking.route ?? departure?.route)?.nameEs ?? null,
    guideProfileId: booking.guideProfileId,
    guideName: guideUser
      ? `${guideUser.firstName} ${guideUser.lastName}`
      : null,
    agencyId: departure?.agencyId ?? null,
    agencyName: departure?.agency?.legalName ?? null,
  };
}

export class ComplaintDto extends SanctionSubjectDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Tom Becker', nullable: true })
  touristName: string | null;

  @ApiProperty()
  description: string;

  @ApiProperty({ enum: ComplaintReason })
  reason: ComplaintReason;

  @ApiProperty({ enum: BookingStatus })
  bookingStatus: BookingStatus;

  @ApiProperty({ enum: ComplaintStatus })
  status: ComplaintStatus;

  @ApiProperty({ example: 50, nullable: true })
  refundPercent: number | null;

  @ApiProperty({
    example: 75,
    description: 'Bolivianos que se descuentan al proveedor por el reembolso',
  })
  deductionAmount: number;

  @ApiProperty({ example: 75, description: 'Parte ya descontada' })
  deductionSettled: number;

  @ApiProperty({ nullable: true })
  resolution: string | null;

  @ApiProperty({ nullable: true })
  resolvedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  static fromEntity(complaint: Complaint): ComplaintDto {
    const booking = complaint.booking;
    const tourist = booking.tourist;
    return Object.assign(complaintSubjectOf(booking), {
      id: complaint.id,
      touristName: tourist ? `${tourist.firstName} ${tourist.lastName}` : null,
      description: complaint.description,
      reason: complaint.reason as ComplaintReason,
      bookingStatus: booking.status,
      status: complaint.status as ComplaintStatus,
      refundPercent: complaint.refundPercent,
      deductionAmount: complaint.deductionAmount,
      deductionSettled: complaint.deductionSettled,
      resolution: complaint.resolution,
      resolvedAt: complaint.resolvedAt,
      createdAt: complaint.createdAt,
    });
  }
}

export class ComplaintPageDto {
  @ApiProperty({ type: [ComplaintDto] })
  data: ComplaintDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;

  static fromPage(
    page: Page<Complaint>,
    query: { page: number; limit: number },
  ): ComplaintPageDto {
    return {
      data: page.items.map((complaint) => ComplaintDto.fromEntity(complaint)),
      meta: PaginationMetaDto.of(query.page, query.limit, page.total),
    };
  }
}

export class ComplaintResolutionDto {
  @ApiProperty({ type: ComplaintDto })
  complaint: ComplaintDto;

  @ApiProperty({ type: RefundDto, nullable: true })
  refund: RefundDto | null;

  @ApiProperty({ type: StrikeDto, nullable: true })
  strike: StrikeDto | null;

  @ApiProperty({ example: 1, nullable: true })
  activeStrikes: number | null;

  @ApiProperty({ enum: SanctionLevel, nullable: true })
  sanction: SanctionLevel | null;

  static fromResolution(result: ComplaintResolution): ComplaintResolutionDto {
    return {
      complaint: ComplaintDto.fromEntity(result.complaint),
      refund: RefundDto.fromOutcome(result.refund),
      strike: result.strike as StrikeDto | null,
      activeStrikes: result.activeStrikes,
      sanction: result.sanction as SanctionLevel | null,
    };
  }
}
