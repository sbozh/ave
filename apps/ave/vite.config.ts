import { defineConfig } from "vite";
import { resolve } from "path";
import solidPlugin from "vite-plugin-solid";

export default defineConfig({
  plugins: [solidPlugin()],
  server: { port: 3000, fs: { allow: ["../.."] } },
  build: { target: "esnext" },
  resolve: {
    alias: {
      "@scrolls": resolve(__dirname, "../../.ave/core"),
    },
  },
});
