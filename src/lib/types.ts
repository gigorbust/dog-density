export type Signal = "park_cam" | "nearby_cam" | "public_cam" | "none";

export type CamRole = "park_live" | "nearby_public" | "public_live" | "distant";

export type CamEmbed = { kind: "youtube"; id: string };

export type Cam = {
  slug: string;
  name: string;
  role: CamRole;
  source: string | null;
  provider: string | null;
  distanceM: number | null;
  url: string | null;
  embed: CamEmbed | null;
};

export type TrendPoint = { t: string; dogs: number; kids: number };

export type CamCount = {
  slug: string;
  name: string;
  uniqueDogs: number;
  uniqueKids: number;
  dogsNow: number;
  kidsNow: number;
};

export type Snapshot = {
  uniqueDogs: number;
  uniqueKids: number;
  dogsNow: number;
  kidsNow: number;
  capturedAt: string;
  windowSeconds: number | null;
  frames: number;
  confidence: "high" | "medium" | "low" | "none";
  confidenceNote: string;
  trend: TrendPoint[];
  sourceCam?: string;
  sourceCamName?: string;
  camCounts?: CamCount[];
};

export type Place = {
  id: number;
  slug: string;
  name: string;
  kind: string;
  city: string | null;
  state: string | null;
  country: string | null;
  lat: number;
  lon: number;
  signal: Signal;
  nearestCamM: number | null;
  parkCamCount: number;
  test?: boolean;
};

export type CityPreset = {
  id: string;
  label: string;
  lat: number;
  lon: number;
  radiusKm: number;
};

export type Catalog = {
  exportedAt: string;
  attribution: string;
  defaults: { cityId: string; lat: number; lon: number; label: string; radiusKm: number };
  cities: CityPreset[];
  placeCount: number;
  places: Place[];
  cams: Record<string, Cam[]>;
  snapshots: Record<string, Snapshot>;
  history?: Record<string, Record<string, { dogs: number; kids: number; n: number }>>;
};

export type SourceBadge = "live cam" | "nearby cam" | "no live data";

export type PlaceView = Place & {
  distanceKm: number | null;
  uniqueDogs: number | null;
  uniqueKids: number | null;
  dogsNow: number | null;
  kidsNow: number | null;
  capturedAt: string | null;
  freshness: string;
  stale: boolean;
  hasSnapshot: boolean;
  confidence: Snapshot["confidence"] | "none";
  score: number | null;
  sourceBadge: SourceBadge;
  /** Cam history by "<UTC weekday>-<UTC hour>": sums + sample count. */
  camHistory: Record<string, { dogs: number; kids: number; n: number }>;
};

export type PlaceDetail = PlaceView & {
  cams: Cam[];
  confidenceNote: string | null;
  trend: TrendPoint[];
  camCounts?: CamCount[];
  sourceCamName?: string;
  shareText: string;
  shareTitle: string;
};
