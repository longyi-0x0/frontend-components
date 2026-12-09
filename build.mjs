import { build } from "esbuild";

await build({
  entryPoints: {
    index: "index.ts",
    "clew-practice-form": "components/clew/practice-form.css"
  },
  bundle: true,
  outdir: "dist",
  format: "esm",
  platform: "browser",
  external: ["react", "react/*"]
});
