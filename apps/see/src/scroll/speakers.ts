import type { SpeakerDef, MessageRole } from "./types";

/** Speaker registry — mutable at runtime (user name updates). */
export const SPEAKERS: Record<string, SpeakerDef> = {
  ave:      { name: "Kagurame",  role: "ave" },
  kagurame: { name: "Kagurame",  role: "ave" },
  user:     { name: "Peregrini", role: "user" },
  action:   { name: "Action",    role: "event" },
};

export function speakerName(key: string): string {
  return SPEAKERS[key]?.name ?? key;
}

export function speakerRole(key: string): MessageRole {
  return SPEAKERS[key]?.role ?? "event";
}
