<script setup>
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import PouchDB from 'pouchdb-browser'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { leafletLayer } from 'protomaps-leaflet'
import { mapStyle } from './mapStyle.js'
import { FileSource, PMTiles } from 'pmtiles'
import archive from './rabat.pmtiles?url'

// protomaps-leaflet expects the Leaflet global.
window.L = L
const props = defineProps({ installed: Promise })
const downloading = ref(false)
const bounds = [[33.88, -7.045], [34.16, -6.66]]

const container = ref(null)
const unavailable = ref(false)
const placesFailed = ref(false)
const selected = ref(null)
const card = ref(null)
const imageFailed = ref(false)
const db = new PouchDB('rabat')
const remote = new PouchDB(location.origin + '/api/couch/rabat', { skip_setup: true })
const photo = ref(null)
let replication, changes, disposed = false
let generation = 0

watch(selected, async (place, _, cleanup) => {
  photo.value = null
  const file = Object.keys(place?._attachments || {})[0]
  imageFailed.value = !file
  if (!file) return
  let cancelled = false
  cleanup(() => {
    cancelled = true
    if (photo.value) URL.revokeObjectURL(photo.value)
  })
  try {
    const blob = await db.getAttachment(place._id, file)
    if (!cancelled) photo.value = URL.createObjectURL(blob)
  } catch {
    if (!cancelled) imageFailed.value = true
  }
})
const markers = L.featureGroup()
const pin = L.divIcon({
  className: 'place-pin',
  iconSize: [36, 42],
  iconAnchor: [18, 42],
  html: '<svg viewBox="0 0 36 42"><path fill="#c44221" stroke="white" stroke-width="2.5" d="M18 40C13 34 3 25 3 17a15 15 0 0 1 30 0c0 8-10 17-15 23Z"/><circle cx="18" cy="17" r="6" fill="white"/></svg>',
})
let map, tiles

function recenter() {
  const bounds = markers.getBounds()
  if (bounds.isValid()) {
    map.fitBounds(bounds, { paddingTopLeft: [32, 110], paddingBottomRight: [32, 48], maxZoom: 16 })
  } else {
    map.setView([34.0209, -6.8416], 13)
  }
}

async function loadPlaces() {
  const current = ++generation
  try {
    const { rows } = await db.allDocs({ include_docs: true })
    if (disposed || generation !== current) return
    const places = rows.map(row => row.doc).filter(place =>
      place.coordinates && Number.isFinite(Number(place.coordinates.latitude)) &&
      Number.isFinite(Number(place.coordinates.longitude)))
    if (selected.value) {
      selected.value = places.find(place => place._id === selected.value._id) || null
      if (!selected.value) card.value.close()
    }
    const firstLoad = !markers.getLayers().length
    markers.clearLayers()
    for (const place of places) {
      const { latitude, longitude } = place.coordinates
      L.marker([Number(latitude), Number(longitude)], {
        icon: pin, title: place.name, riseOnHover: true,
      }).on('click', () => {
        selected.value = place
        nextTick(() => card.value?.showModal())
      }).addTo(markers)
    }
    if (places.length) placesFailed.value = false
    else if (!navigator.onLine) placesFailed.value = true
    if (firstLoad && places.length) recenter()
  } catch {
    placesFailed.value = true
  }
}

function replicate() {
  replication?.cancel()
  if (!navigator.onLine) {
    replication = null
    return
  }
  replication = db.replicate.from(remote, {
    live: true, retry: true, checkpoint: 'target',
  }).on('paused', error => {
    placesFailed.value = !!error && !markers.getLayers().length
  }).on('error', () => {
    replication = null
    placesFailed.value = !markers.getLayers().length
  })
}

function retry() {
  if (!replication || placesFailed.value) {
    loadPlaces()
    replicate()
  }
  if (!tiles) loadMap()
}

