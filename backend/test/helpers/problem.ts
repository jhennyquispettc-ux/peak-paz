import type { Response } from 'supertest';

const PROBLEM_TYPE_PATH = /\/errores\/([a-z0-9-]+)$/;

export function problemSlug(response: Pick<Response, 'body'>): string {
  const type: unknown = response.body?.type;
  return typeof type === 'string'
    ? (PROBLEM_TYPE_PATH.exec(type)?.[1] ?? '')
    : '';
}

export function expectProblem(
  response: Pick<Response, 'body' | 'headers' | 'status'>,
  slug: string,
): void {
  expect(response.headers['content-type']).toMatch(
    /^application\/problem\+json/,
  );
  expect(response.body.type).toMatch(new RegExp(`/errores/${slug}$`));
  expect(response.body.status).toBe(response.status);
  expect(typeof response.body.title).toBe('string');
  expect(typeof response.body.detail).toBe('string');
  expect(response.body.instance).toMatch(/^\/api\//);
}
