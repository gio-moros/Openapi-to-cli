import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "bin/specli.ts"],
  format: ["esm"],
  dts: true,
  sourcemap: true,
  clean: true,
  target: "node20",
  external: ["react", "ink"],
  banner: {
    js: "// specli — Interactive OpenAPI CLI",
  },
});
