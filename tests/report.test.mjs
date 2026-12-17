import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rank } from '../scripts/rank.mjs'
import { createAccess, unlock, seal, readReport } from '../src/vault.js'

const now = new Date('2026-06-05')
const sample = () => ({
  from: '2026-03-05', to: '2026-06-04',
  keywords: Array.from({ length: 11 }, (_, i) => ['k' + i, 11 - i]),
  pages: Array.from({ length: 11 }, (_, i) => ['https://luxureat.cn/' + i, i + 1])
})

test('lowest position first, most citations first, stable ties and no counts', () => {
  const data = sample()
  data.keywords[0][1] = 1.5
  data.keywords[1][1] = 1.5
  const report = rank(data, now)
  assert.equal(report.keywords.length, 11)
  assert.deepEqual(report.keywords.slice(0, 3), [['k10', 1], ['k0', 1.5], ['k1', 1.5]])
  assert.deepEqual(report.links, data.pages.slice(1).reverse().map(([url]) => url))
})

test('incomplete, stale or unsafe inputs cannot replace a report', () => {
  for (const change of [
    d => d.keywords.splice(0), d => d.pages[1] = d.pages[0],
    d => d.keywords[0][1] = 0, d => d.pages[0][0] = 'https://luxureat.cn.example.com/',
    d => d.to = '2026-03-12', d => d.pages[1][1] = -1
  ]) {
    const data = sample()
    change(data)
    assert.throws(() => rank(data, now))
  }
  assert.throws(() => rank(sample(), new Date('2026-07-01')))
})

test('mixed case unlocks, incorrect password and modified ciphertext fail', async () => {
  const access = await createAccess('Test-42')
  const data = rank(sample(), now)
  const envelope = await seal(access.publicKey, data)
  await assert.rejects(unlock('wrong', access))
  const key = await unlock('TEST-42', access)
  assert.deepEqual(await readReport(key, envelope), data)
  envelope.ciphertext = (envelope.ciphertext[0] === 'A' ? 'B' : 'A') + envelope.ciphertext.slice(1)
  await assert.rejects(readReport(key, envelope))
})

test('position 10 is inclusive, ties are never truncated and AI links are capped', () => {
  const data = sample()
  data.keywords = Array.from({length: 90}, (_, i) => ['k' + i, i < 85 ? 10 : 10.01])
  assert.deepEqual(rank(data, now).keywords, data.keywords.slice(0, 85))
  assert.equal(rank(data, now).links.length, 10)
})

import { links, validLinks } from '../extension/links.js'
test('only the two LuxurEat webmaster reports may start an update', () => {
  assert.ok(validLinks(links))
  assert.ok(validLinks([links[0].replace('https://luxureat.cn', 'https%3A%2F%2Fluxureat.cn'), links[1]]))
  for (const bad of [links[0] + '&siteUrl=x', links[0].replace('.com', '.com.example'), links[0].replace('.cn','.it'), '']) {
    assert.equal(validLinks([bad, links[1]]), false)
  }
  assert.equal(validLinks(links.toReversed()), false)
})
