import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { rank } from './rank.mjs'
import { seal } from '../src/vault.js'

const origin = 'chrome-extension://nbiigjlamfclnengeiencecfeklflfcp/'
const endpoint = 'repos/errpenk/luxureat-bing-monitor/contents/public/report.json'

function respond(result) {
  const data = Buffer.from(JSON.stringify(result))
  const length = Buffer.alloc(4)
  length.writeUInt32LE(data.length)
  process.stdout.write(Buffer.concat([length, data]))
}

async function receive() {
  let bytes = Buffer.alloc(0)
  for await (const chunk of process.stdin) {
    bytes = Buffer.concat([bytes, chunk])
    if (bytes.length < 4) continue
    const length = bytes.readUInt32LE()
    if (length > 8 * 1024 * 1024) throw Error()
    if (bytes.length >= length + 4) return JSON.parse(bytes.subarray(4, length + 4))
  }
  throw Error()
}

// The Contents API otherwise uses the account's default email in public commits.
function commitIdentity() {
  const { gh } = JSON.parse(readFileSync(new URL('./runtime.json', import.meta.url)))
  const { id, login } = JSON.parse(execFileSync(gh,
    ['api', '--hostname', 'github.com', 'user', '--jq', '{id,login}'],
    { timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }))
  if (!Number.isSafeInteger(id) || id < 1 || typeof login !== 'string' || !/^[a-z0-9-]+$/i.test(login)) throw Error()
  return { name: login, email: `${id}+${login}@users.noreply.github.com` }
}

function api(payload) {
  const args = ['api', '--hostname', 'github.com', endpoint]
  if (payload) args.push('--method', 'PUT', '--input', '-')
  const { gh } = JSON.parse(readFileSync(new URL('./runtime.json', import.meta.url)))
  return JSON.parse(execFileSync(gh, args, {
    input: payload && JSON.stringify(payload), timeout: 30000,
    stdio:['pipe', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024
  }))
}

if (process.argv[2] !== origin) process.exit(1)
let error = 'Rapporti incompleti o periodo non valido. Nessun aggiornamento.'
try {
  const report = rank(await receive())
  const { publicKey } = JSON.parse(readFileSync(new URL('../public/access.json', import.meta.url)))
  const envelope = await seal(publicKey, report)
  error = 'Pubblicazione non riuscita. Controlla l’accesso a GitHub sul computer.'
  const identity = commitIdentity()
  const current = api()
  const result = api({
    author:identity, committer:identity,
    branch:'main', sha:current.sha, message:'Refresh encrypted Bing report',
    content:Buffer.from(JSON.stringify(envelope) + '\n').toString('base64')
  })
  if (!result.commit?.sha) throw Error()
  respond({envelope})
} catch {
  respond({error})
}
