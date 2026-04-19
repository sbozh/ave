import { render } from "solid-js/web";
import { GlossariumProvider } from "./glossarium/GlossariumProvider";
import { AdminShell } from "./admin/AdminShell";
import "./index.css";
import "./admin/admin.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");

render(() => (
  <GlossariumProvider>
    <AdminShell />
  </GlossariumProvider>
), root);
