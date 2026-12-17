import assert from 'node:assert/strict'

function top(rows, direction, check) {
  assert(Array.isArray(rows) && rows.length >= 10, 'Expected at least ten rows')
  const seen = new Set()
  for (const row of rows) {
    assert(Array.isArray(row) && row.length === 2)
    const [name, value] = row
    assert(typeof name === 'string' && name.trim() && name.length <= 2048)
    assert(!seen.has(name), 'Duplicate row')
    seen.add(name)
    assert(Number.isFinite(value) && value >= 1)
    check?.(name, value)
  }
  // Stable sorting preserves Bing's order at the cutoff when values tie.
  return rows.toSorted((a, b) => direction * (a[1] - b[1])).slice(0, 10)
}

export function rank({ from, to, keywords, pages }, now = new Date()) {
  const dates = [from, to].map(value => {
    const date = new Date(value)
    assert.equal(date.toISOString().slice(0, 10), value)
    return date
  })
  const days = (dates[1] - dates[0]) / 86400000
  assert(days >= 87 && days <= 93, 'Select the three-month report')
  assert(dates[1] <= now && now - dates[1] < 8 * 86400000, 'Check report dates')
  const links = top(pages, -1, (name, value) => {
    const url = new URL(name)
    assert(url.origin === 'https://luxureat.cn' && !url.username && !url.password)
    assert(Number.isInteger(value))
  }).map(([link]) => link)
  return { from, to, updated: now.toISOString(), keywords: top(keywords, 1), links }
}
