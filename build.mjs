import { build } from "esbuild";
import { cp } from "node:fs/promises";

await build({
  entryPoints: {
    index: "index.ts",
    "activity-timeline": "components/activity-timeline/chart.tsx",
    "ai-kit": "components/ai-kit/chat.ts",
    "ai-translate": "components/ai-translate/translation.ts",
    "clew-graph": "components/clew/graph/index.ts",
    "clew-outline": "components/clew/outline/outline.ts",
    "clew-practice-form": "components/clew/practice-form.css",
    "fd-view": "components/fd-view/layer-view.ts",
    "file-inbox": "components/file-inbox/panel.ts",
    "hidden-folders": "components/hidden-folders/tree.ts",
    "html-files": "components/html-files/html-files.ts",
    "link-files": "components/link-files/links.ts",
    "manual-sort-tree": "components/manual-sort-tree/tree.ts",
    "modora-test": "components/modora-test/panel.ts",
    "personal-ledger": "components/personal-ledger/ledger.ts",
    "plugin-manager": "components/plugin-manager/catalog.ts",
    "system-modeling": "components/system-modeling/index.ts"
  },
  bundle: true,
  outdir: "dist",
  format: "esm",
  platform: "browser",
  loader: { ".woff2": "dataurl" },
  external: ["react", "react/*", "three", "three/*"]
});

await cp("components/clew/graph/licenses", "dist/clew-graph-licenses", { recursive: true });
await cp("node_modules/lucide-react/LICENSE", "dist/system-modeling-lucide-license.txt");
