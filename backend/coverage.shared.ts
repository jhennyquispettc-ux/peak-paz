export const coverageInclude = ['src/**/*.ts'];

export const coverageExclude = [
  'src/**/*.spec.ts',
  'src/database/migrations/**',
  'src/database/seeds/**',
  'src/database/data-source.ts',
  'src/main.ts',
  'src/instrument.ts',
  'src/openapi-export.ts',
  'src/**/*.module.ts',
];

export function coverageOptions(directory: string) {
  return {
    provider: 'v8' as const,
    all: true,
    include: coverageInclude,
    exclude: coverageExclude,
    reporter: ['json', 'text-summary'] as ('json' | 'text-summary')[],
    reportsDirectory: `./coverage/${directory}`,
  };
}
