export const links = [
  'https://www.bing.com/webmasters/searchperf?siteUrl=https://luxureat.cn',
  'https://www.bing.com/webmasters/aiperformance?siteUrl=https%3A%2F%2Fluxureat.cn&activeTab=AIPagesReport'
]

// Never pass an arbitrary URL or extra parameters to the extension.
export function validLinks(input) {
  try {
    return Array.isArray(input) && input.length === 2 && links.every((link, index) => {
      const expected = new URL(link)
      const actual = new URL(input[index])
      return actual.origin === expected.origin && !actual.username && !actual.password &&
        actual.pathname === expected.pathname && !actual.hash &&
        actual.searchParams.size === expected.searchParams.size &&
        [...expected.searchParams].every(([key, value]) => actual.searchParams.get(key) === value)
    })
  } catch { return false }
}
