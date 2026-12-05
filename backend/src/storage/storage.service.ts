import type {
  FileStorage,
  FileToStore,
  OpenedFile,
  StoredFile,
} from '../common/application/ports/file-storage.port.js';

export type { FileToStore, OpenedFile, StoredFile };

export abstract class StorageService implements FileStorage {
  abstract save(folder: string, file: FileToStore): Promise<StoredFile>;

  abstract open(stored: StoredFile): Promise<OpenedFile>;

  abstract remove(stored: StoredFile): Promise<void>;
}
