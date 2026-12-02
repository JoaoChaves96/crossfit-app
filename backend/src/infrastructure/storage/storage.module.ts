import { Module } from '@nestjs/common';
import { createAvatarStorage } from './avatar-storage.factory';
import { AVATAR_STORAGE_TOKEN } from './storage.types';

@Module({
  providers: [
    {
      provide: AVATAR_STORAGE_TOKEN,
      useFactory: () => createAvatarStorage(process.env),
    },
  ],
  exports: [AVATAR_STORAGE_TOKEN],
})
export class StorageModule {}
