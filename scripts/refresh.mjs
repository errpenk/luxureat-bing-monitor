import { readFile, writeFile, rename } from 'node:fs/promises'
import { stdin } from 'node:process'
import { rank } from './rank.mjs'
import { seal } from '../src/vault.js'

// Pipe one JSON object with {from, to, keywords: [[term, position]], pages: [[url, citations]]}.
let source = ''
stdin.setEncoding('utf8')
for await (const chunk of stdin) source += chunk
const report = rank(JSON.parse(source))
const { publicKey } = JSON.parse(await readFile('public/access.json', 'utf8'))
const sealed = await seal(publicKey, report)
await writeFile('public/report.local', JSON.stringify(sealed) + '\n')
await rename('public/report.local', 'public/report.json')
console.log(report.keywords.length, 'keywords and', report.links.length, 'links encrypted through', report.to)
