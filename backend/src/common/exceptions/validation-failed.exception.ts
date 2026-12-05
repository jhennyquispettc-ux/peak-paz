import { BadRequestException, ValidationError } from '@nestjs/common';
import type { ProblemFieldErrorDto } from '../dto/problem-details.dto.js';

export function flattenValidationErrors(
  errors: ValidationError[],
  parent = '',
): ProblemFieldErrorDto[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = error.constraints
      ? [{ field, messages: Object.values(error.constraints) }]
      : [];
    return [...own, ...flattenValidationErrors(error.children ?? [], field)];
  });
}

export class ValidationFailedException extends BadRequestException {
  constructor(errors: ValidationError[]) {
    super({
      error: 'VALIDATION_FAILED',
      message: 'Los datos enviados no son válidos.',
      errors: flattenValidationErrors(errors),
    });
  }
}
