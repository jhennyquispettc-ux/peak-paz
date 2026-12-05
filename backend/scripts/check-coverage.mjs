import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { createCoverageMap } = require('istanbul-lib-coverage');

const backendDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const sources = ['unit', 'integration'];
const thresholds = { lines: 80, branches: 75 };

const merged = createCoverageMap({});
const summaries = {};

for (const source of sources) {
  const file = join(backendDir, 'coverage', source, 'coverage-final.json');
  if (!existsSync(file)) {
    console.error(`Falta el reporte de cobertura ${file}`);
    process.exit(2);
  }
  const map = createCoverageMap(JSON.parse(readFileSync(file, 'utf8')));
  summaries[source] = map.getCoverageSummary().toJSON();
  merged.merge(map);
}

const combined = merged.getCoverageSummary().toJSON();
const metrics = ['lines', 'statements', 'branches', 'functions'];
const format = (summary) =>
  Object.fromEntries(
    metrics.map((metric) => [
      metric,
      {
        covered: summary[metric].covered,
        total: summary[metric].total,
        pct: summary[metric].pct,
      },
    ]),
  );

const report = {
  thresholds,
  unit: format(summaries.unit),
  integration: format(summaries.integration),
  combined: format(combined),
};

const outputDir = join(backendDir, 'coverage', 'merged');
mkdirSync(outputDir, { recursive: true });
writeFileSync(
  join(outputDir, 'coverage-summary.json'),
  JSON.stringify(report, null, 2),
);
writeFileSync(
  join(outputDir, 'coverage-final.json'),
  JSON.stringify(merged.toJSON()),
);

for (const [name, summary] of Object.entries(report).filter(
  ([key]) => key !== 'thresholds',
)) {
  const line = metrics
    .map((metric) => `${metric} ${summary[metric].pct}%`)
    .join(' | ');
  console.log(`${name.padEnd(12)} ${line}`);
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const rows = ['unit', 'integration', 'combined'].map(
    (name) =>
      `| ${name} | ${metrics.map((metric) => `${report[name][metric].pct} %`).join(' | ')} |`,
  );
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    [
      '| Origen | Líneas | Sentencias | Ramas | Funciones |',
      '|---|---|---|---|---|',
      ...rows,
      '',
    ].join('\n'),
  );
}

const failures = Object.entries(thresholds).filter(
  ([metric, minimum]) => report.combined[metric].pct < minimum,
);
for (const [metric, minimum] of failures) {
  console.error(
    `Cobertura insuficiente en ${metric}: ${report.combined[metric].pct}% (mínimo ${minimum}%)`,
  );
}
process.exit(failures.length > 0 ? 1 : 0);
