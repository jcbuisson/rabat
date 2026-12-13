import { createApp } from 'vue'
import App from './App.vue'

let installed = Promise.resolve()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const workers = navigator.serviceWorker
  let controlled = !!workers.controller
  workers.addEventListener('controllerchange', () => {
    // The first installation also claims the page.
    if (controlled) location.reload()
    controlled = true
  })

  installed = workers.register('/sw.js', { updateViaCache: 'none' }).then(registration => {
    function checkForUpdate() {
      if (!document.hidden && navigator.onLine && !registration.installing) {
        registration.update().catch(console.warn)
      }
    }
    setInterval(checkForUpdate, 10_000)
    document.addEventListener('visibilitychange', checkForUpdate)
    window.addEventListener('online', checkForUpdate)
    // Wait for the first precache to avoid downloading the map twice.
    const worker = registration.installing || registration.waiting
    if (!workers.controller && worker) {
      return new Promise(resolve => {
        worker.addEventListener('statechange', () => {
          if (['activated', 'redundant'].includes(worker.state)) resolve()
        })
      })
    }
  }).catch(console.error)
}

createApp(App, { installed }).mount('#app')
