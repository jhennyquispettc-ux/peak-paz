import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const SRC_ROOT = resolve(import.meta.dirname);
const MODULES_ROOT = join(SRC_ROOT, 'modules');

export const HEXAGONAL_CONTEXTS = [
  'agencies',
  'bookings',
  'group-departures',
  'guides',
  'messaging',
  'notifications',
  'payments',
  'reviews',
  'routes',
  'settings',
  'strikes',
  'verification',
] as const;

const CONTEXTS_WITHOUT_PERSISTENCE = ['messaging'];

const PURE_COMMON_FOLDERS = ['domain', 'application', 'time', 'types', 'enums'];
const FORBIDDEN_PACKAGES = [
  'typeorm',
  'express',
  'class-validator',
  'class-transformer',
  'reflect-metadata',
];
const ALLOWED_NEST_NAMES = new Set(['Injectable', 'Inject']);

type Layer = 'domain' | 'application';

interface ImportStatement {
  specifier: string;
  names: string[];
}

interface Violation {
  file: string;
  specifier: string;
  reason: string;
}

export function parseImports(content: string): ImportStatement[] {
  const statements: ImportStatement[] = [];
  const named = /import\s+(?:type\s+)?([^'";]*?)\s+from\s+['"]([^'"]+)['"]/g;
  for (const match of content.matchAll(named)) {
    const clause = match[1];
    const braces = clause.match(/\{([^}]*)\}/);
    const names = braces
      ? braces[1]
          .split(',')
          .map(
            (part) =>
              part
                .trim()
                .replace(/^type\s+/, '')
                .split(/\s+as\s+/)[0],
          )
          .filter(Boolean)
      : ['*'];
    statements.push({ specifier: match[2], names });
  }
  const sideEffect = /import\s+['"]([^'"]+)['"]/g;
  for (const match of content.matchAll(sideEffect)) {
    statements.push({ specifier: match[1], names: [] });
  }
  const dynamic = /import\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const match of content.matchAll(dynamic)) {
    statements.push({ specifier: match[1], names: ['*'] });
  }
  return statements;
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

function segments(path: string): string[] {
  return relative(SRC_ROOT, path).split(sep);
}

function checkImport(
  file: string,
  context: string,
  layer: Layer,
  statement: ImportStatement,
  contexts: readonly string[],
): Violation[] {
  const { specifier, names } = statement;
  const violations: Violation[] = [];
  const report = (reason: string) =>
    violations.push({ file: relative(SRC_ROOT, file), specifier, reason });

  if (!specifier.startsWith('.')) {
    const packageName = specifier.startsWith('@')
      ? specifier.split('/').slice(0, 2).join('/')
      : specifier.split('/')[0];
    if (FORBIDDEN_PACKAGES.includes(packageName)) {
      report(`${layer} no puede depender de ${packageName}`);
    }
    if (packageName.startsWith('@nestjs/')) {
      if (layer === 'domain') {
        report('domain no puede depender de Nest');
      } else if (packageName !== '@nestjs/common') {
        report('application solo puede usar Injectable e Inject de Nest');
      } else if (names.some((name) => !ALLOWED_NEST_NAMES.has(name))) {
        report('application solo puede importar Injectable e Inject');
      }
    }
    return violations;
  }

  const target = resolve(join(file, '..'), specifier.replace(/\.js$/, ''));
  const parts = segments(target);

  if (parts.includes('infrastructure')) {
    report('no puede importar archivos de infrastructure');
  }
  if (
    parts.some((part) => /\.controller$|\.orm-entity$|\.entity$/.test(part))
  ) {
    report('no puede importar controladores ni entidades del ORM');
  }
  if (layer === 'domain' && parts.includes('application')) {
    report('domain no puede importar application');
  }

  if (parts[0] === 'common') {
    if (!PURE_COMMON_FOLDERS.includes(parts[1])) {
      report('solo puede usar utilidades puras de common');
    }
    return violations;
  }

  if (parts[0] === 'modules') {
    const otherContext = parts[1];
    if (otherContext !== context) {
      if (!contexts.includes(otherContext)) {
        report(
          `el contexto ${otherContext} aun no es hexagonal, se usa por un puerto`,
        );
      } else if (!['domain', 'application'].includes(parts[2])) {
        report('de otro contexto solo puede usar domain o application');
      }
    }
    return violations;
  }

  if (parts[0] !== undefined && parts[0] !== '..' && parts[0] !== 'modules') {
    report('solo puede importar domain, ports y utilidades puras de common');
  }
  return violations;
}

