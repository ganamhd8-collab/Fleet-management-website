import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const builtEntry = path.join(root, "public", "fuel-app", "live-monitoring", "index.html");
const fuelDir = path.join(root, "Fuel");

// On Vercel the Fuel dashboard is always built from its source (Fuel/), so what goes live is never an older
// copy left in public/fuel-app. Elsewhere (local dev) the existing build is reused when present.
if (existsSync(builtEntry) && process.env.VERCEL !== "1") {
  process.exit(0);
}

if (!existsSync(path.join(fuelDir, "package.json"))) {
  process.exit(0);
}

execSync("node scripts/build-fuel.mjs", { stdio: "inherit" });
