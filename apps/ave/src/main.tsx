import { render } from "solid-js/web";
import { AdminShell } from "./admin/AdminShell";
import { Greeting } from "./admin/Greeting";
import "./index.css";
import "./admin/admin.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");

render(() => (
  <AdminShell>
    <Greeting />
  </AdminShell>
), root);
