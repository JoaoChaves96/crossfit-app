import { Module } from '@nestjs/common';
import { createGeocoder } from './geocoder.factory';
import { GEOCODER_TOKEN } from './geocoder.types';

@Module({
  providers: [
    { provide: GEOCODER_TOKEN, useFactory: () => createGeocoder(process.env) },
  ],
  exports: [GEOCODER_TOKEN],
})
export class GeocodingModule {}
