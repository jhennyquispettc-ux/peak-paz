import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import type { GuideSchedule } from '../../../domain/guide-schedule.js';
import { AvailabilityMode } from '../../../domain/guides.enums.js';
import { AvailabilitySlotDto } from './availability-slot.dto.js';
import { AvailableDateDto } from './available-date.dto.js';
import { CommitmentDto } from './commitment.dto.js';

export class SetAvailabilityModeDto {
  @ApiProperty({
    enum: AvailabilityMode,
    description:
      'WEEKLY usa los horarios semanales. BY_DATE usa solo las fechas disponibles',
  })
  @IsEnum(AvailabilityMode)
  mode: AvailabilityMode;
}

export class GuideScheduleDto {
  @ApiProperty({ enum: AvailabilityMode })
  mode: AvailabilityMode;

  @ApiProperty({ type: [AvailabilitySlotDto] })
  slots: AvailabilitySlotDto[];

  @ApiProperty({
    type: [AvailableDateDto],
    description: 'Fechas disponibles desde hoy',
  })
  availableDates: AvailableDateDto[];

  @ApiProperty({
    type: [CommitmentDto],
    description: 'Compromisos que todavía no terminaron',
  })
  commitments: CommitmentDto[];

  static fromDomain(schedule: GuideSchedule): GuideScheduleDto {
    return {
      mode: schedule.mode,
      slots: schedule.slots.map((slot) => AvailabilitySlotDto.fromDomain(slot)),
      availableDates: schedule.availableDates.map((date) =>
        AvailableDateDto.fromDomain(date),
      ),
      commitments: schedule.commitments.map((commitment) =>
        CommitmentDto.fromDomain(commitment),
      ),
    };
  }
}
