import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { install, locations } from '../setup.mjs'

test('fresh install with spaces, reinstall, host protocol and origin restriction', t => {
  const temp = mkdtempSync(join(tmpdir(), "LuxurEat's test "))
  t.after(() => rmSync(temp, {recursive:true, force:true}))
  const target = locations(temp, {})
  assert.ok(target.root.startsWith(temp))
  assert.ok(target.manifest.startsWith(temp))
  const gh = join(temp, 'fake gh')
  for (let i=0; i<2; i++) install(target, gh, process.execPath, false)
  const read = file => JSON.parse(readFileSync(file, 'utf8'))
  const host = read(target.manifest)
  assert.equal(host.name, 'cn.luxureat.bing')
  assert.equal(host.path, target.launcher)
  assert.deepEqual(host.allowed_origins, ['chrome-extension://nbiigjlamfclnengeiencecfeklflfcp/'])
  assert.deepEqual(read(join(target.root,'scripts/runtime.json')), {gh})
  assert.deepEqual(Object.keys(read(join(target.root,'public/access.json'))), ['publicKey'])
  assert.ok(!existsSync(join(target.root,'public/report.json')))
  const ext = read(join(target.root,'extension/manifest.json'))
  for (const file of [ext.background.service_worker, 'links.js', ...ext.content_scripts.flatMap(s=>s.js)]) {
    assert.ok(existsSync(join(target.root,'extension',file)))
  }
  const run = origin => {
    const input = Buffer.from([2,0,0,0,123,125])
    if (process.platform === 'win32') {
      return spawnSync(process.env.ComSpec, ['/d','/s','/c','""' + target.launcher + '" "' + origin + '""'],
        {input, windowsVerbatimArguments:true, timeout:10000})
    }
    return spawnSync(target.launcher,[origin],{input, timeout:10000, env:{PATH:'/usr/bin:/bin'}})
  }
  const message = run(host.allowed_origins[0])
  assert.equal(message.status, 0, String(message.stderr))
  assert.equal(message.stdout.readUInt32LE(), message.stdout.length - 4)
  assert.match(JSON.parse(message.stdout.subarray(4)).error, /incompleti/)
  assert.equal(run('chrome-extension://other/').status, 1)
})
