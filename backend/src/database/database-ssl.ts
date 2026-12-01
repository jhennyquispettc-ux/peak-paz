export function databaseSsl(
  enabled: boolean,
  ca: string,
): false | { rejectUnauthorized: true; ca?: string } {
  if (!enabled) return false;
  const certificate = ca.replaceAll('\\n', '\n').trim();
  return {
    rejectUnauthorized: true,
    ...(certificate && { ca: certificate }),
  };
}
