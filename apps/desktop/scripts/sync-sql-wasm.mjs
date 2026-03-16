import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const desktopDir = resolve(__dirname, "..");
const workspaceRoot = resolve(desktopDir, "../..");
const wasmPath = resolveSqlJsWasmPath(workspaceRoot);
const targetPath = join(desktopDir, "dist-electron", "sql-wasm.wasm");

mkdirSync(dirname(targetPath), { recursive: true });
copyFileSync(wasmPath, targetPath);

function resolveSqlJsWasmPath(rootDir) {
  const bunStoreDir = join(rootDir, "node_modules", ".bun");
  const sqlPackageDir = readdirSync(bunStoreDir).find((entry) => entry.startsWith("sql.js@"));

  if (!sqlPackageDir) {
    throw new Error("Could not locate sql.js inside Bun's package store.");
  }

  const resolvedPath = join(
    bunStoreDir,
    sqlPackageDir,
    "node_modules",
    "sql.js",
    "dist",
    "sql-wasm.wasm",
  );

  if (!existsSync(resolvedPath)) {
    throw new Error(`Could not find sql-wasm.wasm at ${resolvedPath}.`);
  }

  return resolvedPath;
}
