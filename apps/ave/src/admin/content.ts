/**
 * Content registry — declares all docs pages, grouped into sections.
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
import lawsSource from "../../content/laws.pmdx?raw";
import hierarchySource from "../../content/hierarchy.pmdx?raw";
import sessionSource from "../../content/session.pmdx?raw";
import frumentariusSource from "../../content/frumentarius.pmdx?raw";
import speculatorSource from "../../content/speculator.pmdx?raw";
import procuratorSource from "../../content/procurator.pmdx?raw";
import legatusSource from "../../content/legatus.pmdx?raw";
import praefectusSource from "../../content/praefectus.pmdx?raw";
import tabellariusSource from "../../content/tabellarius.pmdx?raw";
import avatarSource from "../../content/avatar.pmdx?raw";
import classesSource from "../../content/classes.pmdx?raw";
import peregriniSource from "../../content/peregrini.pmdx?raw";

export interface ContentPage {
  id: string;
  title: string;
  section: string;
  doc: PmdxDocument;
  headings: ContentHeading[];
}

export interface ContentSection {
  id: string;
  label: string;
  pages: ContentPage[];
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

function loadPage(id: string, title: string, section: string, source: string): ContentPage {
  const doc = parse(source);
  return { id, title, section, doc, headings: extractHeadings(doc) };
}

export const pages: ContentPage[] = [
  loadPage("abs", "ABS", "codex", absSource),
  loadPage("csp", "CSP", "codex", cspSource),
  loadPage("lcb", "LCB", "codex", lcbSource),
  loadPage("chapter", "Chapter", "codex", chapterSource),
  loadPage("phase", "Phase", "codex", phaseSource),
  loadPage("memo", "Memo", "codex", memoSource),
  loadPage("imperium", "Imperium", "codex", imperiumSource),
  loadPage("pmdx", "PMDX", "codex", pmdxSource),
  loadPage("session", "Session", "codex", sessionSource),
  loadPage("laws", "Laws", "laws", lawsSource),
  loadPage("hierarchy", "Hierarchy", "hierarchy", hierarchySource),
  loadPage("frumentarius", "Frumentarius", "hierarchy", frumentariusSource),
  loadPage("speculator", "Speculator", "hierarchy", speculatorSource),
  loadPage("procurator", "Procurator", "hierarchy", procuratorSource),
  loadPage("legatus", "Legatus", "hierarchy", legatusSource),
  loadPage("praefectus", "Praefectus", "hierarchy", praefectusSource),
  loadPage("tabellarius", "Tabellarius", "hierarchy", tabellariusSource),
  loadPage("avatar", "Avatar", "avatars", avatarSource),
  loadPage("classes", "Classes", "avatars", classesSource),
  loadPage("peregrini", "Peregrini", "avatars", peregriniSource),
];

export const sections: ContentSection[] = [
  { id: "codex", label: "Codex", pages: pages.filter(p => p.section === "codex") },
  { id: "laws", label: "Laws", pages: pages.filter(p => p.section === "laws") },
  { id: "hierarchy", label: "Hierarchy", pages: pages.filter(p => p.section === "hierarchy") },
  { id: "avatars", label: "Avatars", pages: pages.filter(p => p.section === "avatars") },
];

export function getPage(id: string): ContentPage | undefined {
  return pages.find(p => p.id === id);
}
