export function bookingStartsSql(alias: string): string {
  return `((${alias}.tour_date + ${alias}.start_time) AT TIME ZONE 'America/La_Paz')`;
}

export function bookingEndsSql(alias: string): string {
  return `COALESCE(${alias}.ends_at, ((${alias}.tour_date + 1)::timestamp AT TIME ZONE 'America/La_Paz'))`;
}

export const overlapsBusy = (alias: string): string =>
  `${bookingStartsSql(alias)} < :busyUntil AND ${bookingEndsSql(alias)} > :busyFrom`;
