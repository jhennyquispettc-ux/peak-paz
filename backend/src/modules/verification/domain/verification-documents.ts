import { detectDocumentType } from '../../../common/domain/file-signature.js';
import { todayInLaPaz } from '../../../common/time/la-paz-time.js';
import type { UploadedFileData } from '../../../common/types/uploaded-file.js';
import {
  DocumentExpiredError,
  DocumentFileRequiredError,
  InvalidDocumentFileError,
} from './verification.errors.js';

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

export interface PreparedDocumentFile {
  buffer: Buffer;
  extension: string;
  mimetype: string;
}

interface DocumentLike<T extends string> {
  type: T;
  expiresAt: string | null;
}

export function prepareDocumentFile(
  file: UploadedFileData | undefined,
  expiresAt: string | undefined,
  today = todayInLaPaz(),
): PreparedDocumentFile {
  if (!file?.buffer?.length) throw new DocumentFileRequiredError();
  const detected = detectDocumentType(file.buffer);
  if (!detected) throw new InvalidDocumentFileError();
  if (expiresAt && expiresAt < today) throw new DocumentExpiredError();
  return { buffer: file.buffer, ...detected };
}

export function missingDocumentTypes<T extends string>(
  required: readonly T[],
  documents: DocumentLike<T>[],
  today = todayInLaPaz(),
): T[] {
  return required.filter(
    (type) =>
      !documents.some(
        (document) =>
          document.type === type &&
          (document.expiresAt === null || document.expiresAt >= today),
      ),
  );
}
