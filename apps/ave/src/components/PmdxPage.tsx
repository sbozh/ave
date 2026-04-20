import { type JSX } from "solid-js";
import type { PmdxDocument } from "@ave/pmdx";
import { PmdxWeb } from "./PmdxWeb";
import { DebugSidebar } from "./DebugSidebar";

interface Props {
  title: string;
  doc: PmdxDocument;
  pageId: string;
}

export function PmdxPage(props: Props): JSX.Element {
  return (
    <div class="docs-layout">
      <div class="docs-content">
        <div class="docs-page">
          <div class="docs-page-header">
            <span class="docs-page-label">{props.title}</span>
          </div>
          <PmdxWeb doc={props.doc} />
        </div>
      </div>
      <DebugSidebar doc={props.doc} pageId={props.pageId} />
    </div>
  );
}