export function findLayerViolations(contexts: readonly string[]): Violation[] {
  const violations: Violation[] = [];
  for (const context of contexts) {
    for (const layer of ['domain', 'application'] as const) {
      const directory = join(MODULES_ROOT, context, layer);
      for (const file of sourceFiles(directory)) {
        const content = readFileSync(file, 'utf8');
        for (const statement of parseImports(content)) {
          violations.push(
            ...checkImport(file, context, layer, statement, contexts),
          );
        }
      }
    }
  }
  return violations;
}

export function findControllerViolations(
  contexts: readonly string[],
): Violation[] {
  const violations: Violation[] = [];
  for (const context of contexts) {
    const directory = join(MODULES_ROOT, context, 'infrastructure', 'http');
    for (const file of sourceFiles(directory)) {
      const content = readFileSync(file, 'utf8');
      for (const { specifier } of parseImports(content)) {
        const usesRepository =
          /\.repository(\.js)?$/.test(specifier) ||
          specifier === 'typeorm' ||
          specifier === '@nestjs/typeorm';
        if (usesRepository) {
          violations.push({
            file: relative(SRC_ROOT, file),
            specifier,
            reason: 'los controladores no usan repositorios ni TypeORM',
          });
        }
      }
    }
  }
  return violations;
}

describe('hexagonal architecture', () => {
  it('keeps domain and application free of frameworks and infrastructure', () => {
    expect(findLayerViolations(HEXAGONAL_CONTEXTS)).toEqual([]);
  });

  it('keeps controllers away from repositories and TypeORM', () => {
    expect(findControllerViolations(HEXAGONAL_CONTEXTS)).toEqual([]);
  });

  it('gives every migrated context the four layers', () => {
    for (const context of HEXAGONAL_CONTEXTS) {
      const folders = [
        'domain',
        'application/ports',
        'infrastructure/persistence',
        'infrastructure/http',
      ].filter(
        (folder) =>
          !CONTEXTS_WITHOUT_PERSISTENCE.includes(context) ||
          folder !== 'infrastructure/persistence',
      );
      for (const folder of folders) {
        expect(
          statSync(join(MODULES_ROOT, context, folder)).isDirectory(),
        ).toBe(true);
      }
    }
  });

  describe('detection', () => {
    const domainFile = join(MODULES_ROOT, 'payments', 'domain', 'sample.ts');
    const applicationFile = join(
      MODULES_ROOT,
      'payments',
      'application',
      'sample.ts',
    );
    const check = (file: string, layer: Layer, source: string) =>
      parseImports(source).flatMap((statement) =>
        checkImport(file, 'payments', layer, statement, HEXAGONAL_CONTEXTS),
      );

    it('flags TypeORM and Nest in the domain', () => {
      const found = check(
        domainFile,
        'domain',
        "import { Column } from 'typeorm';\nimport { Injectable } from '@nestjs/common';",
      );
      expect(found).toHaveLength(2);
    });

    it('flags HTTP exceptions and infrastructure in the application', () => {
      const found = check(
        applicationFile,
        'application',
        "import { NotFoundException } from '@nestjs/common';\nimport { Repo } from '../infrastructure/persistence/repo.js';",
      );
      expect(found).toHaveLength(2);
    });

    it('allows Injectable and Inject in the application', () => {
      const found = check(
        applicationFile,
        'application',
        "import { Inject, Injectable } from '@nestjs/common';\nimport { round2 } from '../domain/money.js';",
      );
      expect(found).toEqual([]);
    });

    it('flags a context that is not hexagonal yet', () => {
      const found = check(
        applicationFile,
        'application',
        "import { UsersRepository } from '../../users/repositories/users.repository.js';",
      );
      expect(found).toHaveLength(1);
    });

    it('flags ORM entities of another context', () => {
      const found = check(
        applicationFile,
        'application',
        "import { Booking } from '../../bookings/infrastructure/persistence/booking.entity.js';",
      );
      expect(found.length).toBeGreaterThan(0);
    });
  });
});
