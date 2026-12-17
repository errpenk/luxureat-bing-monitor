// Only real button clicks on the monitor can start a refresh.
if (self === top && location.pathname === '/luxureat-bing-monitor/') {
  document.documentElement.dataset.luxureatBing = 'ready'
  document.addEventListener('click', async event => {
    const button = event.target.closest('#bing-refresh')
    if (!button || !event.isTrusted || button.disabled || !navigator.userActivation.isActive) return
    const input = ['search-url', 'ai-url'].map(id => document.getElementById(id)?.value)
    let result
    try {
      result = await chrome.runtime.sendMessage({ type: 'refresh', input })
    } catch { result = {error: 'Ricarica la pagina e riprova.'} }
    window.postMessage({type:'luxureat-published', result}, location.origin)
  }, true)
}
