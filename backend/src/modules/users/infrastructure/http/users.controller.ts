import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PaginationMetaDto } from '../../../../common/dto/pagination-meta.dto.js';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import type { AuthenticatedUser } from '../../../auth/domain/authenticated-user.js';
import { AllowUnverifiedEmail } from '../../../auth/infrastructure/http/decorators/allow-unverified-email.decorator.js';
import { CurrentUser } from '../../../auth/infrastructure/http/decorators/current-user.decorator.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import { UsersService } from '../../application/users.service.js';
import { UserRole } from '../../domain/users.enums.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { UserPageDto } from './dto/user-page.dto.js';
import { UserQueryDto } from './dto/user-query.dto.js';
import { UserDto } from './dto/user.dto.js';

@ApiTags('Users')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@AllowUnverifiedEmail()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Perfil del usuario autenticado' })
  @ApiOkResponse({ type: UserDto })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<UserDto> {
    return UserDto.fromDomain(await this.usersService.getById(user.id));
  }

  @Patch('me')
  @ApiOperation({ summary: 'Actualizar el perfil propio' })
  @ApiOkResponse({ type: UserDto })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserDto> {
    return UserDto.fromDomain(
      await this.usersService.updateProfile(user.id, dto),
    );
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Listar usuarios (solo admin)' })
  @ApiOkResponse({ type: UserPageDto })
  @ApiForbiddenResponse({ type: ProblemDetailsDto })
  async list(@Query() query: UserQueryDto): Promise<UserPageDto> {
    const { items, total } = await this.usersService.list({
      skip: query.skip,
      take: query.limit,
      role: query.role,
      status: query.status,
      search: query.search,
    });
    return {
      data: items.map((user) => UserDto.fromDomain(user)),
      meta: PaginationMetaDto.of(query.page, query.limit, total),
    };
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Ver un usuario (solo admin)' })
  @ApiOkResponse({ type: UserDto })
  @ApiForbiddenResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async getOne(@Param('id', ParseUUIDPipe) id: string): Promise<UserDto> {
    return UserDto.fromDomain(await this.usersService.getById(id));
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Suspender o reactivar un usuario (solo admin)' })
  @ApiOkResponse({ type: UserDto })
  @ApiForbiddenResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() admin: AuthenticatedUser,
  ): Promise<UserDto> {
    return UserDto.fromDomain(
      await this.usersService.updateStatus(id, dto.status, admin.id),
    );
  }
}
