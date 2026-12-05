import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import {
  ComplaintDto,
  ComplaintPageDto,
  ComplaintQueryDto,
  ComplaintResolutionDto,
  CreateComplaintDto,
  ResolveComplaintDto,
} from './dto/complaint.dto.js';
import { ComplaintsService } from '../../application/complaints.service.js';

@ApiTags('Complaints')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@ApiNotFoundResponse({ type: ProblemDetailsDto })
@Controller()
export class ComplaintsController {
  constructor(private readonly complaints: ComplaintsService) {}

  @Post('bookings/:id/complaints')
  @Roles(UserRole.TOURIST)
  @ApiOperation({
    summary:
      'Reclamar desde el inicio del tour hasta 72 horas después del final, una vez. La liquidación del proveedor queda retenida',
  })
  @ApiCreatedResponse({ type: ComplaintDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async open(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateComplaintDto,
  ): Promise<ComplaintDto> {
    return ComplaintDto.fromEntity(
      await this.complaints.open(user.id, id, dto.description, dto.reason),
    );
  }

  @Get('bookings/:id/complaints')
  @Roles(UserRole.TOURIST)
  @ApiOperation({ summary: 'Ver mi reclamo de un tour y su resolución' })
  @ApiOkResponse({ type: ComplaintDto })
  async getMine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ComplaintDto> {
    return ComplaintDto.fromEntity(
      await this.complaints.getForTourist(user.id, id),
    );
  }

  @Get('admin/complaints')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Listar reclamos, los más antiguos primero' })
  @ApiOkResponse({ type: ComplaintPageDto })
  async list(@Query() query: ComplaintQueryDto): Promise<ComplaintPageDto> {
    const page = await this.complaints.list({
      skip: query.skip,
      take: query.limit,
      status: query.status,
    });
    return ComplaintPageDto.fromPage(page, query);
  }

  @Get('admin/complaints/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Ver un reclamo' })
  @ApiOkResponse({ type: ComplaintDto })
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<ComplaintDto> {
    return ComplaintDto.fromEntity(await this.complaints.get(id));
  }

  @Post('admin/complaints/:id/resolve')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Resolver el reclamo: rechazarlo, o aceptarlo con un reembolso del 0 al 100% descontado al proveedor y un strike opcional',
  })
  @ApiOkResponse({ type: ComplaintResolutionDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  @ApiBadGatewayResponse({ type: ProblemDetailsDto })
  async resolve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveComplaintDto,
  ): Promise<ComplaintResolutionDto> {
    return ComplaintResolutionDto.fromResolution(
      await this.complaints.resolve(user.id, id, dto),
    );
  }
}
