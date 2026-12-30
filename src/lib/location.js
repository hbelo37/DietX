// Browser-only location lookup. Country/territory boundaries are approximate;
// coordinates never leave this function except for the local polygon lookup.
// See geo/README.md for the source and limitations.
// Approximate coverage around representative Indian cities, not reverse
// geocoding or an assertion of someone's identity, residence or food habits.
const anchors = [
  [19.1, 72.9, 'west-indian'], [18.5, 73.9, 'west-indian'], [21.2, 72.8, 'west-indian'],
  [23.0, 72.6, 'west-indian'], [22.3, 70.8, 'west-indian'], [16.7, 74.2, 'west-indian'], [15.5, 73.8, 'west-indian'],
  [28.6, 77.2, 'north-indian'], [30.7, 76.8, 'north-indian'], [26.9, 75.8, 'north-indian'],
  [26.8, 80.9, 'north-indian'], [25.3, 83.0, 'north-indian'], [31.6, 74.9, 'north-indian'], [30.3, 78.0, 'north-indian'],
  [12.9, 77.6, 'south-indian'], [13.1, 80.3, 'south-indian'], [17.4, 78.5, 'south-indian'],
  [9.9, 76.3, 'south-indian'], [11.0, 76.9, 'south-indian'], [16.5, 80.6, 'south-indian'],
  [12.9, 74.9, 'south-indian'], [8.5, 76.9, 'south-indian'], [15.4, 75.1, 'south-indian'],
  [22.6, 88.4, 'east-indian'], [20.3, 85.8, 'east-indian'], [23.4, 85.3, 'east-indian'], [25.6, 85.1, 'east-indian'],
  [23.3, 77.4, 'central-indian'], [21.1, 79.1, 'central-indian'], [21.3, 81.6, 'central-indian'], [22.7, 75.9, 'central-indian'],
  [26.2, 91.7, 'northeast-indian'], [25.6, 91.9, 'northeast-indian'], [24.8, 93.9, 'northeast-indian'],
  [23.7, 92.7, 'northeast-indian'], [25.7, 94.1, 'northeast-indian'], [27.3, 88.6, 'northeast-indian'],
]

function indianCuisine(latitude, longitude) {
  let closest = null, distance = 225
  for (const [a, b, region] of anchors) {
    const km = 111 * Math.hypot(latitude - a, (longitude - b) * Math.cos((latitude + a) * Math.PI / 360))
    if (km < distance) { closest = region; distance = km }
  }
  return closest
}

// Ray-casting point-in-ring. Natural Earth splits polygons at the antimeridian.
// A polygon may include holes; these are explicitly excluded.
function inRing(lon, lat, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function bounds(ring) {
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity
  for (const [lon, lat] of ring) {
    west = Math.min(west, lon); east = Math.max(east, lon)
    south = Math.min(south, lat); north = Math.max(north, lat)
  }
  return [west, south, east, north]
}

function distanceToRing(lon, lat, ring) {
  // Local distance approximation, used only within a short coastal search radius.
  const scale = Math.max(.01, Math.cos(lat * Math.PI / 180))
  let min = Infinity
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = ring[i - 1], [c, d] = ring[i]
    const x = (a - lon) * scale, y = b - lat
    const dx = (c - a) * scale, dy = d - b
    const length = dx * dx + dy * dy
    const t = length ? Math.max(0, Math.min(1, -(x * dx + y * dy) / length)) : 0
    min = Math.min(min, Math.hypot(x + t * dx, y + t * dy) * 111)
  }
  return min
}

export function locateFoodRegion(latitude, longitude, areas) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null
  // If a coordinate falls slightly outside a simplified coastline, permit a
  // nearby match, but do not guess countries for a location in the open ocean.
  let nearest = null, minKm = 12
  const latPad = 12 / 111, lonPad = latPad / Math.max(.01, Math.cos(latitude * Math.PI / 180))
  for (const [region, polygons] of areas) {
    for (const [outer, ...holes] of polygons) {
      const [west, south, east, north] = bounds(outer)
      if (latitude < south - latPad || latitude > north + latPad) continue
      for (const lon of [longitude, longitude - 360, longitude + 360]) {
        if (lon < west - lonPad || lon > east + lonPad) continue
        if (inRing(lon, latitude, outer) && !holes.some(hole => inRing(lon, latitude, hole))) return region
        const km = distanceToRing(lon, latitude, outer)
        if (km < minKm) { nearest = region; minKm = km }
      }
    }
  }
  return nearest
}

export async function suggestCuisine(latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null
  // Lazy import: the map is never included in the normal app or AI endpoint bundle.
  const { areas } = await import('./geo/areas.js')
  const region = locateFoodRegion(latitude, longitude, areas)
  // Keep more detailed Indian cuisine suggestions only inside the India region.
  return region === 'local:IND' ? indianCuisine(latitude, longitude) ?? region : region
}

export async function getDeviceCuisine(geolocation = globalThis.navigator?.geolocation) {
  const unavailable = () => new Error('Location is unavailable. Choose your cuisine manually.')
  if (!geolocation?.getCurrentPosition) throw unavailable()
  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(
      ({ coords }) => suggestCuisine(coords?.latitude, coords?.longitude).then(resolve, () => reject(unavailable())),
      () => reject(unavailable()),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 },
    )
  })
}
