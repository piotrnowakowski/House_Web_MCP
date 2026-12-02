import { BufferGeometry, Float32BufferAttribute } from 'three'
import { atticClearanceAt } from '../domain/attic'
import { pointInPolygon, polygonBounds, polygonCentroid, spaceFootprint } from '../domain/geometry'
import { roomCeilingProfile } from '../domain/roomCeiling'
import { roofSegmentRidgeElevation } from '../domain/roofs'
import { roofWindowLayout } from '../domain/roofWindows'
import type { BuildingModel, Polygon2, StoreyModel } from '../domain/types'
import { floorGeometry } from './floorGeometry'
import { voidCeilingProfile } from './voidCeilingFinish'

/** A ceiling skin respects the holes in its host slab, including a hole crossing a room edge. */
export function ceilingGeometry(building: BuildingModel, storey: StoreyModel, footprint: Polygon2, flatHeight: number, overVoid = false, capHeight = Infinity) {
  const room = !overVoid && building.spaces.find(r => storey.spaceRefs.includes(r.ref) && pointInPolygon(polygonCentroid(footprint), spaceFootprint(building, r)))
  const profile = overVoid ? voidCeilingProfile(building, storey, footprint) : room ? roomCeilingProfile(building, storey, room) : undefined
  if (profile && !overVoid) capHeight = Math.min(capHeight, storey.clearHeightM)
  const bounds = profile && polygonBounds(profile.roof.footprint)
  const across = profile?.roof.ridgeDirection === 'z' ? 0 : 1
  const centre = bounds ? (across === 0 ? bounds.minX + bounds.maxX : bounds.minZ + bounds.maxZ) / 2 : 0
  const ridge = profile ? roofSegmentRidgeElevation(profile.roof) - storey.elevationM - profile.verticalDropM : 0
  const host = building.slabs.find(slab => slab.ref === storey.topBoundaryRef)
  const mask = host ?? (!overVoid && storey.kneeWallHeightM !== undefined ? building.slabs.find(s => s.ref === storey.baseSlabRef) : undefined)
  const roofHoles = storey.kneeWallHeightM === undefined ? [] : building.roof.segments.filter(s => s.storeyRef === storey.ref).flatMap(s => (s.windows ?? []).map(w => roofWindowLayout(s,w).footprint))
  const source = floorGeometry(footprint, [...(mask?.holes ?? []), ...roofHoles], mask?.footprint)
  const flat = source.index ? source.toNonIndexed() : source
  const points = flat.getAttribute('position'), vertices: number[] = [], uv: number[] = []
  type P = [number, number]
  const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const triangle = (a: P, b: P, c: P, depth: number) => {
    if (depth) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a)
      triangle(a, ab, ca, depth - 1); triangle(ab, b, bc, depth - 1)
      triangle(ca, bc, c, depth - 1); triangle(ab, bc, ca, depth - 1)
      return
    }
    for (const [x, z] of [a, b, c]) {
      const height = profile
        ? ridge - Math.abs((across === 0 ? x : z) - centre) * Math.tan(profile.roof.pitchDegrees * Math.PI / 180)
        : (storey.kneeWallHeightM === undefined ? flatHeight : atticClearanceAt(building, storey, { x, z })) - .015
      vertices.push(x, Math.min(capHeight - .015, height), z)
      uv.push(x, z)
    }
  }
  for (let i = 0; i < points.count; i += 3) {
    const face: P[] = [0, 1, 2].map(j => [points.getX(i + j), points.getZ(i + j)])
    if (!profile) {
      triangle(face[0], face[1], face[2], storey.kneeWallHeightM === undefined ? 0 : 5)
      continue
    }
    // Split the ridge and both flat-cap boundaries exactly; no face bridges a crease.
    const distance = (ridge - (capHeight - .015)) / Math.tan(profile.roof.pitchDegrees * Math.PI / 180)
    let cells = [face]
    for (const cut of [centre, ...(Number.isFinite(distance) && distance > 0 ? [centre - distance, centre + distance] : [])]) {
      cells = cells.flatMap(poly => {
        const values = poly.map(p => p[across] - cut)
        if (Math.min(...values) >= -1e-9 || Math.max(...values) <= 1e-9) return [poly]
        return [-1, 1].map(sign => poly.flatMap((a, index) => {
          const b = poly[(index + 1) % poly.length], da = sign * values[index], db = sign * values[(index + 1) % poly.length]
          const t = da / (da - db)
          return [...(da >= 0 ? [a] : []), ...(da * db < 0 ? [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as P] : [])]
        })).filter(poly => poly.length >= 3)
      })
    }
    for (const clipped of cells) for (let j = 1; j < clipped.length - 1; j++) triangle(clipped[0], clipped[j], clipped[j + 1], 0)
  }
  if (flat !== source) flat.dispose()
  source.dispose()
  const result = new BufferGeometry()
  result.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  result.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  result.computeVertexNormals()
  return result
}
