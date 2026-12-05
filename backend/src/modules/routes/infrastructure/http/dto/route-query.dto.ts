import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../../../common/dto/pagination-query.dto.js';
import type { RouteFilters } from '../../../domain/route.js';
import { Difficulty } from '../../../domain/routes.enums.js';

export class RouteQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: Difficulty })
  @IsOptional()
  @IsEnum(Difficulty)
  difficulty?: Difficulty;

  @ApiPropertyOptional({ minimum: 1, description: 'Rutas de hasta N días' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxDays?: number;

  @ApiPropertyOptional({ description: 'Busca por nombre en español o inglés' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export function toRouteFilters(
  query: RouteQueryDto,
): Omit<RouteFilters, 'isPublished'> {
  return {
    skip: query.skip,
    take: query.limit,
    difficulty: query.difficulty,
    maxDays: query.maxDays,
    search: query.search,
  };
}
