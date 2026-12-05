import { randomInt } from 'node:crypto';

export function uniqueSuffix(): string {
  return `${Date.now()}${randomInt(1000, 10000)}`;
}

export function uniqueTaxId(): string {
  return String(randomInt(10_000_000_000, 100_000_000_000));
}
