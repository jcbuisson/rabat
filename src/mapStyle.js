import { namedFlavor } from '@protomaps/basemaps'
import {
  CircleSymbolizer, GroupSymbolizer, OffsetTextSymbolizer, CenteredTextSymbolizer,
  labelRules, paintRules, TextPlacements,
} from 'protomaps-leaflet'

const light = namedFlavor('light')
const names = { labelProps: ['name:fr', 'name'], lineHeight: 1.35, stroke: '#fff', width: 2 }
const stations = new Set(['station', 'bus_station'])
const landmarks = new Set([
  'museum', 'castle', 'monument', 'park', 'garden', 'marketplace', 'hospital',
  'university', 'beach', 'zoo', 'aerodrome', 'stadium', 'attraction', 'forest',
])

function pointLabel(color, font, options = {}) {
  return new GroupSymbolizer([
    new CircleSymbolizer({ radius: 3, fill: color, stroke: '#fff', width: 1.5 }),
    new OffsetTextSymbolizer({ ...names, fill: color, font, offsetX: 6, offsetY: 5, ...options }),
  ])
}

export const mapStyle = {
  backgroundColor: light.background,
  paintRules: paintRules(light),
  // Earlier rules take priority when labels would overlap.
  labelRules: [
    {
      dataLayer: 'pois',
      filter: (_, { props }) => stations.has(props.kind),
      symbolizer: pointLabel('#154f90', 'bold 13px sans-serif', {
        placements: [TextPlacements.W], offsetX: -7, maxLineChars: 20,
      }),
    },
    {
      dataLayer: 'places', minzoom: 13,
      filter: (_, { props }) => props.kind === 'neighbourhood',
      symbolizer: new CenteredTextSymbolizer({ ...names, fill: '#615a69', font: '600 12px sans-serif' }),
    },
    {
      dataLayer: 'pois', minzoom: 13,
      filter: (z, { props }) => landmarks.has(props.kind) && z >= props.min_zoom - 1,
      symbolizer: pointLabel('#226353', '600 12px sans-serif'),
    },
    ...labelRules(light, 'fr'),
    {
      dataLayer: 'pois', minzoom: 15,
      filter: (z, { props }) => !stations.has(props.kind) && !landmarks.has(props.kind)
        && z >= props.min_zoom,
      sort: (a, b) => a.min_zoom - b.min_zoom,
      symbolizer: pointLabel('#674e42', '12px sans-serif'),
    },
  ],
}
