// Read only rendered report cells in tabs opened for a requested update.
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

async function waitFor(read, stage = 'date') {
  const start = Date.now()
  do {
    const value = read()
    if (value) return value
    await delay(250)
  } while (Date.now() - start < 30000)
  throw Error('Verifica Bing (' + stage + ') e riprova.')
}

function dates() {
  for (const label of document.querySelectorAll('[aria-label]')) {
    const pair = label.getAttribute('aria-label').match(/(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}/gi)
    if (pair?.length === 2) {
      const [from, to] = pair.map(s => new Date(s + ' UTC').toISOString().slice(0,10))
      return {from, to}
    }
  }
}

function snapshot(ai) {
  const key = ai ? 'Citations' : '9'
  const head = document.querySelector('[role="columnheader"][data-item-key="' + key + '"]')
  const grid = head?.closest('[role="grid"]')
  if (!grid || grid.getAttribute('aria-busy') === 'true') return
  if (!ai && !/关键字|关键词|keyword|parol[ae] chiave/i.test(grid.getAttribute('aria-label'))) return
  if (ai && !grid.querySelector('[data-item-key="Page"]')) return
  const rows = [...grid.querySelectorAll('[role="row"][aria-rowindex]')].map(row => {
    const cells = [...row.querySelectorAll('[role="rowheader"]')]
    if (cells.length !== (ai ? 2 : 5)) return
    const term = cells[0].innerText.trim().split('\n')[0]
    const raw = cells.at(-1).innerText.trim().split('\n')[0]
    return [term, Number(ai ? raw.replace(/[, .\u00a0]/g, '') : raw.replace(',', '.'))]
  })
  if (!rows.length || rows.some(row => !row)) return
  const nav = document.querySelector('[data-tag="bwtPagination"]')
  const match = nav?.innerText.replace(/(\d),(?=\d{3})/g, '$1').match(/(\d+)\s*[—–-]\s*(\d+)\D+(\d+)/)
  if (!nav || (!match && nav.querySelector('[role=combobox]'))) return
  const count = Number(grid.getAttribute('aria-rowcount')) - 1
  const [first, last, total] = match ? match.slice(1).map(Number) : [1, count, count]
  if (rows.length !== last - first + 1 || count !== rows.length || last > total) {
    grid.scrollIntoView({block:'center'})
    return
  }
  return {head, rows, nav, first, last, total}
}

async function read(index) {
  const ai = index === 1
  const period = await waitFor(dates)
  const url = new URL(location.href)
  if (url.searchParams.get('siteUrl') !== 'https://luxureat.cn' ||
      url.pathname !== '/webmasters/' + (ai ? 'aiperformance' : 'searchperf') ||
      (ai && url.searchParams.get('activeTab') !== 'AIPagesReport')) throw Error('Sito Bing o scheda non validi.')
  const order = ai ? 'descending' : 'ascending'
  let page = await waitFor(() => snapshot(ai), 'tabella')
  function ordered(current) {
    return current?.head.getAttribute('aria-sort') === order &&
      current.rows.every(([, n], i, a) => Number.isFinite(n) && n >= 1 &&
        (!i || (ai ? n <= a[i-1][1] : n >= a[i-1][1])))
  }
  if (page.head.getAttribute('aria-sort') !== order) {
    page.head.querySelector('[role="button"]').click()
  }
  page = await waitFor(() => {
    const current = snapshot(ai)
    if (ordered(current) && current.first === 1) return current
  }, 'ordinamento')
  const total = page.total
  const rows = []
  while (true) {
    if (page.first !== rows.length + 1 || page.total !== total || page.head.getAttribute('aria-sort') !== order) throw Error('Intervallo pagine non valido.')
    rows.push(...page.rows)
    if (rows.length === total || (ai && rows.length >= 10)) break
    const next = page.nav?.querySelectorAll('button')?.[1]
    if (!next || next.getAttribute('aria-disabled') === 'true') throw Error('Pagina successiva non disponibile.')
    next.click()
    page = await waitFor(() => {
      const current = snapshot(ai)
      if (ordered(current) && current.first === rows.length + 1 && current.rows[0][0] !== page.rows[0][0]) return current
    }, 'pagina dopo la riga ' + rows.length)
  }
  if (new Set(rows.map(r => r[0])).size !== rows.length ||
      rows.some(([,n], i) => !Number.isFinite(n) || n < 1 || (i && (ai ? n > rows[i-1][1] : n < rows[i-1][1])))) throw Error('Righe duplicate o non ordinate.')
  return {...period, rows}
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return
  if (message === 'ready') { reply(true); return }
  if (![0, 1].includes(message.read)) return
  read(message.read).then(reply, e => reply({error:(message.read ? 'IA · ' : 'Ricerca · ') + e.message}))
  return true
})
