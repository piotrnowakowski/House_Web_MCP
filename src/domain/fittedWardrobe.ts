import { roomCeilingHeightAt, roomCeilingProfile } from './roomCeiling'
import { pointInPolygon, pointOnSegment, polygonBounds, spaceFootprint } from './geometry'
import { roofSegmentRidgeElevation } from './roofs'
import type { BuildingModel, InteriorItem, StoreyModel, Vec2 } from './types'

type Line = [number, number, number]
export type CabinetPoint = [number, number, number]
export interface FittedWardrobeSurface { cells: CabinetPoint[][]; minHeight: number; maxHeight: number }

/** Exact intersections of the saved roof planes, ceiling cap and joinery footprint. */
export function fittedWardrobeSurface(building: BuildingModel, storey: StoreyModel, item: InteriorItem, bounds = [-item.widthM / 2, item.widthM / 2, -item.depthM / 2, item.depthM / 2]): FittedWardrobeSurface | undefined {
  const fit = item.ceilingFit
  const room = building.spaces.find(r => r.ref === fit?.spaceRef && storey.spaceRefs.includes(r.ref))
  if (!fit || !room) return
  const angle = item.rotationDegrees * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle)
  const world = (x: number, z: number): Vec2 => ({ x: item.position.x + c * x + s * z, z: item.position.z - s * x + c * z })
  const [x0, x1, z0, z1] = bounds
  const corners = [world(x0, z0), world(x1, z0), world(x1, z1), world(x0, z1)]
  const footprint = spaceFootprint(building, room)
  if (!corners.every(p => pointInPolygon(p, footprint) || footprint.some((a, i) => pointOnSegment(p, a, footprint[(i + 1) % footprint.length])))) return
  const cap = Math.min(storey.clearHeightM, ...building.ceilingFinishes.filter(f => f.spaceRef === room.ref).map(f => f.elevationM - storey.elevationM - f.thicknessM))
  const profile = roomCeilingProfile(building, storey, room)
  const lines: Line[] = [], planes: Line[] = []
  for (const roof of building.roof.segments.filter(r => r.type === 'gable' && r.storeyRef === storey.ref && (!profile || r.ref === profile.roof.ref))) {
    const b = polygonBounds(roof.footprint), acrossX = roof.ridgeDirection === 'z', center = acrossX ? (b.minX + b.maxX) / 2 : (b.minZ + b.maxZ) / 2
    const t = Math.tan(roof.pitchDegrees * Math.PI / 180), ridge = roofSegmentRidgeElevation(roof) - storey.elevationM - (profile ? profile.verticalDropM - .015 : 0)
    for (const sign of [-1, 1]) planes.push([acrossX ? -sign * t : 0, acrossX ? 0 : -sign * t, ridge + sign * t * center])
    lines.push([1, 0, -b.minX], [1, 0, -b.maxX], [0, 1, -b.minZ], [0, 1, -b.maxZ], acrossX ? [1, 0, -center] : [0, 1, -center])
  }
  for (const [i, p] of planes.entries()) {
    lines.push([p[0], p[1], p[2] - cap])
    for (const q of planes.slice(i + 1)) lines.push([p[0] - q[0], p[1] - q[1], p[2] - q[2]])
  }
  let cells = [corners]
  for (const [a, b, d] of lines) {
    if (Math.abs(a) + Math.abs(b) < 1e-10) continue
    cells = cells.flatMap(poly => {
      const values = poly.map(p => a * p.x + b * p.z + d)
      if (Math.min(...values) >= -1e-8 || Math.max(...values) <= 1e-8) return [poly]
      return [-1, 1].map(sign => poly.flatMap((p, i) => {
        const q = poly[(i + 1) % poly.length], u = sign * values[i], v = sign * values[(i + 1) % poly.length]
        return [...(u >= -1e-9 ? [p] : []), ...(u * v < 0 ? [{ x: p.x + (q.x - p.x) * u / (u - v), z: p.z + (q.z - p.z) * u / (u - v) }] : [])]
      })).filter(poly => poly.length >= 3)
    })
  }
  const fitted = cells.map(poly => poly.map(p => {
    const dx = p.x - item.position.x, dz = p.z - item.position.z
    return [c * dx - s * dz, roomCeilingHeightAt(building, storey, room, p) - fit.gapM - (item.elevationM ?? 0), s * dx + c * dz] as CabinetPoint
  }))
  const heights = fitted.flatMap(poly => poly.map(p => p[1]))
  return { cells: fitted, minHeight: Math.min(...heights), maxHeight: Math.max(...heights) }
}
