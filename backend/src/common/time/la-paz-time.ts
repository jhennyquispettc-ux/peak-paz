const LA_PAZ_OFFSET = '-04:00';
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function laPazInstant(date: string, time: string): Date {
  return new Date(`${date}T${time.slice(0, 5)}:00${LA_PAZ_OFFSET}`);
}

export function addDays(date: string, days: number): string {
  const base = new Date(`${date}T00:00:00Z`);
  return new Date(base.getTime() + days * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * 60_000);
}

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function todayInLaPaz(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
