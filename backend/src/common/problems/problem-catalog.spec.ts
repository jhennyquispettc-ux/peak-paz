import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  codeToSlug,
  findProblemByCode,
  findProblemBySlug,
  genericProblemForStatus,
  PROBLEM_CATALOG,
  problemTypeUrl,
} from './problem-catalog.js';

const SOURCE_ROOT = resolve(import.meta.dirname, '..', '..');

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    const isSource = path.endsWith('.ts') && !path.endsWith('.spec.ts');
    return isSource ? [path] : [];
  });
}

const CODE_PATTERNS = [
  /error:\s*'([A-Z][A-Z0-9_]+)'/g,
  /this\.blocked\(\s*'([A-Z][A-Z0-9_]+)'\s*\)/g,
  /windowError\(\s*'([A-Z][A-Z0-9_]+)'\s*\)/g,
  /super\(\s*'([A-Z][A-Z0-9_]+)'/g,
];
const TABLE_KEY_PATTERN = /^\s{2}([A-Z][A-Z0-9_]+):\s/gm;
const FILES_WITH_CODE_TABLES = [
  'interview.service.ts',
  'guide-availability.service.ts',
];

function codesUsedInSource(): Map<string, string> {
  const used = new Map<string, string>();
  for (const file of sourceFiles(SOURCE_ROOT)) {
    const content = readFileSync(file, 'utf8');
    const hasTable = FILES_WITH_CODE_TABLES.some((name) => file.endsWith(name));
    const patterns = hasTable
      ? [...CODE_PATTERNS, TABLE_KEY_PATTERN]
      : CODE_PATTERNS;
    for (const pattern of patterns) {
      for (const match of content.matchAll(pattern)) {
        used.set(match[1], file);
      }
    }
  }
  return used;
}

describe('problem catalog', () => {
  it('has a unique code and slug for every type', () => {
    const codes = PROBLEM_CATALOG.map((problem) => problem.code);
    const slugs = PROBLEM_CATALOG.map((problem) => problem.slug);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('derives each slug from its code in kebab case', () => {
    for (const problem of PROBLEM_CATALOG) {
      expect(problem.slug).toBe(codeToSlug(problem.code));
      expect(problem.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it('fills every title and explanation in both languages', () => {
    for (const problem of PROBLEM_CATALOG) {
      expect(problem.status).toBeGreaterThanOrEqual(400);
      expect(problem.status).toBeLessThan(600);
      for (const text of [
        problem.titleEs,
        problem.titleEn,
        problem.explanationEs,
        problem.explanationEn,
      ]) {
        expect(text.trim().length).toBeGreaterThan(10);
        expect(text).not.toMatch(/[;]|\u2014/);
      }
    }
  });

  it('contains every error code used by the exception classes', () => {
    const used = codesUsedInSource();
    expect(used.size).toBeGreaterThan(100);
    const missing = [...used.entries()]
      .filter(([code]) => !findProblemByCode(code))
      .map(([code, file]) => `${code} (${file})`);
    expect(missing).toEqual([]);
  });

  it('contains the generic status codes and the new security codes', () => {
    for (const code of [
      'BAD_REQUEST',
      'UNAUTHORIZED',
      'FORBIDDEN',
      'NOT_FOUND',
      'CONFLICT',
      'UNPROCESSABLE_ENTITY',
      'TOO_MANY_REQUESTS',
      'INTERNAL_SERVER_ERROR',
      'ALREADY_EXISTS',
      'INVALID_REFERENCE',
      'BUSINESS_RULE_VIOLATION',
      'VALIDATION_FAILED',
      'ACCOUNT_LOCKED',
    ]) {
      expect(findProblemByCode(code)).toBeDefined();
    }
  });

  it('finds types by slug and falls back to a generic type by status', () => {
    expect(findProblemBySlug('not-enough-seats')?.code).toBe(
      'NOT_ENOUGH_SEATS',
    );
    expect(genericProblemForStatus(404).code).toBe('NOT_FOUND');
    expect(genericProblemForStatus(429).code).toBe('TOO_MANY_REQUESTS');
    expect(genericProblemForStatus(418).code).toBe('BAD_REQUEST');
    expect(genericProblemForStatus(500).code).toBe('INTERNAL_SERVER_ERROR');
  });

  it('builds the type URL without a duplicated slash', () => {
    expect(problemTypeUrl('https://peakpaz.example/', 'not-found')).toBe(
      'https://peakpaz.example/errores/not-found',
    );
  });
});
