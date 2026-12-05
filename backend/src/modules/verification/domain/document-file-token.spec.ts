import {
  readDocumentFileToken,
  signDocumentFile,
} from './document-file-token.js';

const REVIEW = '7b0c1c2e-3f45-4a67-8b90-1c2d3e4f5a6b';
const DOCUMENT = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const SECRET = 'secret-for-tests';

describe('document file token', () => {
  it('reads back the claims of a fresh token', () => {
    const token = signDocumentFile(SECRET, REVIEW, DOCUMENT, 1_000);
    expect(readDocumentFileToken(SECRET, token, 1_001)).toEqual({
      reviewId: REVIEW,
      documentId: DOCUMENT,
    });
  });

  it('rejects an expired token', () => {
    const token = signDocumentFile(SECRET, REVIEW, DOCUMENT, 1_000);
    expect(readDocumentFileToken(SECRET, token, 1_000 + 16 * 60)).toBeNull();
  });

  it('rejects a token signed with another secret', () => {
    const token = signDocumentFile('other', REVIEW, DOCUMENT, 1_000);
    expect(readDocumentFileToken(SECRET, token, 1_001)).toBeNull();
  });

  it('rejects malformed tokens', () => {
    expect(readDocumentFileToken(SECRET, 'abc')).toBeNull();
    expect(
      readDocumentFileToken(SECRET, `${REVIEW}.${DOCUMENT}.1.x.y`),
    ).toBeNull();
  });
});
