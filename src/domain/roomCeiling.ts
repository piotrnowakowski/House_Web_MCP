import { atticClearanceAt } from './attic'
import { pointInPolygon, pointOnPolygonBoundary, polygonBounds, spaceFootprint } from './geometry'
import { roofSegmentRidgeElevation } from './roofs'
import type { BuildingModel, SpaceModel, StoreyModel, Vec2 } from './types'

/** A lining can continue one existing roof slope across an intersecting, higher roof. */
export function roomCeilingProfile(building: BuildingModel, storey: StoreyModel, room: SpaceModel) {
  const profile = room.ceilingProfile
  if (!profile) return undefined
  const roof = building.roof.segments.find(r => r.ref === profile.roofSegmentRef && r.type === 'gable' && r.storeyRef === storey.ref)
  if (!roof || !spaceFootprint(building, room).every(p => pointInPolygon(p, roof.footprint) || pointOnPolygonBoundary(p, roof.footprint))) return undefined
  return { roof, verticalDropM: profile.verticalDropM }
}

export function roomCeilingHeightAt(building: BuildingModel, storey: StoreyModel, room: SpaceModel, point: Vec2) {
  const cap = Math.min(storey.clearHeightM, ...building.ceilingFinishes.filter(f => f.spaceRef === room.ref).map(f => f.elevationM - storey.elevationM - f.thicknessM)) - .015
  const profile = roomCeilingProfile(building, storey, room)
  if (!profile) return Math.min(cap, (storey.kneeWallHeightM === undefined ? storey.clearHeightM : atticClearanceAt(building, storey, point)) - .015)
  const b = polygonBounds(profile.roof.footprint), acrossX = profile.roof.ridgeDirection === 'z'
  const across = acrossX ? point.x : point.z, centre = acrossX ? (b.minX + b.maxX) / 2 : (b.minZ + b.maxZ) / 2
  return Math.min(cap, roofSegmentRidgeElevation(profile.roof) - storey.elevationM - profile.verticalDropM - Math.abs(across - centre) * Math.tan(profile.roof.pitchDegrees * Math.PI / 180))
}
