/**
 * @ave/chronos — shared types.
 *
 * Chronos is the time provider for AVE. Sessions are presences with a home
 * LCB and zero+ visits to other LCBs. Every event gets a global monotonic
 * seq# so any session timeline can be replayed.
 */

export interface ChronosConfig {
  port: number;
  dbPath: string;
  /** Cloudflare tunnel disabled when null. Default: auto-spawn cloudflared. */
  tunnel?: "cloudflared" | null;
}

export interface ChronosHandle {
  port: number;
  tunnelUrl: string | null;
  stop(): Promise<void>;
}

export interface UserRow {
  id: string;
  display_name: string;
  created_at: string;
}

export interface RoomRow {
  id: string;
  code: string;
  home_lcb_session_id: string;
  host_user_id: string;
  jwt_secret: string;
  tunnel_url: string | null;
  status: "open" | "closed";
  created_at: string;
  closed_at: string | null;
}

export interface SessionRow {
  id: string;
  user_id: string;
  room_id: string;
  primary_lcb_id: string;
  jwt_jti: string;
  started_at: string;
  ended_at: string | null;
}

export interface VisitRow {
  id: string;
  session_id: string;
  lcb_id: string;
  focus: 0 | 1;
  started_at: string;
  ended_at: string | null;
}

export interface EventRow {
  id: number;
  seq: number;
  session_id: string | null;
  lcb_id: string | null;
  room_id: string | null;
  type: string;
  payload: string;
  at: string;
}
