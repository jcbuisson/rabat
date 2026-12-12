import { createApp } from 'vue'
import App from './App.vue'

createApp(App).mount('#app')

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const workers = navigator.serviceWorker
  let controlled = !!workers.controller
  workers.addEventListener('controllerchange', () => {
    // The first installation also claims the page.
    if (controlled) location.reload()
    controlled = true
  })

  workers.register('/sw.js', { updateViaCache: 'none' }).then(registration => {
    function checkForUpdate() {
      if (!document.hidden && navigator.onLine && !registration.installing) {
        registration.update().catch(console.warn)
      }
    }
    setInterval(checkForUpdate, 10_000)
    document.addEventListener('visibilitychange', checkForUpdate)
    window.addEventListener('online', checkForUpdate)
  }).catch(console.error)
}
