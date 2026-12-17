import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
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

test('the publisher supplies a GitHub no-reply address for both public commit identities', t => {
  const temp = mkdtempSync(join(tmpdir(), 'luxureat-publish-'))
  t.after(() => rmSync(temp, {recursive:true, force:true}))
  const target = locations(temp, {})
  // Use Node as a stand-in for "gh api". No real user account or network is involved.
  install(target, process.execPath, process.execPath, false)
  writeFileSync(join(temp, 'api'), `
    if (process.argv[4] === 'user') {
      console.log(JSON.stringify({id: 42, login: 'test-user', email: 'unused@example.invalid'}))
    } else if (process.argv.includes('PUT')) {
      require('node:fs').writeFileSync('request.json', require('node:fs').readFileSync(0))
      console.log(JSON.stringify({commit:{sha:'sample'}}))
    } else {
      console.log(JSON.stringify({sha:'previous'}))
    }
  `)
  const day = offset => new Date(Date.now() - offset * 86400000).toISOString().slice(0,10)
  const data = Buffer.from(JSON.stringify({
    from: day(91), to: day(1), keywords: [['example keyword', 2]], pages: [['https://luxureat.cn/', 2]]
  }))
  const length = Buffer.alloc(4)
  length.writeUInt32LE(data.length)
  const host = JSON.parse(readFileSync(target.manifest))
  const result = spawnSync(process.execPath, [join(target.root, 'scripts', 'publish.mjs'), host.allowed_origins[0]],
    {cwd: temp, input: Buffer.concat([length, data]), timeout: 20000})
  assert.equal(result.status, 0, String(result.stderr))
  const response = JSON.parse(result.stdout.subarray(4))
  assert.ok(response.envelope, response.error)
  const request = JSON.parse(readFileSync(join(temp,'request.json')))
  assert.deepEqual(request.author, {name:'test-user',email:'42+test-user@users.noreply.github.com'})
  assert.deepEqual(request.committer, request.author)
  assert.ok(!JSON.stringify(request).includes('unused@example.invalid'))
  const posted = Buffer.from(request.content,'base64').toString()
  assert.deepEqual(JSON.parse(posted),response.envelope)
  assert.ok(!posted.includes('example keyword'))
})
