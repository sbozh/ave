import { type JSX, createMemo } from "solid-js";
import { useAveState } from "./useAveStore";
import { getPage } from "./content";
import { Greeting } from "./Greeting";
import { PmdxPage } from "../components/PmdxPage";

export function PageRouter(): JSX.Element {
  const state = useAveState();
  const page = createMemo(() => {
    const id = state().activePage;
    return id ? getPage(id) ?? null : null;
  });

  return (
    <>
      {page()
        ? <PmdxPage title={page()!.title} doc={page()!.doc} />
        : <Greeting />
      }
    </>
  );
}