async function loadMap() {
  if (downloading.value) return
  unavailable.value = false
  downloading.value = true
  try {
    await props.installed
    const response = await fetch(archive)
    if (!response.ok) throw new Error(response.statusText)
    // Read all tile ranges from the local file, even when offline.
    const file = new File([await response.blob()], archive)
    const source = new PMTiles(new FileSource(file))
    const { maxZoom } = await source.getHeader()
    if (disposed) return
    tiles = leafletLayer({
      url: source, bounds, noWrap: true, maxDataZoom: maxZoom,
      ...mapStyle, levelDiff: 0, lang: 'fr',
    }).addTo(map)
  } catch (error) {
    console.error(error)
    unavailable.value = true
  } finally {
    downloading.value = false
  }
}

let position
function showPosition() {
  if (!position) return
  const point = position.getLatLng()
  if (map.getBounds().contains(point) && L.latLngBounds(bounds).contains(point)) {
    position.addTo(map)
  } else {
    position.remove()
  }
}

function trackPosition() {
  if (!navigator.geolocation) return
  map.on('locationfound', ({ latlng }) => {
    if (disposed) return
    if (!position) {
      position = L.marker(latlng, {
        icon: L.divIcon({ className: 'user-position', iconSize: [18, 18],
          html: '<span role="img" aria-label="Votre position"></span>' }),
        interactive: false, keyboard: false, zIndexOffset: 1000,
      })
    } else {
      position.setLatLng(latlng)
    }
    showPosition()
  })
  map.on('locationerror', () => {
    position?.remove()
    position = null
  })
  map.on('move', showPosition)
  map.locate({ watch: true, setView: false, enableHighAccuracy: true, maximumAge: 10000 })
}

onMounted(() => {
  map = L.map(container.value, { zoomControl: false, zoomSnap: 0.1,
    minZoom: 11, maxZoom: 17, maxBounds: bounds, maxBoundsViscosity: 1, })
  recenter()
  L.control.zoom({
    position: 'bottomright',
    zoomInTitle: 'Zoom avant',
    zoomOutTitle: 'Zoom arrière',
  }).addTo(map)

  loadMap()
  markers.addTo(map)
  trackPosition()
  changes = db.changes({ since: 'now', live: true }).on('change', loadPlaces)
  replicate()
  loadPlaces()
  window.addEventListener('online', retry)
  window.addEventListener('offline', replicate)
})

onUnmounted(() => {
  disposed = true
  replication?.cancel()
  changes.cancel()
  db.close()
  window.removeEventListener('online', retry)
  window.removeEventListener('offline', replicate)
  map.stopLocate()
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
  <div v-if="unavailable || placesFailed" role="status">
    {{ placesFailed ? 'Lieux indisponibles.' : 'Carte partiellement ou totalement indisponible.' }}
    <button @click="retry">Réessayer</button>
  </div>
  <div v-else-if="downloading" role="status">Chargement de la carte…</div>
  <dialog ref="card" aria-labelledby="place-name" @click.self="card.close()" @close="selected = null">
    <article v-if="selected">
      <button class="close" aria-label="Fermer" autofocus @click="card.close()">×</button>
      <img v-if="photo && !imageFailed" :src="photo" :alt="selected.name" @error="imageFailed = true">
      <p v-else-if="imageFailed">Photo indisponible</p>
      <h2 id="place-name">{{ selected.name }}</h2>
      <p>{{ selected.description }}</p>
    </article>
  </dialog>
</template>

<style>
.user-position {
  box-sizing: border-box;
  background: #1672ec;
  border: 3px solid white;
  border-radius: 50%;
  box-shadow: 0 1px 5px #003a8080, 0 0 0 9px #1672ec30;
  pointer-events: none;
}
.place-pin svg { filter: drop-shadow(0 2px 3px #44220e66); }
dialog {
  width: min(420px, 90vw);
  max-height: 90dvh;
  padding: 0;
  border: none;
  border-radius: 20px;
  color: inherit;
  box-shadow: 0 16px 60px #082a2855;
}
dialog::backdrop { background: #092d2d88; }
article { display: flow-root; }
article img { display: block; width: 100%; max-height: 52dvh; object-fit: cover; }
article h2 { margin: 20px 24px 8px; line-height: 1.2; }
article p { margin: 0 24px 24px; line-height: 1.5; color: #355553; }
.close + p { padding-top: 24px; }
.close {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  font-size: 28px;
  box-shadow: 0 1px 6px #0003;
}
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
