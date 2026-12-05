export const MAX_FAILED_LOGINS = 5;
export const LOCK_MILLISECONDS = 15 * 60 * 1000;

export function isLocked(
  lockedUntil: Date | null,
  now: Date,
): lockedUntil is Date {
  return lockedUntil !== null && lockedUntil.getTime() > now.getTime();
}
