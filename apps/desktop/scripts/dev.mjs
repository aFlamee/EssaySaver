import { spawn } from "node:child_process";
import { watch } from "node:fs";
import { createConnection, createServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import waitOn from "wait-on";

const __dirname = dirname(fileURLToPath(import.meta.url));
const desktopDir = resolve(__dirname, "..");
const bunBin = process.execPath;
const preferredPort = Number(process.env.ELECTRON_RENDERER_PORT ?? 5733);

const port = await findOpenPort(preferredPort);
const sharedEnv = {
  ...process.env,
  ELECTRON_RENDERER_PORT: String(port),
};

const children = [
  spawnManagedChild(["run", "dev:bundle"]),
  spawnManagedChild(["run", "dev:renderer", "--", "--port", String(port)]),
];

let shuttingDown = false;
let resolvedExitCode = 0;
let outputWatcher = null;
let syncTimer = null;

for (const child of children) {
  child.once("exit", (code, signal) => {
    if (shuttingDown) {
      return;
    }

    resolvedExitCode = signal ? 128 : (code ?? 0);
    void shutdown();
  });

  child.once("error", () => {
    if (shuttingDown) {
      return;
    }

    resolvedExitCode = 1;
    void shutdown();
  });
}

await waitOn({
  resources: [
    `file:${join(desktopDir, "dist-electron", "main.cjs")}`,
    `file:${join(desktopDir, "dist-electron", "preload.cjs")}`,
  ],
});
await runBunCommand(["run", "scripts/sync-sql-wasm.mjs"]);
outputWatcher = watch(
  join(desktopDir, "dist-electron"),
  { persistent: true },
  (_eventType, filename) => {
    if (filename !== "main.cjs" && filename !== "preload.cjs") {
      return;
    }

    if (syncTimer) {
      clearTimeout(syncTimer);
    }

    syncTimer = setTimeout(() => {
      void runBunCommand(["run", "scripts/sync-sql-wasm.mjs"]).catch(() => undefined);
    }, 120);
  },
);
const electronChild = spawnManagedChild(["run", "dev:electron"]);
children.push(electronChild);
electronChild.once("exit", (code, signal) => {
  if (shuttingDown) {
    return;
  }

  resolvedExitCode = signal ? 128 : (code ?? 0);
  void shutdown();
});
electronChild.once("error", () => {
  if (shuttingDown) {
    return;
  }

  resolvedExitCode = 1;
  void shutdown();
});

process.once("SIGINT", () => {
  resolvedExitCode = 130;
  void shutdown();
});
process.once("SIGTERM", () => {
  resolvedExitCode = 143;
  void shutdown();
});

async function shutdown() {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  if (syncTimer) {
    clearTimeout(syncTimer);
  }

  outputWatcher?.close();

  await Promise.all(
    children.map(async (child) => {
      if (child.exitCode !== null) {
        return;
      }

      child.kill("SIGTERM");
      await new Promise((resolveChild) => {
        child.once("exit", () => resolveChild(undefined));
        setTimeout(() => {
          if (child.exitCode === null) {
            child.kill("SIGKILL");
          }
          resolveChild(undefined);
        }, 1_500).unref();
      });
    }),
  );

  process.exit(resolvedExitCode);
}

async function runBunCommand(args) {
  await new Promise((resolveCommand, rejectCommand) => {
    const child = spawn(bunBin, args, {
      cwd: desktopDir,
      env: process.env,
      stdio: "inherit",
    });

    child.once("exit", (code) => {
      if (code === 0) {
        resolveCommand(undefined);
        return;
      }

      rejectCommand(new Error(`Command ${args.join(" ")} exited with code ${code ?? "unknown"}.`));
    });

    child.once("error", rejectCommand);
  });
}

function spawnManagedChild(args) {
  return spawn(bunBin, args, {
    cwd: desktopDir,
    env: sharedEnv,
    stdio: "inherit",
  });
}

async function findOpenPort(startPort) {
  let candidate = startPort;

  while (!(await canBindPort(candidate))) {
    candidate += 1;
  }

  return candidate;
}

async function canBindPort(port) {
  if ((await hasListener(port, "127.0.0.1")) || (await hasListener(port, "::1"))) {
    return false;
  }

  return new Promise((resolvePort) => {
    const server = createServer();
    server.unref();

    server.once("error", () => {
      resolvePort(false);
    });

    server.listen(port, () => {
      server.close(() => resolvePort(true));
    });
  });
}

async function hasListener(port, host) {
  return new Promise((resolveHost) => {
    const socket = createConnection({ port, host });
    let settled = false;

    const finish = (result) => {
      if (settled) {
        return;
      }

      settled = true;
      socket.destroy();
      resolveHost(result);
    };

    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.setTimeout(200, () => finish(false));
  });
}
