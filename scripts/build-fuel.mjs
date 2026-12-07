import { cpSync, existsSync, renameSync, rmSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const fuelDir = path.join(root, "Fuel");
const fuelPkg = path.join(fuelDir, "package.json");
const fuelNodeModules = path.join(fuelDir, "node_modules");
const fuelApiDir = path.join(fuelDir, "src", "app", "api");
const fuelApiStash = path.join(fuelDir, ".api-export-stash");
const fuelNextDir = path.join(fuelDir, ".next");
const fuelOutDir = path.join(fuelDir, "out");
const publicFuelDir = path.join(root, "public", "fuel-app");

if (!existsSync(fuelPkg)) {
  console.warn("[build-fuel] Fuel folder not found; skipping Fuel dashboard build.");
  process.exit(0);
}

if (!existsSync(fuelNodeModules)) {
  console.log("[build-fuel] Installing Fuel dashboard dependencies...");
  execSync("npm --prefix Fuel install", { stdio: "inherit" });
}

const rawHostBasePath =
  process.env.NEXT_PUBLIC_BASE_PATH?.trim() ||
  (process.env.GITHUB_PAGES === "true" ? "/Fleet-management-website" : "");
const hostBasePath = rawHostBasePath.replace(/\/+$/, "");
const fuelBasePath = `${hostBasePath}/fuel-app`;

// If a previous interrupted build left the API folder stashed, restore it first.
if (!existsSync(fuelApiDir) && existsSync(fuelApiStash)) {
  renameSync(fuelApiStash, fuelApiDir);
}

let didStashApi = false;
try {
  // Next.js static export (`output: 'export'`) cannot include `force-dynamic` API routes.
  // The host portal middleware already proxies /api/tracksolid/* and /api/geocode/*.
  if (existsSync(fuelApiDir)) {
    renameSync(fuelApiDir, fuelApiStash);
    didStashApi = true;
  }

  // Clear stale Next build cache so typegen does not reference stashed API routes.
  if (existsSync(fuelNextDir)) {
    rmSync(fuelNextDir, { recursive: true, force: true });
  }
  if (existsSync(fuelOutDir)) {
    rmSync(fuelOutDir, { recursive: true, force: true });
  }

  console.log(`[build-fuel] Building Fuel dashboard static export (basePath: ${fuelBasePath})...`);
  execSync("npm --prefix Fuel run build", {
    stdio: "inherit",
    env: {
      ...process.env,
      FUEL_STATIC_EXPORT: "true",
      NEXT_PUBLIC_BASE_PATH: fuelBasePath,
      // Live data from the Fuel Monitor server (through /api/fuel/*), except on GitHub Pages, which has no
      // server to forward the calls: there the dashboard keeps its sample data.
      NEXT_PUBLIC_USE_MOCK:
        process.env.NEXT_PUBLIC_USE_MOCK ?? (process.env.GITHUB_PAGES === "true" ? "true" : "false"),
      NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? `${hostBasePath}/api/fuel`,
    },
  });

  if (!existsSync(fuelOutDir)) {
    throw new Error("Fuel dashboard static export did not produce Fuel/out.");
  }

  if (existsSync(publicFuelDir)) {
    rmSync(publicFuelDir, { recursive: true, force: true });
  }
  cpSync(fuelOutDir, publicFuelDir, { recursive: true });
  console.log("[build-fuel] Copied Fuel dashboard build to public/fuel-app.");
} finally {
  if (didStashApi && existsSync(fuelApiStash) && !existsSync(fuelApiDir)) {
    renameSync(fuelApiStash, fuelApiDir);
  }
}
