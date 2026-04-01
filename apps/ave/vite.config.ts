import { defineConfig } from "vite";
import { resolve } from "path";
import solidPlugin from "vite-plugin-solid";
import { aveApiPlugin } from "./src/server/api-plugin";

export default defineConfig({
  plugins: [solidPlugin(), aveApiPlugin()],
  server: { fs: { allow: ["../.."] } },
  build: { target: "esnext" },
  resolve: {
    alias: {
      "@scrolls": resolve(__dirname, "../../.ave/core"),
    },
  },
});
