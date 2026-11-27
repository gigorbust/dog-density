export type Direction = "more" | "less" | "dont_care";

export type StatPref = { direction: Direction; weight: number };

export type Profile = {
  id: string;
  label: string;
  stats: { dogs: StatPref; kids: StatPref };
};

export const PROFILES: Profile[] = [
  {
    id: "dog-lover",
    label: "Most dogs, fewest kids",
    stats: {
      dogs: { direction: "more", weight: 1 },
      kids: { direction: "less", weight: 1 },
    },
  },
  {
    id: "kid-playmates",
    label: "Most kids",
    stats: {
      dogs: { direction: "dont_care", weight: 0 },
      kids: { direction: "more", weight: 1 },
    },
  },
  {
    id: "few-dogs",
    label: "Fewest dogs",
    stats: {
      dogs: { direction: "less", weight: 1 },
      kids: { direction: "dont_care", weight: 0 },
    },
  },
  {
    id: "puppy-socializing",
    label: "Most dogs",
    stats: {
      dogs: { direction: "more", weight: 1 },
      kids: { direction: "dont_care", weight: 0 },
    },
  },
];

/** Old saved ids map onto the current sort options. */
const ALIASES: Record<string, string> = {
  "dog-shy-family": "few-dogs",
  "reactive-dog": "few-dogs",
  "dog-people": "puppy-socializing",
};

export const DEFAULT_PROFILE_ID = "dog-lover";
export const PROFILE_STORAGE_KEY = "dogdensity.profile";

export function getProfile(id: string | null | undefined): Profile {
  const resolved = (id && ALIASES[id]) || id;
  return PROFILES.find((p) => p.id === resolved) ?? PROFILES[0];
}
