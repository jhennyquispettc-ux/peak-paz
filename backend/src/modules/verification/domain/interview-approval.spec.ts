import {
  assertCanApprove,
  evaluateApproval,
  isMeetingLink,
  type ProviderInterview,
} from './interview.js';

function interview(
  status: ProviderInterview['status'],
  recordedAt: string | null = null,
): ProviderInterview {
  return {
    status,
    recordedAt: recordedAt ? new Date(recordedAt) : null,
  } as ProviderInterview;
}

const first = { previouslyApproved: false };
const returning = { previouslyApproved: true };
const cleanReview = {
  recommendation: 'NO_ALERTS',
  createdAt: new Date('2026-01-01'),
};

describe('evaluateApproval', () => {
  it('requires an interview from a provider that was never approved', () => {
    expect(evaluateApproval(first, [], null).reason).toBe('INTERVIEW_REQUIRED');
  });

  it('blocks while an interview is scheduled without result', () => {
    expect(evaluateApproval(first, [interview('SCHEDULED')], null).reason).toBe(
      'INTERVIEW_PENDING',
    );
  });

  it('blocks after a failed interview', () => {
    expect(
      evaluateApproval(first, [interview('FAILED', '2026-02-01')], null).reason,
    ).toBe('INTERVIEW_FAILED');
  });

  it('approves after a passed interview with a clean review', () => {
    expect(
      evaluateApproval(first, [interview('PASSED', '2026-02-01')], cleanReview)
        .canApprove,
    ).toBe(true);
  });

  it('asks for a new interview when an alert came after the passed one', () => {
    const alert = {
      recommendation: 'HAS_ALERTS',
      createdAt: new Date('2026-03-01'),
    };
    expect(
      evaluateApproval(first, [interview('PASSED', '2026-02-01')], alert)
        .reason,
    ).toBe('INTERVIEW_AFTER_ALERT');
  });

  it('keeps a passed interview valid when the alert was older', () => {
    const alert = {
      recommendation: 'HAS_ALERTS',
      createdAt: new Date('2026-01-01'),
    };
    expect(
      evaluateApproval(first, [interview('PASSED', '2026-02-01')], alert)
        .canApprove,
    ).toBe(true);
  });

  it('lets a returning provider skip the interview unless there is an alert', () => {
    expect(evaluateApproval(returning, [], cleanReview).canApprove).toBe(true);
    expect(
      evaluateApproval(returning, [], {
        recommendation: 'MANUAL_REVIEW',
        createdAt: new Date(),
      }).reason,
    ).toBe('INTERVIEW_AFTER_ALERT');
  });
});

describe('assertCanApprove', () => {
  it('throws the blocking reason', () => {
    expect(() =>
      assertCanApprove(evaluateApproval(first, [], null)),
    ).toThrowError('Registra una entrevista aprobada antes de aprobar.');
  });

  it('does nothing when approval is possible', () => {
    expect(() =>
      assertCanApprove({ canApprove: true, reason: null, message: null }),
    ).not.toThrow();
  });
});

describe('isMeetingLink', () => {
  it('accepts only https links', () => {
    expect(isMeetingLink('https://meet.example.com/abc')).toBe(true);
    expect(isMeetingLink('http://meet.example.com/abc')).toBe(false);
    expect(isMeetingLink('Calle Sagarnaga 213')).toBe(false);
  });
});
