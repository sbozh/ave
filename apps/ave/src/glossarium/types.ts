import type { PmdxDocument } from "@ave/pmdx";

// ─── Headings ──────────────────────────────────────────────────

export interface ContentHeading {
  id: string;
  text: string;
}

// ─── Tree ──────────────────────────────────────────────────────

export interface ContentFolder {
  kind: "folder";
  /** Path-based id, e.g. "hierarchy" or "hierarchy/titles". */
  id: string;
  label: string;
  order: number;
  children: ContentTreeEntry[];
}

export interface ContentLeaf {
  kind: "page";
  /** Path-based id, e.g. "codex/abs" or "hierarchy/frumentarius". */
  id: string;
  label: string;
  order: number;
  doc: PmdxDocument;
  headings: ContentHeading[];
}

export type ContentTreeEntry = ContentFolder | ContentLeaf;

// ─── Indexes ───────────────────────────────────────────────────

/** O(1) lookup by full path id. */
export type PageIndex = Map<string, ContentLeaf>;

/** Filename stem → full path id. Ambiguous stems are excluded. */
export type StemIndex = Map<string, string>;

// ─── Link Graph ────────────────────────────────────────────────

export interface LinkGraph {
  /** pageId → set of page ids this page links to. */
  outgoing: ReadonlyMap<string, ReadonlySet<string>>;
  /** pageId → set of page ids that link to this page. */
  backlinks: ReadonlyMap<string, ReadonlySet<string>>;
}
