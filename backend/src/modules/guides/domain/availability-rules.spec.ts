import { busyWindow, findSlotProblem } from './availability-rules.js';

describe('findSlotProblem', () => {
  it('accepts separate slots on the same day and on different days', () => {
    expect(
      findSlotProblem([
        { weekday: 6, timeFrom: '05:00', timeTo: '08:00' },
        { weekday: 6, timeFrom: '08:00', timeTo: '10:00' },
        { weekday: 0, timeFrom: '05:00', timeTo: '08:00' },
      ]),
    ).toBeNull();
  });

  it('rejects a slot that ends before it starts', () => {
    expect(
      findSlotProblem([{ weekday: 1, timeFrom: '09:00', timeTo: '07:00' }]),
    ).toBe('INVALID_TIME_RANGE');
  });

  it('rejects overlapping slots on the same day', () => {
    expect(
      findSlotProblem([
        { weekday: 3, timeFrom: '06:00', timeTo: '09:00' },
        { weekday: 3, timeFrom: '08:30', timeTo: '11:00' },
      ]),
    ).toBe('OVERLAPPING_SLOTS');
  });
});

describe('busyWindow', () => {
  it('widens the interval by the buffer on both sides', () => {
    const window = busyWindow(
      {
        startsAt: new Date('2026-12-10T12:00:00Z'),
        endsAt: new Date('2026-12-10T18:00:00Z'),
      },
      30,
    );
    expect(window.busyFrom.toISOString()).toBe('2026-12-10T11:30:00.000Z');
    expect(window.busyUntil.toISOString()).toBe('2026-12-10T18:30:00.000Z');
  });
});
