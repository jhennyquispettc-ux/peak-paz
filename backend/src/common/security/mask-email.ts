export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  const local = email.slice(0, at);
  const visible = local.slice(0, Math.min(2, local.length - 1) || 1);
  return `${visible}***${email.slice(at)}`;
}
