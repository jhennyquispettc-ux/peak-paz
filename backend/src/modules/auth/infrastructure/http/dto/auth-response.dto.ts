import { ApiProperty } from '@nestjs/swagger';
import { UserDto } from '../../../../users/infrastructure/http/dto/user.dto.js';
import type { AuthSession } from '../../../application/auth.service.js';

export class AuthResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType: 'Bearer';

  @ApiProperty({ example: '8h' })
  expiresIn: string;

  @ApiProperty({ type: UserDto })
  user: UserDto;

  static fromSession(session: AuthSession): AuthResponseDto {
    return {
      accessToken: session.accessToken,
      tokenType: session.tokenType,
      expiresIn: session.expiresIn,
      user: UserDto.fromDomain(session.user),
    };
  }
}
