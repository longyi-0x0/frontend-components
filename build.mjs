import { build } from "esbuild";

await build({
  entryPoints: ["index.ts"],
  bundle: true,
  outdir: "dist",
  format: "esm",
  platform: "browser",
  external: ["react", "react/*"]
});
