import type { Readable } from 'node:stream';

export interface StoredFile {
  url: string;
  publicId: string;
}

export interface FileToStore {
  buffer: Buffer;
  extension: string;
  mimetype: string;
}

export interface OpenedFile {
  stream: Readable;
  mimetype: string;
}

export interface FileStorage {
  save(folder: string, file: FileToStore): Promise<StoredFile>;
  open(stored: StoredFile): Promise<OpenedFile>;
  remove(stored: StoredFile): Promise<void>;
}

export const FILE_STORAGE = Symbol('FILE_STORAGE');
