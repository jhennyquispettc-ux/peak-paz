import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(readFileSync(join(root, 'docs/openapi.json'), 'utf8'));
const outDir = join(root, 'docs/postman');
const schemas = spec.components?.schemas ?? {};

const resolve = (s) => {
  if (s?.$ref) return resolve(schemas[s.$ref.split('/').pop()]);
  return s ?? {};
};

const sample = (raw, depth = 0) => {
  const s = resolve(raw);
  if (s.example !== undefined) return s.example;
  if (s.default !== undefined) return s.default;
  if (s.enum?.length) return s.enum[0];
  if (s.allOf) return Object.assign({}, ...s.allOf.map((x) => sample(x, depth + 1)));
  if (s.oneOf || s.anyOf) return sample((s.oneOf ?? s.anyOf)[0], depth + 1);
  if (depth > 4) return null;
  switch (s.type) {
    case 'object': {
      const o = {};
      for (const [k, v] of Object.entries(s.properties ?? {})) o[k] = sample(v, depth + 1);
      return o;
    }
    case 'array':
      return [sample(s.items, depth + 1)];
    case 'integer':
    case 'number':
      return s.minimum ?? 1;
    case 'boolean':
      return true;
    case 'string':
      if (s.format === 'uuid') return '00000000-0000-0000-0000-000000000000';
      if (s.format === 'date-time') return '2026-12-20T12:00:00.000Z';
      if (s.format === 'date') return '2026-12-20';
      if (s.format === 'email') return 'correo@example.com';
      if (s.format === 'binary') return '';
      return 'texto';
    default:
      return null;
  }
};

const loginTest = [
  'if (pm.response.code === 200) {',
  '  pm.collectionVariables.set("token", pm.response.json().accessToken);',
  '}',
  'pm.test("Inicio de sesión correcto", () => pm.response.to.have.status(200));',
];

const credentialBodies = {
  '/api/auth/login': { email: '{{email}}', password: '{{password}}' },
};

const toItem = (path, method, op) => {
  const segments = path.replace(/^\//, '').split('/').map((p) => p.replace(/^\{(.+)\}$/, ':$1'));
  const params = op.parameters ?? [];
  const url = {
    raw: `{{baseUrl}}/${segments.join('/')}`,
    host: ['{{baseUrl}}'],
    path: segments,
  };
  const pathVars = params.filter((p) => p.in === 'path');
  if (pathVars.length) url.variable = pathVars.map((p) => ({ key: p.name, value: '', description: p.description ?? '' }));
  const query = params.filter((p) => p.in === 'query');
  if (query.length) {
    url.query = query.map((p) => ({
      key: p.name,
      value: String(sample(p.schema) ?? ''),
      description: p.description ?? '',
      disabled: !p.required,
    }));
  }
  const request = { method: method.toUpperCase(), header: [], url, description: op.description ?? op.summary ?? '' };
  if (!op.security?.length) request.auth = { type: 'noauth' };
  const content = op.requestBody?.content ?? {};
  if (content['application/json']) {
    const body = credentialBodies[path] ?? sample(content['application/json'].schema);
    request.header.push({ key: 'Content-Type', value: 'application/json' });
    request.body = { mode: 'raw', raw: JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } };
  } else if (content['multipart/form-data']) {
    const props = resolve(content['multipart/form-data'].schema).properties ?? {};
    request.body = {
      mode: 'formdata',
      formdata: Object.entries(props).map(([k, v]) =>
        resolve(v).format === 'binary' ? { key: k, type: 'file', src: [] } : { key: k, value: String(sample(v) ?? ''), type: 'text' },
      ),
    };
  }
  const item = { name: op.summary ?? `${method.toUpperCase()} ${path}`, request };
  if (path === '/api/auth/login' && method === 'post') item.event = [{ listen: 'test', script: { type: 'text/javascript', exec: loginTest } }];
  return item;
};

const folders = new Map();
for (const [path, methods] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    const tag = op.tags?.[0] ?? 'Otros';
    if (!folders.has(tag)) folders.set(tag, []);
    folders.get(tag).push(toItem(path, method, op));
  }
}

const order = ['Health', 'Auth'];
const names = [...folders.keys()].sort((a, b) => {
  const ia = order.indexOf(a), ib = order.indexOf(b);
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  return a.localeCompare(b);
});

const collection = {
  info: {
    name: `${spec.info.title} ${spec.info.version}`,
    description: [
      'Colección generada desde docs/openapi.json con `node scripts/postman-collection.mjs`.',
      '',
      '1. Elegir el entorno de producción o el local.',
      '2. Completar las variables email y password con una cuenta de prueba.',
      '3. Ejecutar Auth > Iniciar sesión. El token queda guardado y las demás peticiones lo usan.',
      '4. Reemplazar los identificadores de ejemplo por los reales antes de enviar cada petición.',
    ].join('\n'),
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{token}}', type: 'string' }] },
  variable: [
    { key: 'baseUrl', value: 'https://peak-paz-api.onrender.com' },
    { key: 'token', value: '' },
    { key: 'email', value: '' },
    { key: 'password', value: '' },
  ],
  item: names.map((n) => ({ name: n, item: folders.get(n) })),
};

const environment = (name, baseUrl) => ({
  name,
  values: [
    { key: 'baseUrl', value: baseUrl, enabled: true },
    { key: 'email', value: '', enabled: true },
    { key: 'password', value: '', type: 'secret', enabled: true },
  ],
  _postman_variable_scope: 'environment',
});

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'peak-paz.postman_collection.json'), `${JSON.stringify(collection, null, 2)}\n`);
writeFileSync(join(outDir, 'peak-paz-produccion.postman_environment.json'), `${JSON.stringify(environment('Peak Paz producción', 'https://peak-paz-api.onrender.com'), null, 2)}\n`);
writeFileSync(join(outDir, 'peak-paz-local.postman_environment.json'), `${JSON.stringify(environment('Peak Paz local', 'http://localhost:3010'), null, 2)}\n`);
const total = [...folders.values()].reduce((a, f) => a + f.length, 0);
console.log(`${total} peticiones en ${folders.size} carpetas`);
