import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProblemFieldErrorDto {
  @ApiProperty({ example: 'email' })
  field: string;

  @ApiProperty({ type: [String], example: ['email must be an email'] })
  messages: string[];
}

export class ProblemDetailsDto {
  @ApiProperty({
    example: 'https://peakpaz.example/errores/email-already-registered',
    description: 'URI de la página que documenta este tipo de problema',
  })
  type: string;

  @ApiProperty({ example: 'Correo ya registrado' })
  title: string;

  @ApiProperty({ example: 409 })
  status: number;

  @ApiProperty({ example: 'That email is already registered.' })
  detail: string;

  @ApiProperty({ example: '/api/auth/register' })
  instance: string;

  @ApiPropertyOptional({
    type: [ProblemFieldErrorDto],
    description: 'Solo en errores de validación',
  })
  errors?: ProblemFieldErrorDto[];
}
