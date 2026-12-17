<script setup>
import { ref, shallowRef, nextTick } from 'vue'
import { links, validLinks } from '../extension/links.js'
import { unlock, readReport } from './vault.js'

let privateKey
const report = shallowRef(null)
const password = ref('')
const visible = ref(false)
const busy = ref(false)
const error = ref('')
const field = ref(null)
const heading = ref(null)
const formatter = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Rome' })
const date = value => formatter.format(new Date(value))

async function load(file) {
  const response = await fetch('./' + file + '.json', { cache: 'no-store' })
  if (!response.ok) throw Error()
  return response.json()
}

async function login() {
  if (busy.value || !password.value) return
  busy.value = true
  error.value = ''
  try {
    const [access, envelope] = await Promise.all([load('access'), load('report')])
    let key
    try {
      key = await unlock(password.value, access)
    } catch (e) {
      if (e.name !== 'OperationError') throw e
      error.value = 'Password non valida. Riprova.'
      return
    }
    report.value = await readReport(key, envelope)
    privateKey = key
    visible.value = false
  } catch {
    error.value = 'Rapporto non disponibile. Riprova tra poco.'
  } finally {
    busy.value = false
    password.value = ''
    await nextTick()
    if (report.value) heading.value.focus({ preventScroll: true })
    else field.value.focus()
  }
}

const sources = ref([...links])
const syncing = ref(false)
const status = ref('')
const missingSetup = 'Aggiornamento non disponibile. Su questo dispositivo mancano gli script o la configurazione locale necessari per aggiornare i dati.'
let timer
function update() {
  if (document.documentElement.dataset.luxureatBing !== 'ready') {
    status.value = missingSetup
    return
  }
  if (!validLinks(sources.value)) {
    status.value = 'Inserisci i due link di Bing Webmaster Tools per luxureat.cn.'
    return
  }
  syncing.value = true
  status.value = 'Lettura dei rapporti Bing in corso…'
  timer = setTimeout(() => {
    syncing.value = false
    status.value = 'Tempo scaduto. Verifica Bing e riprova.'
  }, 180000)
}

window.addEventListener('message', async event => {
  if (event.source !== window || event.origin !== location.origin ||
      event.data?.type !== 'luxureat-published' || !syncing.value) return
  clearTimeout(timer)
  const result = event.data.result
  try {
    // Installed versions of the extension report an unavailable native helper in Italian.
    if (!result || result.error?.startsWith('Assistente di pubblicazione non disponibile')) {
      status.value = missingSetup
      return
    }
    if (result.error) { status.value = result.error; return }
    const fresh = await readReport(privateKey, result.envelope)
    report.value = fresh
    status.value = 'Rapporto aggiornato. Pubblicazione su GitHub Pages in corso…'
    for (let count = 0; count < 25; count++) {
      await new Promise(resolve => setTimeout(resolve, 5000))
      const posted = await load('report').catch(() => null)
      if (posted?.iv === result.envelope.iv) {
        status.value = 'Rapporto aggiornato e pubblicato.'
        return
      }
    }
    status.value = 'Dati salvati su GitHub. Pubblicazione non ancora confermata.'
  } catch {
    status.value = 'Impossibile verificare il rapporto. Ricarica la pagina.'
  } finally { syncing.value = false }
})
</script>

<template>
  <main v-if="!report" class="entry">
    <section class="login" aria-labelledby="title">
      <img src="/logo.png" width="172" height="172" alt="LuxurEat">
      <h1 id="title">Monitor Bing</h1>
      <p>Rapporto settimanale di luxureat.cn</p>
      <form @submit.prevent="login">
        <label for="password">Password</label>
        <div class="field">
          <input ref="field" id="password" v-model="password" :type="visible ? 'text' : 'password'"
            autocomplete="current-password" autocapitalize="off" spellcheck="false"
            :disabled="busy" required @input="error = ''">
          <button type="button" class="eye" :aria-label="visible ? 'Nascondi password' : 'Mostra password'"
            @click="visible = !visible">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.1"/>
              <path v-if="visible" d="M3 3L21 21"/>
            </svg>
          </button>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
        <button class="submit" :disabled="busy">
          {{ busy ? 'Verifica…' : 'Accedi' }}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12H21M14 5L21 12L14 19"/></svg>
        </button>
      </form>
    </section>
  </main>

  <main v-else class="dashboard">
    <header>
      <img src="/logo.png" width="110" height="110" alt="LuxurEat">
      <div>
        <h1 ref="heading" tabindex="-1">Monitor Bing</h1>
        <p>luxureat.cn <span>·</span> {{ date(report.from) }} – {{ date(report.to) }}</p>
      </div>
      <form class="sync" novalidate @submit.prevent>
        <div>
          <label for="search-url">Ricerca</label>
          <input id="search-url" v-model.trim="sources[0]" type="url" :disabled="syncing" required>
          <label for="ai-url">Citazioni IA</label>
          <input id="ai-url" v-model.trim="sources[1]" type="url" :disabled="syncing" required>
        </div>
        <button type="submit" id="bing-refresh" :disabled="syncing" @click="update">
          {{ syncing ? 'Attendi…' : 'Aggiorna' }}
        </button>
      </form>
    </header>
    <p v-if="status" class="sync-message" :role="status === missingSetup ? 'alert' : 'status'">{{ status }}</p>
    <p class="updated">Aggiornato il {{ date(report.updated) }}</p>
    <div class="grid">
      <section class="keywords">
        <div class="keyword-heading">
          <h2 id="keyword-title">Parole chiave <small>Posizione media ≤ 10</small></h2>
          <div class="caption" aria-hidden="true">
            <span>Parola chiave</span><span>Posizione media</span>
          </div>
        </div>
        <table aria-labelledby="keyword-title">
          <thead>
            <tr><th scope="col" aria-label="Parola chiave"></th><th scope="col" aria-label="Posizione media"></th></tr>
          </thead>
          <tbody>
            <tr v-for="[term, position] in report.keywords" :key="term">
              <td lang="zh-CN">{{ term }}</td>
              <td>{{ position.toFixed(2) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!report.keywords.length">Nessuna parola chiave nelle prime dieci posizioni.</p>
      </section>
      <section>
        <h2>Pagine più citate dall’IA</h2>
        <div class="caption">URL</div>
        <ol>
          <li v-for="url in report.links" :key="url">
            <a :href="url" target="_blank" rel="noopener noreferrer">
              <span>{{ url }}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19L19 5M6 5H19V18"/></svg>
            </a>
          </li>
        </ol>
      </section>
    </div>

  </main>
</template>
