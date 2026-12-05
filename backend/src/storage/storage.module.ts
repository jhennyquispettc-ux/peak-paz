import { Global, Module } from '@nestjs/common';
import { FILE_STORAGE } from '../common/application/ports/file-storage.port.js';
import { AppConfig } from '../config/app.config.js';
import { CloudinaryStorageService } from './cloudinary-storage.service.js';
import { LocalStorageService } from './local-storage.service.js';
import { StorageService } from './storage.service.js';

@Global()
@Module({
  providers: [
    {
      provide: StorageService,
      inject: [AppConfig],
      useFactory: (config: AppConfig): StorageService =>
        config.storage.driver === 'cloudinary'
          ? new CloudinaryStorageService(config.storage.cloudinary)
          : new LocalStorageService(config.storage.localDir),
    },
    { provide: FILE_STORAGE, useExisting: StorageService },
  ],
  exports: [StorageService, FILE_STORAGE],
})
export class StorageModule {}
