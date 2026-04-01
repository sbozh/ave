import { render } from "solid-js/web";
import { App } from "./App";
import { AdminShell } from "./admin/AdminShell";
import "./index.css";
import "./admin/admin.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");

render(() => (
  <AdminShell>
    <App />
  </AdminShell>
), root);
