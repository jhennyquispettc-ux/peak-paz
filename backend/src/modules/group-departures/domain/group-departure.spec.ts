import { isHiddenAgency, type GroupDeparture } from './group-departure.js';

describe('isHiddenAgency', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const departureOf = (hiddenUntil: Date | null | undefined) =>
    ({ agency: { hiddenUntil } }) as GroupDeparture;

  it('hides the departure while the agency sanction is running', () => {
    expect(
      isHiddenAgency(departureOf(new Date('2026-12-11T00:00:00Z')), now),
    ).toBe(true);
  });

  it('shows the departure when the sanction ended or never existed', () => {
    expect(
      isHiddenAgency(departureOf(new Date('2026-12-09T00:00:00Z')), now),
    ).toBe(false);
    expect(isHiddenAgency(departureOf(null), now)).toBe(false);
    expect(isHiddenAgency({} as GroupDeparture, now)).toBe(false);
  });
});
