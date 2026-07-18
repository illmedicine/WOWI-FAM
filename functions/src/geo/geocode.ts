import usCities from './us-cities.json';
import countryCentroids from './country-centroids.json';

type CityRow = [string, string, number, number]; // [city, state, lat, lng]

const CITY_INDEX = new Map<string, { lat: number; lng: number }>();
for (const [city, state, lat, lng] of usCities as CityRow[]) {
  CITY_INDEX.set(`${city.toLowerCase()}|${state.toLowerCase()}`, { lat, lng });
}

const COUNTRY_INDEX = countryCentroids as unknown as Record<string, [number, number]>;

export interface GeoResult {
  lat: number;
  lng: number;
  precision: 'city' | 'country' | 'unknown';
}

// Best-effort geocoding against a small bundled dataset — not a full geocoding
// API. City-level lookup covers the curated list used for seed data and most
// major U.S. cities; anything else falls back to a country centroid, or the
// origin as a last resort. Good enough to place a point on a globe; not
// precise enough for anything that needs real accuracy.
export function geocode(city: string, state: string, country: string): GeoResult {
  const cityHit = CITY_INDEX.get(`${city.trim().toLowerCase()}|${state.trim().toLowerCase()}`);
  if (cityHit) return { ...cityHit, precision: 'city' };

  const countryHit = COUNTRY_INDEX[country.trim()];
  if (countryHit) return { lat: countryHit[0], lng: countryHit[1], precision: 'country' };

  return { lat: 0, lng: 0, precision: 'unknown' };
}
