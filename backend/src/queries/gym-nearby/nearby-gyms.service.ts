import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { toAvatarUrl } from '../../infrastructure/storage/avatar-url';
import { GymNearbyResultDto } from './dto/gym-nearby-result.dto';

const MAX_RESULTS = 50;
const DEFAULT_RADIUS_KM = 50;
const EARTH_RADIUS_KM = 6371;
const KM_PER_DEGREE_LAT = 111.19;

const toDegrees = (radians: number) => (radians * 180) / Math.PI;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

type Row = {
  id: string;
  name: string;
  description: string | null;
  location: string;
  logoKey: string | null;
  latitude: number;
  longitude: number;
  distance: number;
};

@Injectable()
export class NearbyGymsService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * The second deliberate cross-gym read. Only gyms the owner has listed AND
   * that are active AND have a pin come back, nearest first, as a fixed public
   * projection plus the distance. The searcher's position only ever travels as
   * query parameters: it is not stored, and nothing here logs it.
   *
   * A bounding box on the indexed-friendly columns keeps the haversine off most
   * rows; the haversine then makes the radius a hard cut.
   *
   * shortcut: a sequential scan of the listed gyms with the box as a filter, no
   * spatial index; upgrade to PostGIS or a gist index when listed boxes number
   * in the thousands.
   */
  async nearby(
    latitude: number,
    longitude: number,
    radiusKm: number = DEFAULT_RADIUS_KM,
  ): Promise<GymNearbyResultDto[]> {
    const params: unknown[] = [latitude, longitude, radiusKm];
    const box = this.boundingBox(latitude, longitude, radiusKm);
    params.push(box.minLat, box.maxLat);

    let longitudeFilter = '';
    if (box.west !== null && box.east !== null) {
      params.push(box.west, box.east);
      longitudeFilter = box.wraps
        ? 'AND (longitude >= $6 OR longitude <= $7)'
        : 'AND longitude BETWEEN $6 AND $7';
    }

    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM (
         SELECT id, name, description, location, "logoKey", latitude, longitude,
                ${EARTH_RADIUS_KM} * 2 * ASIN(SQRT(LEAST(1,
                  POWER(SIN(RADIANS(latitude - $1) / 2), 2)
                  + COS(RADIANS($1)) * COS(RADIANS(latitude))
                    * POWER(SIN(RADIANS(longitude - $2) / 2), 2)
                ))) AS distance
         FROM gyms
         WHERE listed = true
           AND status = 'active'
           AND latitude IS NOT NULL
           AND longitude IS NOT NULL
           AND latitude BETWEEN $4 AND $5
           ${longitudeFilter}
       ) g
       WHERE distance <= $3
       ORDER BY distance ASC, name ASC
       LIMIT ${MAX_RESULTS}`,
      params,
    );

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      location: r.location,
      logoUrl: toAvatarUrl(r.logoKey),
      latitude: r.latitude,
      longitude: r.longitude,
      distanceKm: Math.round(r.distance * 10) / 10,
    }));
  }

  /**
   * A box that contains every point within `radiusKm`: generous on purpose (it
   * is only a prefilter), wrap-aware at the date line, and with no longitude
   * limit when the circle reaches a pole.
   */
  private boundingBox(latitude: number, longitude: number, radiusKm: number) {
    const dLat = radiusKm / KM_PER_DEGREE_LAT;
    const minLat = Math.max(-90, latitude - dLat);
    const maxLat = Math.min(90, latitude + dLat);

    const cos = Math.cos(toRadians(latitude));
    const reachesPole = latitude - dLat <= -90 || latitude + dLat >= 90;
    const dLon = toDegrees(radiusKm / (EARTH_RADIUS_KM * Math.max(cos, 1e-9)));
    if (reachesPole || dLon >= 180) {
      return { minLat, maxLat, west: null, east: null, wraps: false };
    }

    const west = longitude - dLon;
    const east = longitude + dLon;
    if (west < -180) {
      return { minLat, maxLat, west: west + 360, east, wraps: true };
    }
    if (east > 180) {
      return { minLat, maxLat, west, east: east - 360, wraps: true };
    }
    return { minLat, maxLat, west, east, wraps: false };
  }
}
