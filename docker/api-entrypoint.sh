#!/bin/sh
set -eu

node <<'EOF'
const url = new URL(process.env.DATABASE_URL);
const host = url.hostname;
const port = Number(url.port || 5432);
const net = require("node:net");

async function waitForPort(attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    const ok = await new Promise((resolve) => {
      const socket = net.createConnection({ host, port });
      socket.on("connect", () => {
        socket.destroy();
        resolve(true);
      });
      socket.on("error", () => {
        socket.destroy();
        resolve(false);
      });
    });

    if (ok) {
      process.exit(0);
    }

    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  console.error(`Database ${host}:${port} did not become ready in time.`);
  process.exit(1);
}

waitForPort();
EOF

pnpm --filter @workspace/db run push
pnpm --filter @workspace/db run prepare-session-store
exec pnpm --filter @workspace/api-server run start
