#!/usr/bin/env node
// `npm run deploy`: deploys with the local, gitignored wrangler.jsonc.
// Extra arguments are passed to wrangler, e.g. `npm run deploy -- --dry-run`.
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = path.join(root, "wrangler.jsonc");

if (!existsSync(config)) {
  console.error(
    "Missing wrangler.jsonc. Create it from the example and fill in your values:\n\n" +
      "  cp wrangler.example.jsonc wrangler.jsonc\n"
  );
  process.exit(1);
}

if (readFileSync(config, "utf8").includes("<your-")) {
  console.error("wrangler.jsonc still has <your-...> placeholders. Fill them in first.");
  process.exit(1);
}

const result = spawnSync(
  "npx",
  ["wrangler", "deploy", "--config", config, ...process.argv.slice(2)],
  { cwd: root, stdio: "inherit", shell: process.platform === "win32" }
);
process.exit(result.status ?? 1);
