import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const builtEntry = path.join(root, "public", "fuel-app", "live-monitoring", "index.html");
const fuelDir = path.join(root, "Fuel");

if (existsSync(builtEntry)) {
  process.exit(0);
}

if (!existsSync(path.join(fuelDir, "package.json"))) {
  process.exit(0);
}

execSync("node scripts/build-fuel.mjs", { stdio: "inherit" });
