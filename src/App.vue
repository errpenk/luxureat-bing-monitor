<script setup>
import { ref, shallowRef, nextTick } from 'vue'
import { unlock, readReport } from './vault.js'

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
    visible.value = false
  } catch {
    error.value = 'Rapporto non disponibile. Riprova tra poco.'
  } finally {
    busy.value = false
    password.value = ''
    await nextTick()
    if (report.value) heading.value.focus()
    else field.value.focus()
  }
}

async function logout() {
  report.value = null
  await nextTick()
  field.value.focus()
}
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
      <button class="exit" @click="logout">
        Esci
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3H4V21H11M10 12H22M17 7L22 12L17 17"/></svg>
      </button>
    </header>
    <div class="grid">
      <section>
        <h2>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15.5 15.5L22 22"/></svg>
          Parole chiave
        </h2>
        <table>
          <thead><tr><th>Parola chiave</th><th>Posizione media</th></tr></thead>
          <tbody>
            <tr v-for="[term, position] in report.keywords" :key="term">
              <td lang="zh-CN">{{ term }}</td>
              <td>{{ position.toFixed(2) }}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section>
        <h2>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3Q10 13 1 13Q10 13 10 23Q10 13 19 13Q10 13 10 3ZM19 1V9M15 5H23"/></svg>
          Pagine più citate dall’IA
        </h2>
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
    <footer>Aggiornato il {{ date(report.updated) }}</footer>
  </main>
</template>
