import { ApiProperty } from '@nestjs/swagger';
import type { Page } from '../../../../../common/domain/page.js';
import { PaginationMetaDto } from '../../../../../common/dto/pagination-meta.dto.js';
import type { RouteSummary } from '../../../domain/route.js';
import { RouteSummaryDto } from './route-summary.dto.js';

export class RoutePageDto {
  @ApiProperty({ type: [RouteSummaryDto] })
  data: RouteSummaryDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;

  static fromDomain(
    result: Page<RouteSummary>,
    page: number,
    limit: number,
  ): RoutePageDto {
    return {
      data: result.items.map((route) => RouteSummaryDto.fromDomain(route)),
      meta: PaginationMetaDto.of(page, limit, result.total),
    };
  }
}
