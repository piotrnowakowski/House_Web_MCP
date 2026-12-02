import { pointInPolygon, pointOnPolygonBoundary, polygonCentroid, spaceFootprint } from '../domain/geometry'
import type { BuildingModel, InteriorFinish, Polygon2, StoreyModel } from '../domain/types'

const defaultFinish: InteriorFinish = { presetId: 'warm-white', color: '#F5F1E8', rotationDegrees: 0, tileM: 1 }

/** A roof lining above a slab opening belongs to the room below, independently of its flat ceiling. */
function voidCeilingRoom(building: BuildingModel, upper: StoreyModel, hole: Polygon2) {
  const centre = polygonCentroid(hole)
  return building.spaces.find(space => space.topBoundaryRef === upper.baseSlabRef
    && pointInPolygon(centre, spaceFootprint(building, space)))
}

export function voidCeilingFinish(building: BuildingModel, upper: StoreyModel, hole: Polygon2): InteriorFinish {
  const room = voidCeilingRoom(building, upper, hole)
  return room?.voidCeilingFinish ?? defaultFinish
}

/** A room may conceal the roof junction with the two planes of one existing gable. */
export function voidCeilingProfile(building: BuildingModel, upper: StoreyModel, hole: Polygon2) {
  const profile = voidCeilingRoom(building, upper, hole)?.voidCeilingProfile
  if (!profile) return undefined
  const roof = building.roof.segments.find(segment => segment.ref === profile.roofSegmentRef
    && segment.type === 'gable' && segment.storeyRef === upper.ref)
  // A removed or resized roof must not extrapolate a ceiling outside its roof volume.
  if (!roof || !hole.every(point => pointInPolygon(point, roof.footprint) || pointOnPolygonBoundary(point, roof.footprint))) return undefined
  return { roof, verticalDropM: profile.verticalDropM }
}
