const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const mode = process.argv[2] || 'all';

function findRunningProjectNextServers() {
  if (process.platform !== 'win32') return [];
  try {
    const projectNorm = process.cwd().toLowerCase();
    const out = execSync(
      'powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"Name = \'node.exe\'\\" | Select-Object ProcessId,CommandLine | ConvertTo-Json -Compress"',
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (!out) return [];
    const parsed = JSON.parse(out);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list.filter(
      (p) =>
        p &&
        p.ProcessId &&
        p.ProcessId !== process.pid &&
        typeof p.CommandLine === 'string' &&
        p.CommandLine.toLowerCase().includes(projectNorm) &&
        (p.CommandLine.includes('start-server.js') || p.CommandLine.includes('next dev'))
    );
  } catch {
    return [];
  }
}

if (mode === 'dev') {
  const running = findRunningProjectNextServers();
  if (running.length > 0) {
    const pids = running.map((r) => r.ProcessId).join(', ');
    console.error(
      `[HydroSync Cache] Aborted: another Next.js dev server for HydroSync is already running (PID: ${pids}).\n` +
        `Starting a second dev server deletes shared .next-dev chunks and triggers ChunkLoadError.\n` +
        `Use the running server or stop it before running npm run dev.`
    );
    process.exit(1);
  }
}

const targets =
  mode === 'dev'
    ? ['.next-dev']
    : mode === 'build'
      ? ['.next']
      : ['.next', '.next-dev'];

for (const dirName of targets) {
  const targetDir = path.join(process.cwd(), dirName);
  try {
    if (fs.existsSync(targetDir)) {
      console.log(`[HydroSync Cache] Cleaning ${dirName} directory...`);
      fs.rmSync(targetDir, { recursive: true, force: true });
      console.log(`[HydroSync Cache] ${dirName} clean complete.`);
    }
  } catch (err) {
    console.warn(`[HydroSync Cache] Warning: could not clean ${dirName}:`, err.message);
  }
}
