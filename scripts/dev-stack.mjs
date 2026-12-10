#!/usr/bin/env node
/**
 * Runs the whole local stack: Oracle (Docker) -> BE setup (user, migrations, seed) -> BE + FE dev servers.
 *
 *   npm run stack                 Oracle + db:setup + run BE (3000) & FE (5173)
 *   npm run stack -- --bulk       same, plus rebuild bulk demo data (db:seed:bulk -- --fresh)
 *   npm run stack -- --setup-only Oracle + DB setup only, no dev servers
 *
 * Expects ../hacktive-be-core next to this repo. Stop with Ctrl+C (stops BE & FE; Oracle keeps running).
 */
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const FE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const BE = resolve(FE, '../hacktive-be-core')
const CONTAINER = 'subsync-oracle-free-lite'
const IMAGE = 'container-registry.oracle.com/database/free:23.26.4.0-lite'
const args = new Set(process.argv.slice(2))

const log = (msg) => console.log(`\x1b[36m[stack]\x1b[0m ${msg}`)
const fail = (msg) => {
  console.error(`\x1b[31m[stack] ${msg}\x1b[0m`)
  process.exit(1)
}

/** Runs a command, streams its output, exits the script if it fails. */
function run(cmd, cwd = FE) {
  log(`$ ${cmd}${cwd === FE ? '' : `   (di ${cwd})`}`)
  const r = spawnSync(cmd, { cwd, stdio: 'inherit', shell: true })
  if (r.status !== 0) fail(`Perintah gagal: ${cmd}`)
}

/** Runs a command quietly and returns trimmed stdout ('' on failure). */
const read = (cmd) => (spawnSync(cmd, { shell: true, encoding: 'utf8' }).stdout ?? '').trim()

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 1. Docker
if (!existsSync(BE)) fail(`Folder backend tidak ditemukan: ${BE}`)
if (!read('docker info --format "{{.ServerVersion}}"')) fail('Docker belum menyala. Buka Docker Desktop, tunggu sampai "Engine running", lalu jalankan ulang.')

// 2. Oracle container (created once; data persists in volume subsync_oracle_data)
const state = read(`docker inspect -f "{{.State.Status}}" ${CONTAINER}`)
if (!state) {
  log('Membuat container Oracle (pertama kali, bisa 2-5 menit)...')
  run(
    `docker run -d --name ${CONTAINER} -p 1521:1521 -e ORACLE_PWD=ChangeMeOracleSys123! -e TZ=Asia/Jakarta ` +
      `-v subsync_oracle_data:/opt/oracle/oradata --health-cmd /opt/oracle/checkDBStatus.sh --health-interval 20s ` +
      `--health-retries 15 --health-start-period 40s --restart unless-stopped ${IMAGE}`,
  )
} else if (state !== 'running') {
  run(`docker start ${CONTAINER}`)
}
log('Menunggu Oracle healthy...')
for (let i = 0; ; i++) {
  const health = read(`docker inspect -f "{{.State.Health.Status}}" ${CONTAINER}`)
  if (health === 'healthy') break
  if (health === 'unhealthy' || i > 120) fail(`Oracle tidak sehat (${health}). Cek log: docker logs ${CONTAINER}`)
  await sleep(5000)
}
log('Oracle siap.')

// 3. Backend setup (all steps are idempotent)
if (!existsSync(resolve(BE, '.env'))) {
  copyFileSync(resolve(BE, '.env.example'), resolve(BE, '.env'))
  log('hacktive-be-core/.env dibuat dari .env.example')
}
if (!existsSync(resolve(BE, 'node_modules'))) run('npm ci', BE)
run('npm run db:setup', BE)
if (args.has('--bulk')) run('npm run db:seed:bulk -- --fresh', BE)
if (!existsSync(resolve(FE, 'node_modules'))) run('npm ci')

if (args.has('--setup-only')) {
  log('Setup selesai.')
  process.exit(0)
}

// 4. Dev servers (prefixed output; Ctrl+C stops both)
const children = [
  ['be', BE, '\x1b[35m'],
  ['fe', FE, '\x1b[32m'],
].map(([name, cwd, color]) => {
  const child = spawn('npm run dev', { cwd, shell: true })
  const prefix = (chunk) =>
    chunk
      .toString()
      .split(/\r?\n/)
      .filter(Boolean)
      .forEach((line) => console.log(`${color}[${name}]\x1b[0m ${line}`))
  child.stdout.on('data', prefix)
  child.stderr.on('data', prefix)
  child.on('exit', (code) => log(`${name} berhenti (kode ${code})`))
  return child
})
log('BE  http://localhost:3000/api/v1')
log('FE  http://localhost:5173  (login: budi.ops / sari.biz / super.admin, sandi Password123!)')

const stop = () => {
  for (const c of children) {
    if (process.platform === 'win32') spawnSync(`taskkill /pid ${c.pid} /T /F`, { shell: true, stdio: 'ignore' })
    else c.kill('SIGINT')
  }
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
