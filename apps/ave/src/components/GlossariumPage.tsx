import { type JSX } from "solid-js";
import { getPage } from "../admin/content";
import { PmdxPage } from "./PmdxPage";

export function GlossariumPage(): JSX.Element {
  const page = getPage("csp")!;

  return <PmdxPage title={page.title} doc={page.doc} />;
}
