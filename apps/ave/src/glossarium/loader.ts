/**
 * Glossarium loader — filesystem-driven content discovery.
 *
 * Uses import.meta.glob to discover all .pmdx files under content/.
 * Builds: tree (sidebar), page index (O(1) lookup), stem index (name resolution), link graph (AST-extracted).
 */

import { parse, field } from "@ave/pmdx";
import type { PmdxDocument } from "@ave/pmdx";
import type {
  ContentHeading,
  ContentLeaf,
  ContentFolder,
  ContentTreeEntry,
  PageIndex,
  StemIndex,
  LinkGraph,
} from "./types";

// ─── Vite glob: all .pmdx files as raw strings at build time ───

const rawModules: Record<string, string> = import.meta.glob(
  "/content/**/*.pmdx",
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

// ─── Helpers ───────────────────────────────────────────────────

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function extractTitle(doc: PmdxDocument): string | null {
  const h = doc.find(b => b.type === "heading");
  return h ? field(h, "text") ?? null : null;
}

function extractHeadings(doc: PmdxDocument): ContentHeading[] {
  return doc
    .filter(b => b.type === "heading")
    .map(b => {
      const text = field(b, "text") ?? "";
      return { id: slugify(text), text };
    });
}

/** Strip /content/ prefix and .pmdx suffix → path-based id. */
function globKeyToId(key: string): string {
  return key.replace(/^\/content\//, "").replace(/\.pmdx$/, "");
}

// ─── Tree builder ──────────────────────────────────────────────

function buildTree(leaves: ContentLeaf[]): ContentTreeEntry[] {
  const folders = new Map<string, ContentFolder>();

  function getOrCreateFolder(segments: string[]): ContentFolder {
    const id = segments.join("/");
    if (folders.has(id)) return folders.get(id)!;

    const folder: ContentFolder = {
      kind: "folder",
      id,
      label: capitalize(segments[segments.length - 1]),
      order: 0,
      children: [],
    };
    folders.set(id, folder);

    // Attach to parent if nested
    if (segments.length > 1) {
      const parent = getOrCreateFolder(segments.slice(0, -1));
      if (!parent.children.some(c => c.id === id)) {
        parent.children.push(folder);
      }
    }

    return folder;
  }

  // Insert each leaf into its parent folder
  for (const leaf of leaves) {
    const parts = leaf.id.split("/");
    if (parts.length === 1) {
      // Top-level file (no folder) — rare, treat as root entry
      continue;
    }
    const folderSegments = parts.slice(0, -1);
    const parent = getOrCreateFolder(folderSegments);
    parent.children.push(leaf);
  }

  // Collect top-level entries
  const roots: ContentTreeEntry[] = [];
  for (const [id, folder] of folders) {
    if (!id.includes("/")) roots.push(folder);
  }

  // Sort everything alphabetically
  const sortEntries = (entries: ContentTreeEntry[]) => {
    entries.sort((a, b) => a.label.localeCompare(b.label));
    for (const entry of entries) {
      if (entry.kind === "folder") sortEntries(entry.children);
    }
  };
  sortEntries(roots);

  return roots;
}

// ─── Stem index ────────────────────────────────────────────────

function buildStemIndex(pages: PageIndex): StemIndex {
  const stems = new Map<string, string>();
  for (const [id] of pages) {
    const stem = id.split("/").pop()!;
    if (!stems.has(stem)) {
      stems.set(stem, id);
    } else {
      // Ambiguous — two pages with same filename in different folders
      stems.set(stem, "AMBIGUOUS");
    }
  }
  // Remove ambiguous entries
  for (const [k, v] of stems) {
    if (v === "AMBIGUOUS") stems.delete(k);
  }
  return stems;
}

// ─── Link graph ────────────────────────────────────────────────

function extractLinks(doc: PmdxDocument, stems: StemIndex): string[] {
  const links: string[] = [];
  let inRelated = false;

  for (const b of doc) {
    if (b.type === "heading") {
      inRelated = (field(b, "text") ?? "").toLowerCase() === "related";
    }
    if (b.type === "list" && inRelated) {
      for (const f of b.fields) {
        const candidate = f.key.toLowerCase();
        const resolved = stems.get(candidate);
        if (resolved) links.push(resolved);
      }
    }
  }

  return links;
}

function buildLinkGraph(pages: PageIndex, stems: StemIndex): LinkGraph {
  const outgoing = new Map<string, Set<string>>();
  const backlinks = new Map<string, Set<string>>();

  for (const [pageId, leaf] of pages) {
    const links = extractLinks(leaf.doc, stems);
    outgoing.set(pageId, new Set(links));
    for (const target of links) {
      if (!backlinks.has(target)) backlinks.set(target, new Set());
      backlinks.get(target)!.add(pageId);
    }
  }

  return { outgoing, backlinks };
}

// ─── Public API ────────────────────────────────────────────────

export interface GlossariumData {
  tree: ContentTreeEntry[];
  pages: PageIndex;
  stems: StemIndex;
  graph: LinkGraph;
}

export function loadContent(): GlossariumData {
  const pages: PageIndex = new Map();
  const leaves: ContentLeaf[] = [];

  for (const [key, raw] of Object.entries(rawModules)) {
    const id = globKeyToId(key);
    const doc = parse(raw);
    const title = extractTitle(doc);
    const label = title ?? capitalize(id.split("/").pop()!);
    const headings = extractHeadings(doc);

    const leaf: ContentLeaf = {
      kind: "page",
      id,
      label,
      order: 0,
      doc,
      headings,
    };

    pages.set(id, leaf);
    leaves.push(leaf);
  }

  const tree = buildTree(leaves);
  const stems = buildStemIndex(pages);
  const graph = buildLinkGraph(pages, stems);

  return { tree, pages, stems, graph };
}
