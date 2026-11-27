import { queryNearby, fetchPlaceDetail } from "./catalog";

export type NearbyResponse = {
  origin: {
    lat: number;
    lon: number;
    label: string;
    radiusKm: number;
    cityId: string | null;
    useMiles: boolean;
  };
  profileId: string;
  exportedAt: string;
  attribution: string;
  places: import("./types").PlaceView[];
};

export async function fetchNearby(params: {
  lat: number;
  lon: number;
  radiusKm: number;
  profileId: string;
  label?: string;
  cityId?: string;
}): Promise<NearbyResponse> {
  return queryNearby(params);
}

export async function fetchPlace(slug: string, profileId: string) {
  return fetchPlaceDetail(slug, profileId);
}
