<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const container = ref(null)
const unavailable = ref(false)
let map, tiles

function recenter() {
  map.setView([34.0209, -6.8416], 13)
}

function retry() {
  unavailable.value = false
  tiles.redraw()
}

onMounted(() => {
  map = L.map(container.value, { zoomControl: false })
  recenter()
  L.control.zoom({
    position: 'bottomright',
    zoomInTitle: 'Zoom avant',
    zoomOutTitle: 'Zoom arrière',
  }).addTo(map)

  tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  })
  tiles.on('load', () => {
    unavailable.value = !!container.value.querySelector('.leaflet-tile:not(.leaflet-tile-loaded)')
  })
  tiles.addTo(map)
  window.addEventListener('online', retry)
})

onUnmounted(() => {
  window.removeEventListener('online', retry)
  map.remove()
})
</script>

<template>
  <main ref="container" aria-label="Carte de Rabat"></main>
  <button class="home" title="Recentrer sur Rabat" aria-label="Recentrer sur Rabat" @click="recenter">
    <img src="/rabat.svg" width="46" height="46" alt="">
    Rabat
    <span lang="ar">الرباط</span>
  </button>
  <div v-if="unavailable" role="status">
    Carte partiellement ou totalement indisponible.
    <button @click="retry">Réessayer</button>
  </div>
</template>

<style>
body { margin: 0; font: 16px system-ui, sans-serif; color: #093d3b; }
main.leaflet-container { position: fixed; inset: 0; background: #f7f5eb; }
button { cursor: pointer; color: inherit; background: white; border: 0; }
.home, [role=status], .leaflet-touch .leaflet-bar {
  border: none;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 2px 12px #163c4033;
}
.home {
  position: fixed;
  top: 16px;
  left: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 16px 0 0;
  font: bold 20px system-ui, sans-serif;
}
.home span { font-size: 18px; color: #397774; }
.leaflet-touch .leaflet-bar a {
  width: 44px;
  height: 44px;
  line-height: 44px;
  color: #075653;
}
.leaflet-right .leaflet-control-zoom { margin: 0 16px 16px; }
[role=status] {
  position: fixed;
  top: 76px;
  left: 16px;
  max-width: calc(100% - 64px);
  background: white;
  padding: 12px 16px;
  font-size: 14px;
}
[role=status] button { text-decoration: underline; font-weight: bold; }
</style>
