import { createContext, useContext } from "solid-js";
import type { ContentTreeEntry, ContentLeaf, PageIndex, StemIndex, LinkGraph } from "./types";

export interface GlossariumState {
  tree: ContentTreeEntry[];
  pages: PageIndex;
  stems: StemIndex;
  graph: LinkGraph;
  /** Lookup by full path id (e.g. "hierarchy/frumentarius"). */
  getPage(id: string): ContentLeaf | undefined;
  /** Resolve a bare name to a full path id (e.g. "frumentarius" → "hierarchy/frumentarius"). */
  resolveByName(name: string): string | undefined;
}

export const GlossariumContext = createContext<GlossariumState>();

export function useGlossarium(): GlossariumState {
  const ctx = useContext(GlossariumContext);
  if (!ctx) throw new Error("useGlossarium must be used within <GlossariumProvider>");
  return ctx;
}
