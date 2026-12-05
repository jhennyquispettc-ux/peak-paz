import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ProblemDetailsDto } from '../../../../common/dto/problem-details.dto.js';
import { StrictRateLimit } from '../../../../common/security/rate-limits.js';
import { RegisterAgencyDto } from '../../../agencies/infrastructure/http/dto/register-agency.dto.js';
import { RegisterGuideDto } from '../../../guides/infrastructure/http/dto/register-guide.dto.js';
import { AuthService } from '../../application/auth.service.js';
import { Public } from './decorators/public.decorator.js';
import { AuthResponseDto } from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

@ApiTags('Auth')
@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @StrictRateLimit()
  @Post('register')
  @ApiOperation({ summary: 'Registrar una cuenta de turista' })
  @ApiCreatedResponse({ type: AuthResponseDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async register(@Body() dto: RegisterDto): Promise<AuthResponseDto> {
    return AuthResponseDto.fromSession(
      await this.authService.registerTourist(dto),
    );
  }

  @StrictRateLimit()
  @Post('register/guide')
  @ApiOperation({
    summary: 'Registrar una cuenta de guía, pendiente de verificación',
  })
  @ApiCreatedResponse({ type: AuthResponseDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async registerGuide(@Body() dto: RegisterGuideDto): Promise<AuthResponseDto> {
    return AuthResponseDto.fromSession(
      await this.authService.registerGuide(dto),
    );
  }

  @StrictRateLimit()
  @Post('register/agency')
  @ApiOperation({
    summary: 'Registrar una cuenta de agencia, pendiente de verificación',
  })
  @ApiCreatedResponse({ type: AuthResponseDto })
  @ApiBadRequestResponse({ type: ProblemDetailsDto })
  @ApiConflictResponse({ type: ProblemDetailsDto })
  async registerAgency(
    @Body() dto: RegisterAgencyDto,
  ): Promise<AuthResponseDto> {
    return AuthResponseDto.fromSession(
      await this.authService.registerAgency(dto),
    );
  }

  @StrictRateLimit()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar sesión y obtener un token JWT' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ type: ProblemDetailsDto })
  @ApiForbiddenResponse({ type: ProblemDetailsDto })
  @ApiResponse({ status: 423, type: ProblemDetailsDto })
  @ApiTooManyRequestsResponse({ type: ProblemDetailsDto })
  async login(
    @Body() dto: LoginDto,
    @Ip() ip: string,
  ): Promise<AuthResponseDto> {
    return AuthResponseDto.fromSession(await this.authService.login(dto, ip));
  }
}
