import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { Roles } from '../../../auth/infrastructure/http/decorators/roles.decorator.js';
import { UserRole } from '../../../users/domain/users.enums.js';
import { SettingDto } from './dto/setting.dto.js';
import { UpdateSettingDto } from './dto/update-setting.dto.js';
import { SettingsService } from '../../application/settings.service.js';

@ApiTags('Admin / Settings')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ProblemDetailsDto })
@ApiForbiddenResponse({ type: ProblemDetailsDto })
@Roles(UserRole.ADMIN)
@Controller('admin/settings')
export class AdminSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar las reglas configurables del negocio' })
  @ApiOkResponse({ type: [SettingDto] })
  async list(): Promise<SettingDto[]> {
    const settings = await this.settings.list();
    return settings.map((setting) => SettingDto.fromDomain(setting));
  }

  @Patch(':key')
  @ApiOperation({ summary: 'Cambiar el valor de una regla' })
  @ApiOkResponse({ type: SettingDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiNotFoundResponse({ type: ProblemDetailsDto })
  async update(
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
  ): Promise<SettingDto> {
    return SettingDto.fromDomain(await this.settings.update(key, dto.value));
  }
}
