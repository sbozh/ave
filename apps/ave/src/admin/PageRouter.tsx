import { type JSX, createMemo } from "solid-js";
import { useAveState } from "./useAveStore";
import { useGlossarium } from "../glossarium/context";
import { Greeting } from "./Greeting";
import { PmdxPage } from "../components/PmdxPage";

export function PageRouter(): JSX.Element {
  const state = useAveState();
  const { getPage } = useGlossarium();
  const page = createMemo(() => {
    const id = state().activePage;
    return id ? getPage(id) ?? null : null;
  });

  return (
    <>
      {page()
        ? <PmdxPage title={page()!.label} doc={page()!.doc} pageId={page()!.id} />
        : <Greeting />
      }
    </>
  );
}
