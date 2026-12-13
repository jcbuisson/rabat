# rabat

- boufares
- jardin centre
- plage Rabat
- corniche
- medina


## Replication

The public map pulls the entire rabat database, including photo attachments.
Only store public content there. Use a place slug as the document ID, with
name, description, coordinates.latitude and coordinates.longitude fields
and a JPEG, PNG or WebP attachment.

## Development and deployment

Run `npm ci` and `npm run dev` from the project root with Node 22.12+.
Vite proxies /api/couch to the public read-only production endpoint.
Run `npm run build` and deploy `dist/` to the Nginx root in
deploy/rabat.jcbuisson.dev. No Node service is required on the VPS.

Nginx connects to CouchDB on 127.0.0.1 port 5984. Keep the directive
`proxy_set_header Authorization "Basic <base64-user-password>";` in
/etc/nginx/snippets/rabat-auth.conf, owned by root with mode 0600.
Use the base64 encoding of `username:password`. Test with `sudo nginx -t`
before reloading Nginx. Use simple attachment filenames with letters,
digits, dots, underscores and hyphens.

## Offline map

The service worker downloads the Rabat map on the first online visit.
Keep the page open until the map and places appear. Leaflet renders zooms
11–17 from a local PMTiles file, overzooming the most detailed vector tiles.
The browser may reclaim site storage. Reopen online to restore it.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
under ODbL, distributed by [Protomaps](https://protomaps.com/).
The bundled extract uses the 2026-12-12 build. To refresh it, choose a
new build from https://maps.protomaps.com/builds/ and use the pmtiles CLI.

```sh
pmtiles extract "https://build.protomaps.com/BUILD_DATE.pmtiles" rabat-new.pmtiles \
  --bbox=-7.045,33.88,-6.66,34.16 --minzoom=9 --maxzoom=15
pmtiles verify rabat-new.pmtiles
mv rabat-new.pmtiles src/rabat.pmtiles
npm run build
```

Replace BUILD_DATE with YYYYMMDD. Deploy assets before index.html and sw.js.
Vite hashes the archive, so a new version updates the offline cache.
