import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { accessSync, chmodSync, constants, copyFileSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const source = dirname(fileURLToPath(import.meta.url))
const windows = process.platform === 'win32'
const host = 'cn.luxureat.bing'
const registryKey = 'HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\' + host
const id = 'nbiigjlamfclnengeiencecfeklflfcp'
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const json = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n')
const quote = s => "'" + s.replaceAll("'", "'\\''") + "'"

function findBinary(name) {
  const dirs = (process.env.PATH || '').split(delimiter)
  if (!windows) dirs.push('/opt/homebrew/bin', '/usr/local/bin', '/usr/bin')
  for (const dir of dirs) {
    if (!isAbsolute(dir)) continue
    const path = join(dir, name + (windows ? '.exe' : ''))
    try { accessSync(path, constants.X_OK); return path } catch {}
  }
  throw Error('Install GitHub CLI, reopen your terminal and run the installer again.')
}

export function locations(home = homedir(), env = process.env) {
  const base = windows ? env.LOCALAPPDATA || join(home, 'AppData', 'Local')
    : process.platform === 'darwin' ? join(home, 'Library', 'Application Support')
    : env.XDG_CONFIG_HOME || join(home, '.config')
  const root = join(base, 'LuxurEat Bing')
  const chrome = process.platform === 'darwin' ? join(base, 'Google', 'Chrome') : join(base, 'google-chrome')
  const manifest = join(windows ? root : join(chrome, 'NativeMessagingHosts'), host + '.json')
  return { root, manifest, launcher: join(root, windows ? 'publish.cmd' : 'publish') }
}

export function install({root, manifest, launcher}, gh, node, register = true) {
  const key = read(join(source, 'extension/manifest.json')).key
  const hash = createHash('sha256').update(Buffer.from(key, 'base64')).digest('hex')
  const extensionId = hash.slice(0,32).replace(/./g, c => String.fromCharCode(97 + parseInt(c,16)))
  if (extensionId !== id) throw Error('The extension ID does not match. Download the setup kit again from GitHub Releases.')
  const {publicKey} = read(join(source, 'public/access.json'))
  if (!publicKey) throw Error('The report encryption public key is missing.')
  for (const dir of ['extension', 'scripts', 'src', 'public']) mkdirSync(join(root, dir), {recursive:true})
  for (const file of ['extension/manifest.json','extension/links.js','extension/bridge.js',
      'extension/worker.js','extension/reports.js','scripts/publish.mjs','scripts/rank.mjs','src/vault.js']) {
    copyFileSync(join(source, file), join(root, file))
  }
  json(join(root, 'public/access.json'), {publicKey})
  json(join(root, 'package.json'), {type:'module'})
  json(join(root, 'scripts/runtime.json'), {gh})
  // Chrome launches outside the user's shell, often with a minimal PATH.
  const body = windows
    ? '@echo off\r\n"' + node.replaceAll('%','%%') + '" "%~dp0scripts\\publish.mjs" "%~1"\r\n'
    : '#!/bin/sh\nexec ' + quote(node) + ' ' + quote(join(root,'scripts/publish.mjs')) + ' "$@"\n'
  writeFileSync(launcher, body)
  if (!windows) chmodSync(launcher, 0o700)
  mkdirSync(dirname(manifest), {recursive:true})
  json(manifest, {
    name:host, description:'LuxurEat Bing report publisher', path:launcher,
    type:'stdio', allowed_origins:['chrome-extension://' + id + '/']
  })
  if (windows && register) {
    execFileSync(join(process.env.SystemRoot,'System32','reg.exe'),
      ['add',registryKey,'/ve','/t','REG_SZ','/d',manifest,'/f'], {stdio:'pipe'})
  }
}

function check(gh) {
  const query = route => JSON.parse(execFileSync(gh, ['api','--hostname','github.com',
    'repos/errpenk/luxureat-bing-monitor' + route], {encoding:'utf8',stdio:'pipe',timeout:30000}))
  let repo, key
  try {
    repo = query('')
    key = JSON.parse(Buffer.from(query('/contents/public/access.json').content,'base64'))
  } catch {
    throw Error('Check your connection and sign in with gh auth login --hostname github.com --web.')
  }
  if (!repo.permissions?.push) throw Error('Sign in with a GitHub account that has write access to errpenk/luxureat-bing-monitor.')
  if (key.publicKey !== read(join(source,'public/access.json')).publicKey) throw Error('The report public key has changed. Download the latest setup kit.')
}

function main() {
  if (!['darwin','win32','linux'].includes(process.platform)) throw Error('Run this installer on macOS, Windows or Linux.')
  if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Install Node.js 22 or later.')
  const gh = findBinary('gh')
  check(gh)
  const paths = locations()
  // Keep the unversioned Node path after Homebrew upgrades when possible.
  const stable = ['/opt/homebrew/bin/node', '/usr/local/bin/node'].find(file => {
    try { return !windows && realpathSync(file) === process.execPath } catch { return false }
  })
  install(paths, gh, stable || process.execPath)
  console.log('Publishing assistant installed. GitHub write access and the report public key are verified.')
  console.log('Open chrome://extensions/ in Chrome, turn on Developer mode, select Load unpacked and choose this folder.')
  console.log(join(paths.root, 'extension'))
  console.log('Sign in to Bing in the same Chrome profile. Open https://errpenk.github.io/luxureat-bing-monitor/ and select Aggiorna to update the report.')
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { main() } catch (e) { console.error(e.message); process.exitCode = 1 }
}
