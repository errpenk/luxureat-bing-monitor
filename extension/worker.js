import { links, validLinks } from './links.js'

const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
let running = false

async function collect(url, index) {
  const tab = await chrome.tabs.create({ url, active: false })
  try {
    for (let attempt = 0; attempt < 45; attempt++) {
      const ready = await chrome.tabs.sendMessage(tab.id, 'ready').catch(() => false)
      if (ready) {
        const response = await chrome.tabs.sendMessage(tab.id, {read: index})
        if (response.error) throw Error(response.error)
        return response
      }
      await pause(500)
    }
    throw Error('Accedi a Bing Webmaster Tools per luxureat.cn e riprova.')
  } finally {
    await chrome.tabs.remove(tab.id).catch(() => {})
  }
}

async function refresh() {
  const results = await Promise.allSettled(links.map(collect))
  for (const result of results) if (result.status === 'rejected') throw result.reason
  const [search, ai] = results.map(result => result.value)
  if (search.from !== ai.from || search.to !== ai.to) throw Error('I periodi dei rapporti Bing non coincidono.')
  try {
    return await chrome.runtime.sendNativeMessage('cn.luxureat.bing', {
      from: search.from, to: search.to, keywords: search.rows, pages: ai.rows
    })
  } catch {
    throw Error('Assistente di pubblicazione non disponibile. Controlla la configurazione sul computer.')
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.url !== 'https://errpenk.github.io/luxureat-bing-monitor/' || sender.frameId !== 0 ||
      message.type !== 'refresh' || !validLinks(message.input)) return
  if (running) { reply({error:'Aggiornamento già in corso.'}); return }
  running = true
  const keepAlive = setInterval(() => chrome.runtime.getPlatformInfo(), 15000)
  refresh().then(reply, e => reply({error:e.message})).finally(() => {
    clearInterval(keepAlive)
    running = false
  })
  return true
})
