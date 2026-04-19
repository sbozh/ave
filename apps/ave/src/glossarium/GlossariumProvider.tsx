import type { JSX } from "solid-js";
import { GlossariumContext } from "./context";
import type { GlossariumState } from "./context";
import { loadContent } from "./loader";

const data = loadContent();

const state: GlossariumState = {
  tree: data.tree,
  pages: data.pages,
  stems: data.stems,
  graph: data.graph,
  getPage: (id) => data.pages.get(id) ?? data.pages.get(data.stems.get(id) ?? ""),
  resolveByName: (name) => {
    const lower = name.toLowerCase();
    // Try full path first, then stem
    if (data.pages.has(lower)) return lower;
    return data.stems.get(lower);
  },
};

export function GlossariumProvider(props: { children: JSX.Element }): JSX.Element {
  return (
    <GlossariumContext.Provider value={state}>
      {props.children}
    </GlossariumContext.Provider>
  );
}
