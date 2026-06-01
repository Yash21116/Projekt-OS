/**
 * Waits for the Vite dev server, then launches Electron.
 *
 * Windows fix: always probe 127.0.0.1 (not localhost) because Windows
 * resolves "localhost" to ::1 (IPv6) first, which fails if Vite is
 * only on 127.0.0.1 (IPv4).
 */
const http = require('http')
const { spawn } = require('child_process')
const path = require('path')

const PORTS = [5173, 5174]
const MAX_WAIT_MS = 45_000
const POLL_MS = 500

function probe(port) {
  return new Promise((resolve) => {
    // Use 127.0.0.1 explicitly — avoids IPv6 resolution issues on Windows
    const req = http.get(`http://127.0.0.1:${port}/`, { timeout: 1500 }, (res) => {
      res.resume()
      resolve(res.statusCode >= 200 && res.statusCode < 500)
    })
    req.on('error', () => resolve(false))
    req.on('timeout', () => { req.destroy(); resolve(false) })
  })
}

async function findVite() {
  const deadline = Date.now() + MAX_WAIT_MS
  let attempts = 0
  while (Date.now() < deadline) {
    for (const port of PORTS) {
      if (await probe(port)) {
        console.log(`[electron-launcher] Vite found on port ${port} after ${attempts} polls`)
        return port
      }
    }
    attempts++
    await new Promise((r) => setTimeout(r, POLL_MS))
  }
  return null
}

;(async () => {
  console.log('[electron-launcher] Polling for Vite on 127.0.0.1 ports', PORTS.join('/'), '...')
  const port = await findVite()

  if (!port) {
    console.error('[electron-launcher] Timed out waiting for Vite. Check that dev:renderer started.')
    process.exit(1)
  }

  // Use 127.0.0.1 explicitly — same reason as probe: Windows resolves
  // "localhost" → ::1 (IPv6) which fails when Vite is on 127.0.0.1 (IPv4).
  const devUrl = `http://127.0.0.1:${port}`
  console.log(`[electron-launcher] Launching Electron → ${devUrl}`)

  // Use npx to find the electron binary — reliable across Windows/macOS/Linux
  const child = spawn('npx', ['electron', '.'], {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, VITE_DEV_URL: devUrl },
  })

  child.on('close', (code) => process.exit(code ?? 0))
})()
