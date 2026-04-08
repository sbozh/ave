/**
 * Content registry — declares all docs pages and extracts headings from PMDX.
 */

import { parse, field } from "@ave/pmdx";
import type { PmdxDocument } from "@ave/pmdx";

import absSource from "../../content/abs.pmdx?raw";
import cspSource from "../../content/csp.pmdx?raw";
import lcbSource from "../../content/lcb.pmdx?raw";
import chapterSource from "../../content/chapter.pmdx?raw";
import phaseSource from "../../content/phase.pmdx?raw";
import memoSource from "../../content/memo.pmdx?raw";
import imperiumSource from "../../content/imperium.pmdx?raw";
import pmdxSource from "../../content/pmdx.pmdx?raw";

export interface ContentPage {
  id: string;
  title: string;
  doc: PmdxDocument;
  headings: ContentHeading[];
}

export interface ContentHeading {
  id: string;
  text: string;
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function extractHeadings(doc: PmdxDocument): ContentHeading[] {
  return doc
    .filter(b => b.type === "heading")
    .map(b => {
      const text = field(b, "text") ?? "";
      return { id: slugify(text), text };
    });
}

function loadPage(id: string, title: string, source: string): ContentPage {
  const doc = parse(source);
  return { id, title, doc, headings: extractHeadings(doc) };
}

export const pages: ContentPage[] = [
  loadPage("abs", "ABS", absSource),
  loadPage("csp", "CSP", cspSource),
  loadPage("lcb", "LCB", lcbSource),
  loadPage("chapter", "Chapter", chapterSource),
  loadPage("phase", "Phase", phaseSource),
  loadPage("memo", "Memo", memoSource),
  loadPage("imperium", "Imperium", imperiumSource),
  loadPage("pmdx", "PMDX", pmdxSource),
];

export function getPage(id: string): ContentPage | undefined {
  return pages.find(p => p.id === id);
}
