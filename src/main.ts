import './assets/main.css'

import { createApp, watch } from 'vue'
import { session } from './auth/session'
import App from './App.vue'
import router from './router'

const app = createApp(App)

app.use(router)

watch(session, (current, previous) => {
  if (previous && !current) void router.replace('/login')
}, { flush: 'sync' })

app.mount('#app')
