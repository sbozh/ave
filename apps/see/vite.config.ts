import { defineConfig } from "vite";
import { resolve } from "path";
import solidPlugin from "vite-plugin-solid";

export default defineConfig({
  plugins: [solidPlugin()],
  server: { fs: { allow: ["../.."] } },
  build: { target: "esnext" },
  resolve: {
    alias: {
      "@scrolls": resolve(__dirname, "../../.ave/core"),
    },
  },
});
