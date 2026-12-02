import { placementWarnings } from './interiorPlacement'
import { transformedPoint } from './precisionEdits'
import { estimateDayPartTemperatures } from './climate'
import { applyInterior, availableInteriorHeight, InteriorItemSchema, itemFitsFloor } from './interior'
import { validateTextureChoice } from './textures'
import { gardenFixtureById, groundPlantingIds, groupedGardenFixtures, raisedBedSoilHeightM } from './gardenFixtures'
import { buildingFootprintsWorld, mergeAdjacentPolygons, pointInPolygon, pointOnSegment, polygonArea, polygonBounds, polygonSelfIntersects, rectangle, spaceFootprint, splitPolygonEdges, wallLength } from './geometry'
import { decomposeOrthogonalLFootprint, defaultRoofFinish, ridgeDirectionForFootprint, roofSegmentRidgeElevation, segmentContainsFootprint, supportingWallRefs } from './roofs'
import { gableWallsForBuilding } from './roofWings'
import { roofWindowLayout } from './roofWindows'
import { roofTerraceOutline } from './roofTerrace'
import { atticWallProfile, wallProfileHeightAt } from './attic'
import { sunMismatchIssues } from './sunlight'
import { buildingCrossesAgriculturalZone } from './zoning'
import { uStairHeadroom, uStairLayout } from './stairs'
import { roomDimensions } from './roomDimensions'
import { roomCeilingProfile } from './roomCeiling'
import type { BuildingModel, LandscapeZone, OpeningModel, Polygon2, ProjectCommand, ProjectIssue, ProjectMetrics, ProjectV2, RoofJunctionModel, RoofSegmentDefinition, RoofSegmentModel, SpaceBoundaryUse, StoreyModel, Vec2, WallModel } from './types'

export { polygonArea } from './geometry'
const clone = <T>(value: T): T => structuredClone(value)
const styleRoof: Record<BuildingModel['architecturalStyle'], Pick<BuildingModel['roof'], 'type' | 'pitchDegrees' | 'overhangM'>> = {
  classic: { type: 'gable', pitchDegrees: 32, overhangM: 0.55 },
  futuristic: { type: 'flat', pitchDegrees: 0, overhangM: 0.8 },
  barn: { type: 'gable', pitchDegrees: 45, overhangM: 0.3 },
}
const samePoint = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z) < 0.001
const slugRef = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const getBuilding = (project: ProjectV2, ref: string) => { const value = project.buildings.find((item) => item.ref === ref); if (!value) throw new Error(`Building not found: ${ref}`); return value }
const getStorey = (building: BuildingModel, ref: string) => { const value = building.storeys.find((item) => item.ref === ref); if (!value) throw new Error(`Storey not found: ${ref}`); return value }
const getWall = (building: BuildingModel, ref: string) => { const value = building.walls.find((item) => item.ref === ref); if (!value) throw new Error(`Wall not found: ${ref}`); return value }
const polygonsTouch = (first: Polygon2, second: Polygon2) => first.some((point) => second.some((start, index) => pointOnSegment(point, start, second[(index + 1) % second.length])))
  || second.some((point) => first.some((start, index) => pointOnSegment(point, start, first[(index + 1) % first.length])))
const footprintContains = (outer: Polygon2, inner: Polygon2) => inner.every((point) => pointInPolygon(point, outer) || outer.some((start, index) => pointOnSegment(point, start, outer[(index + 1) % outer.length])))
const footprintsEquivalent = (first: Polygon2, second: Polygon2) => Math.abs(polygonArea(first) - polygonArea(second)) < 0.02 && footprintContains(first, second) && footprintContains(second, first)
const rebuildRoofAdjacency = (building: BuildingModel) => {
  building.roof.segments.forEach((segment) => { segment.adjacentSegmentRefs = [] })
  building.roof.junctions.forEach((junction) => {
    const first = building.roof.segments.find((segment) => segment.ref === junction.segmentRefs[0])
    const second = building.roof.segments.find((segment) => segment.ref === junction.segmentRefs[1])
    if (!first || !second) return
    first.adjacentSegmentRefs.push(second.ref); second.adjacentSegmentRefs.push(first.ref)
  })
}
const createRoofSegment = (roof: BuildingModel['roof'], definition: RoofSegmentDefinition, source?: RoofSegmentModel): RoofSegmentModel => ({
  ref: definition.segmentRef,
  footprint: clone(definition.footprint),
  storeyRef: definition.storeyRef ?? source?.storeyRef,
  spaceRef: definition.spaceRef ?? source?.spaceRef,
  baseElevationM: definition.baseElevationM ?? source?.baseElevationM ?? roof.baseElevationM,
  type: definition.roofType ?? source?.type ?? roof.type,
  pitchDegrees: definition.pitchDegrees ?? source?.pitchDegrees ?? roof.pitchDegrees,
  overhangM: definition.overhangM ?? source?.overhangM ?? roof.overhangM,
  ridgeDirection: definition.ridgeDirection,
  finish: {
    material: definition.material ?? source?.finish.material ?? roof.finish.material,
    colorHex: (definition.colorHex ?? source?.finish.colorHex ?? roof.finish.colorHex).toUpperCase(),
  },
  adjacentSegmentRefs: [],
})
const replaceRoofJunctions = (building: BuildingModel, affectedRefs: Set<string>, junctions: RoofJunctionModel[]) => {
  const retained = building.roof.junctions.filter((junction) => !junction.segmentRefs.some((ref) => affectedRefs.has(ref)))
  const all = [...retained, ...clone(junctions)]
  const seen = new Set<string>()
  all.forEach((junction) => {
    if (seen.has(junction.ref)) throw new Error(`Roof junction reference already exists: ${junction.ref}`)
    seen.add(junction.ref)
    const [firstRef, secondRef] = junction.segmentRefs
    if (firstRef === secondRef) throw new Error(`Roof junction must connect two different segments: ${junction.ref}`)
    const first = building.roof.segments.find((segment) => segment.ref === firstRef); const second = building.roof.segments.find((segment) => segment.ref === secondRef)
    if (!first || !second) throw new Error(`Roof junction ${junction.ref} references a missing segment.`)
    if (!polygonsTouch(first.footprint, second.footprint)) throw new Error(`Roof junction ${junction.ref} connects segment footprints that do not meet.`)
  })
  building.roof.junctions = all; rebuildRoofAdjacency(building)
}

const findReusableWall = (building: BuildingModel, start: Vec2, end: Vec2, baseElevationM: number) => {
  const exact = building.walls.find((wall) => Math.abs(wall.baseElevationM - baseElevationM) < 0.001
    && ((samePoint(wall.start, start) && samePoint(wall.end, end)) || (samePoint(wall.start, end) && samePoint(wall.end, start))))
  if (exact) return exact
  const contained = building.walls.filter((wall) => Math.abs(wall.baseElevationM - baseElevationM) < 0.001
    && pointOnSegment(wall.start, start, end) && pointOnSegment(wall.end, start, end)).sort((a, b) => wallLength(b) - wallLength(a))[0]
  if (!contained) return undefined
  const oldStart = clone(contained.start); const oldEnd = clone(contained.end); const oldLength = wallLength(contained)
  const length = Math.hypot(end.x - start.x, end.z - start.z); const ux = (end.x - start.x) / length; const uz = (end.z - start.z) / length
  contained.openings.forEach((opening) => {
    const oldUx = (oldEnd.x - oldStart.x) / oldLength; const oldUz = (oldEnd.z - oldStart.z) / oldLength
    const center = { x: oldStart.x + oldUx * opening.offsetM, z: oldStart.z + oldUz * opening.offsetM }
    opening.offsetM = (center.x - start.x) * ux + (center.z - start.z) * uz
  })
  contained.start = clone(start); contained.end = clone(end)
  return contained
}

const buildBoundary = (building: BuildingModel, storey: StoreyModel, spaceRef: string, footprint: Polygon2): SpaceBoundaryUse[] => footprint.map((start, index) => {
  const end = footprint[(index + 1) % footprint.length]
  const existing = findReusableWall(building, start, end, storey.elevationM)
  if (existing) {
    if (!storey.wallRefs.includes(existing.ref)) storey.wallRefs.push(existing.ref)
    return { wallRef: existing.ref, direction: samePoint(existing.start, start) ? 1 : -1 }
  }
  const ref = `${spaceRef}/wall-${index + 1}`
  const wall: WallModel = { ref, start: clone(start), end: clone(end), thicknessM: 0.22, baseElevationM: storey.elevationM, heightM: storey.clearHeightM, openings: [], finish: { material: 'light-render', colorHex: '#E8E1D2' }, locked: false }
  building.walls.push(wall)
  storey.wallRefs.push(ref)
  return { wallRef: ref, direction: 1 }
})

const defaultBuilding = (ref: string, name: string, kind: BuildingModel['kind'], position: Vec2): BuildingModel => {
  const footprint = rectangle({ x: 0, z: 0 }, kind === 'garage' ? 6 : 8, kind === 'garage' ? 6.5 : 8)
  const slabRef = `${ref}/slab-ground`
  const roofRef = `${ref}/roof`
  const storey: StoreyModel = { ref: `${ref}/storey-ground`, name: 'Ground storey', level: 0, elevationM: 0.4, clearHeightM: 2.8, baseSlabRef: slabRef, topBoundaryRef: roofRef, wallRefs: [], spaceRefs: [`${ref}/space-main`], platformRefs: [], ceilingFinishRefs: [] }
  const building: BuildingModel = {
    ref, name, kind, architecturalStyle: 'classic', position, rotationDegrees: 0, storeys: [storey],
    slabs: [{ ref: slabRef, footprint, topElevationM: 0.4, thicknessM: 0.3, locked: false }], walls: [], spaces: [], platforms: [], ceilingFinishes: [],
    roof: {
      ref: roofRef, type: kind === 'garage' ? 'flat' : 'gable', baseElevationM: 3.2, pitchDegrees: kind === 'garage' ? 0 : 28, overhangM: 0.4, finish: clone(defaultRoofFinish),
      segments: [{ ref: `${roofRef}/segment-main`, footprint: clone(footprint), storeyRef: storey.ref, spaceRef: storey.spaceRefs[0], baseElevationM: 3.2, type: kind === 'garage' ? 'flat' : 'gable', pitchDegrees: kind === 'garage' ? 0 : 28, overhangM: 0.4, ridgeDirection: 'z', finish: clone(defaultRoofFinish), adjacentSegmentRefs: [] }],
      junctions: [],
    },
  }
  building.spaces.push({ ref: storey.spaceRefs[0], name: kind === 'garage' ? 'Parking' : 'Main space', usage: kind === 'garage' ? 'garage' : 'living', boundary: buildBoundary(building, storey, storey.spaceRefs[0], footprint), baseSlabRef: slabRef, topBoundaryRef: roofRef, locked: false })
  return building
}

const applySite = (project: ProjectV2, command: Extract<ProjectCommand, { type: 'site.update' }>) => {
  if (command.boundary) { project.site.boundary = clone(command.boundary); project.site.terrain.boundary = clone(command.boundary) }
  if (command.northDegrees !== undefined) project.site.northDegrees = command.northDegrees
  if (command.entrance) {
    const update = command.entrance
    const entrance = project.site.entrances.find((item) => item.ref === update.ref)
    if (!entrance) throw new Error(`Entrance not found: ${update.ref}`)
    if (Math.hypot(update.end.x - update.start.x, update.end.z - update.start.z) <= 0.5) throw new Error('Site entrance must have length greater than 0.5 m.')
    entrance.start = clone(update.start)
    entrance.end = clone(update.end)
  }
}

const applyBuilding = (project: ProjectV2, command: Extract<ProjectCommand, { type: 'building.update' }>) => {
  if (command.action === 'add') {
    if (project.buildings.some((item) => item.ref === command.buildingRef)) throw new Error(`Reference already exists: ${command.buildingRef}`)
    project.buildings.push(defaultBuilding(command.buildingRef, command.name ?? 'New building', command.kind ?? 'house', command.position ?? { x: 0, z: 0 }))
    return
  }
  if (command.action === 'remove') { project.buildings = project.buildings.filter((item) => item.ref !== command.buildingRef); return }
  const building = getBuilding(project, command.buildingRef)
  if (command.action === 'move') {
    const target = command.position ?? building.position
    const rotation = command.rotationDegrees ?? building.rotationDegrees
    if (![target.x, target.z, rotation].every(Number.isFinite)) throw new Error('Enter finite building coordinates and angle.')
    if (command.moveLinkedFeatures) {
      if (project.ref !== 'project/zielonki-v2' || building.ref !== 'house/main') throw new Error('This building has no linked site features.')
      const angle = rotation - building.rotationDegrees
      const transform = (p: Vec2) => transformedPoint(p, building.position, target, angle)
      const carport = project.buildings.find(b => b.ref === 'building/south-carport')
      if (carport) { carport.position = transform(carport.position); carport.rotationDegrees += angle }
      // These fixed local outlines follow their parent assembly, without unlocking their shape.
      for (const zone of project.landscape.zones.filter(z => ['zone/terrace', 'zone/path'].includes(z.ref))) zone.footprint = zone.footprint.map(transform)
      const driveway = project.landscape.zones.find(z => z.ref === 'zone/driveway')
      if (driveway?.footprint.length === 4) driveway.footprint = driveway.footprint.map((p, i) => i === 1 || i === 2 ? transform(p) : p)
    }
  }
  if (command.position) building.position = clone(command.position)
  if (command.rotationDegrees !== undefined) building.rotationDegrees = command.rotationDegrees
  if (command.architecturalStyle) {
    building.architecturalStyle = command.architecturalStyle
    Object.assign(building.roof, styleRoof[command.architecturalStyle])
    building.roof.segments.forEach((segment) => Object.assign(segment, styleRoof[command.architecturalStyle!]))
  }
}

const applyStorey = (project: ProjectV2, command: Extract<ProjectCommand, { type: 'storey.update' }>) => {
  const building = getBuilding(project, command.buildingRef)
  if (command.action === 'add') {
    if (building.storeys.some((item) => item.ref === command.storeyRef)) throw new Error(`Reference already exists: ${command.storeyRef}`)
    const previous = [...building.storeys].sort((a, b) => b.level - a.level)[0]
    const previousSlab = building.slabs.find((item) => item.ref === previous.baseSlabRef)!
    const footprint = clone(command.footprint ?? previousSlab.footprint)
    const slabRef = `${command.storeyRef}/base-slab`
    const elevationM = previous.elevationM + previous.clearHeightM
    building.slabs.push({ ref: slabRef, footprint, topElevationM: elevationM, thicknessM: 0.26, locked: false })
    previous.topBoundaryRef = slabRef
    building.spaces.filter((space) => previous.spaceRefs.includes(space.ref)).forEach((space) => { space.topBoundaryRef = slabRef })
    const storey: StoreyModel = { ref: command.storeyRef, name: command.name ?? `Storey ${previous.level + 1}`, level: previous.level + 1, elevationM, clearHeightM: command.clearHeightM ?? 2.9, baseSlabRef: slabRef, topBoundaryRef: building.roof.ref, wallRefs: [], spaceRefs: [`${command.storeyRef}/space-main`], platformRefs: [], ceilingFinishRefs: [] }
    building.storeys.push(storey)
    const spaceRef = storey.spaceRefs[0]
    building.spaces.push({ ref: spaceRef, name: 'Upper space', usage: 'flex', boundary: buildBoundary(building, storey, spaceRef, footprint), baseSlabRef: slabRef, topBoundaryRef: building.roof.ref, locked: false })
    building.roof.baseElevationM = elevationM + storey.clearHeightM
    building.roof.footprint = clone(footprint)
    building.roof.segments = [{ ...clone(building.roof.segments[0]), ref: `${building.roof.ref}/segment-main`, footprint: clone(footprint), storeyRef: storey.ref, spaceRef, baseElevationM: building.roof.baseElevationM, adjacentSegmentRefs: [] }]
    building.roof.junctions = []
    return
  }
  const storey = getStorey(building, command.storeyRef)
  if (command.action === 'extend-footprint') {
    const slab = building.slabs.find((item) => item.ref === storey.baseSlabRef)
    if (!slab) throw new Error(`Base slab not found: ${storey.baseSlabRef}`)
    if (slab.locked) throw new Error(`Slab is locked: ${slab.ref}`)
    if (!command.footprint && !command.extensionFootprint) throw new Error('A complete footprint or extensionFootprint is required.')
    const previousFootprint = clone(slab.footprint)
    const completeFootprint = clone(command.footprint ?? mergeAdjacentPolygons(previousFootprint, command.extensionFootprint!))
    if (command.extensionFootprint && command.footprint) {
      const expectedArea = polygonArea(slab.footprint) + polygonArea(command.extensionFootprint)
      if (Math.abs(polygonArea(completeFootprint) - expectedArea) > 0.02) throw new Error('Complete footprint area must equal the existing storey plus the non-overlapping extension.')
    }
    if (polygonArea(completeFootprint) <= polygonArea(slab.footprint) + 0.01) throw new Error('The new storey footprint must increase modeled floor area.')
    const inferredWings = command.extensionFootprint ? null : decomposeOrthogonalLFootprint(completeFootprint)
    const previousWingIndex = inferredWings?.findIndex((wing) => footprintsEquivalent(wing, previousFootprint)) ?? -1
    const inferredExtension = inferredWings && previousWingIndex >= 0 ? inferredWings[previousWingIndex === 0 ? 1 : 0] : undefined
    const extensionFootprint = command.extensionFootprint ?? inferredExtension
    let extensionSpaceRef: string | undefined
    if (extensionFootprint) {
      const spaceRef = command.spaceRef ?? `${storey.ref}/space-extension`
      extensionSpaceRef = spaceRef
      if (building.spaces.some((space) => space.ref === spaceRef)) throw new Error(`Reference already exists: ${spaceRef}`)
      const splitExtensionFootprint = splitPolygonEdges(extensionFootprint, previousFootprint)
      building.spaces.push({ ref: spaceRef, name: command.spaceName ?? 'Storey extension', usage: command.usage ?? 'flex', boundary: buildBoundary(building, storey, spaceRef, splitExtensionFootprint), baseSlabRef: slab.ref, topBoundaryRef: storey.topBoundaryRef, locked: false })
      storey.spaceRefs.push(spaceRef)
    } else {
      const primarySpace = building.spaces.find((space) => storey.spaceRefs.includes(space.ref) && !space.locked)
      const spaceRef = primarySpace?.ref ?? command.spaceRef ?? `${storey.ref}/space-main`
      if (primarySpace) primarySpace.boundary = buildBoundary(building, storey, primarySpace.ref, completeFootprint)
      else {
        building.spaces.push({ ref: spaceRef, name: command.spaceName ?? 'Extended storey', usage: command.usage ?? 'flex', boundary: buildBoundary(building, storey, spaceRef, completeFootprint), baseSlabRef: slab.ref, topBoundaryRef: storey.topBoundaryRef, locked: false })
        storey.spaceRefs.push(spaceRef)
      }
    }
    slab.footprint = completeFootprint
    if (storey.level === Math.max(...building.storeys.map((item) => item.level))) {
      building.roof.footprint = clone(completeFootprint)
      const eavesElevationM = storey.elevationM + storey.clearHeightM
      if (extensionFootprint) {
        const existing = building.roof.segments.find((segment) => segmentContainsFootprint(segment, extensionFootprint))
        if (existing) {
          existing.footprint = clone(extensionFootprint); existing.storeyRef = storey.ref; existing.spaceRef = extensionSpaceRef; existing.baseElevationM = eavesElevationM
        } else {
          const ref = `${building.roof.ref}/segment-${slugRef(extensionSpaceRef ?? storey.ref)}`
          const touchingSegments = building.roof.segments.filter((segment) => polygonsTouch(segment.footprint, extensionFootprint))
          building.roof.segments.push({ ref, footprint: clone(extensionFootprint), storeyRef: storey.ref, spaceRef: extensionSpaceRef, baseElevationM: eavesElevationM, type: building.roof.type, pitchDegrees: building.roof.pitchDegrees, overhangM: building.roof.overhangM, ridgeDirection: ridgeDirectionForFootprint(extensionFootprint), finish: clone(building.roof.finish), adjacentSegmentRefs: [] })
          touchingSegments.forEach((segment) => building.roof.junctions.push({ ref: `${building.roof.ref}/junction-${slugRef(segment.ref)}-${slugRef(ref)}`, type: 'valley', segmentRefs: [segment.ref, ref] }))
          rebuildRoofAdjacency(building)
        }
      } else if (building.roof.segments.length === 1) {
        Object.assign(building.roof.segments[0], { footprint: clone(completeFootprint), storeyRef: storey.ref, baseElevationM: eavesElevationM })
      }
      building.roof.baseElevationM = Math.max(...building.roof.segments.map((segment) => segment.baseElevationM))
    }
    const usedWallRefs = new Set(building.spaces.filter((space) => storey.spaceRefs.includes(space.ref)).flatMap((space) => space.boundary.map((use) => use.wallRef)))
    const obsoleteWallRefs = new Set(storey.wallRefs.filter((ref) => !usedWallRefs.has(ref)))
    storey.wallRefs = [...usedWallRefs]
    const otherStoreyWallRefs = new Set(building.storeys.filter((item) => item.ref !== storey.ref).flatMap((item) => item.wallRefs))
    building.walls = building.walls.filter((wall) => !obsoleteWallRefs.has(wall.ref) || otherStoreyWallRefs.has(wall.ref))
    return
  }
  if (command.action === 'remove') {
    const highest = Math.max(...building.storeys.map((item) => item.level))
    if (storey.level !== highest || building.storeys.length === 1) throw new Error('Only the highest non-ground storey can be removed.')
    const lower = building.storeys.find((item) => item.level === storey.level - 1)!
    lower.topBoundaryRef = building.roof.ref
    building.spaces.filter((space) => lower.spaceRefs.includes(space.ref)).forEach((space) => { space.topBoundaryRef = building.roof.ref })
    building.storeys = building.storeys.filter((item) => item.ref !== storey.ref)
    if (building.furniture) building.furniture = building.furniture.filter((item) => item.storeyRef !== storey.ref)
    if (building.stairs) building.stairs = building.stairs.filter((item) => item.fromStoreyRef !== storey.ref && item.toStoreyRef !== storey.ref)
    building.spaces = building.spaces.filter((item) => !storey.spaceRefs.includes(item.ref))
    building.walls = building.walls.filter((item) => !storey.wallRefs.includes(item.ref))
    building.slabs = building.slabs.filter((item) => item.ref !== storey.baseSlabRef)
    building.roof.baseElevationM = lower.elevationM + lower.clearHeightM
    const lowerSlab = building.slabs.find((slab) => slab.ref === lower.baseSlabRef)
    building.roof.footprint = clone(lowerSlab?.footprint ?? building.slabs[0].footprint)
    building.roof.segments = [{ ...clone(building.roof.segments[0]), ref: `${building.roof.ref}/segment-main`, footprint: clone(building.roof.footprint), storeyRef: lower.ref, spaceRef: lower.spaceRefs[0], baseElevationM: building.roof.baseElevationM, adjacentSegmentRefs: [] }]
    building.roof.junctions = []
    return
  }
  if (command.clearHeightM !== undefined) {
    const delta = command.clearHeightM - storey.clearHeightM
    storey.clearHeightM = command.clearHeightM
    building.walls.filter((wall) => storey.wallRefs.includes(wall.ref)).forEach((wall) => { wall.heightM = command.clearHeightM! })
    building.storeys.filter((item) => item.level > storey.level).forEach((item) => { item.elevationM += delta })
    building.slabs.filter((slab) => slab.topElevationM > storey.elevationM).forEach((slab) => { slab.topElevationM += delta })
    building.walls.filter((wall) => wall.baseElevationM > storey.elevationM).forEach((wall) => { wall.baseElevationM += delta })
    building.roof.baseElevationM += delta
    building.roof.segments.forEach((segment) => {
      const host = building.storeys.find((item) => item.ref === segment.storeyRef)
      if (host && host.level >= storey.level) segment.baseElevationM += delta
    })
  }
}

const applySpace = (project: ProjectV2, command: Extract<ProjectCommand, { type: 'space.update' }>) => {
  const building = getBuilding(project, command.buildingRef)
  const storey = getStorey(building, command.storeyRef)
  const index = building.spaces.findIndex((item) => item.ref === command.spaceRef)
  if (command.action === 'add') {
    if (index >= 0 || !command.footprint) throw new Error(index >= 0 ? `Reference already exists: ${command.spaceRef}` : 'A polygon footprint is required.')
    building.spaces.push({ ref: command.spaceRef, name: command.name ?? 'New space', usage: command.usage ?? 'flex', boundary: buildBoundary(building, storey, command.spaceRef, command.footprint), baseSlabRef: storey.baseSlabRef, topBoundaryRef: storey.topBoundaryRef, locked: false })
    storey.spaceRefs.push(command.spaceRef)
    return
  }
  if (index < 0) throw new Error(`Space not found: ${command.spaceRef}`)
  const space = building.spaces[index]
  if (space.locked) throw new Error(`${space.name} is locked.`)
  if (command.action === 'remove') { building.spaces.splice(index, 1); storey.spaceRefs = storey.spaceRefs.filter((ref) => ref !== space.ref); return }
  if (command.action === 'set-footprint' && command.footprint) space.boundary = buildBoundary(building, storey, space.ref, command.footprint)
  if (command.action === 'set-usage' && command.usage) space.usage = command.usage
  if (command.action === 'set-lowered-ceiling') {
    const ref = `${space.ref}/ceiling-finish`
    const existing = building.ceilingFinishes.find((item) => item.ref === ref)
    const elevationM = command.ceilingElevationM ?? storey.elevationM + storey.clearHeightM - 0.25
    if (existing) existing.elevationM = elevationM
    else { building.ceilingFinishes.push({ ref, spaceRef: space.ref, hostBoundaryRef: space.topBoundaryRef, elevationM, thicknessM: 0.08 }); storey.ceilingFinishRefs.push(ref) }
  }
}

const applyRoof = (project: ProjectV2, command: Extract<ProjectCommand, { type: 'roof.update' }>) => {
  const building = getBuilding(project, command.buildingRef); const roof = building.roof
  if (command.roofRef && command.roofRef !== roof.ref && !roof.segments.some((segment) => segment.ref === command.roofRef)) throw new Error(`Roof not found: ${command.roofRef}`)
  const segmentRef = command.segmentRef ?? (command.roofRef && command.roofRef !== roof.ref ? command.roofRef : undefined)
  const action = command.action ?? 'update'
  if (action === 'add-segment') {
    if (!segmentRef || !command.footprint || !command.ridgeDirection) throw new Error('add-segment requires segmentRef, footprint and ridgeDirection.')
    if (roof.segments.some((segment) => segment.ref === segmentRef)) throw new Error(`Reference already exists: ${segmentRef}`)
    const definition: RoofSegmentDefinition = {
      segmentRef, footprint: command.footprint, ridgeDirection: command.ridgeDirection, storeyRef: command.storeyRef, spaceRef: command.spaceRef,
      roofType: command.roofType, pitchDegrees: command.pitchDegrees, overhangM: command.overhangM, baseElevationM: command.baseElevationM ?? command.targetEavesElevationM,
      material: command.material, colorHex: command.colorHex,
    }
    roof.segments.push(createRoofSegment(roof, definition))
    replaceRoofJunctions(building, new Set([segmentRef]), command.junctions ?? [])
    roof.baseElevationM = Math.max(...roof.segments.map((segment) => segment.baseElevationM))
    return
  }
  if (action === 'split-segment') {
    const source = roof.segments.find((segment) => segment.ref === segmentRef)
    if (!source || !command.segments || command.segments.length < 2) throw new Error('split-segment requires an existing segmentRef and at least two replacement segments.')
    if (!command.junctions?.length) throw new Error('split-segment requires at least one declared valley or intersection junction.')
    const childRefs = command.segments.map((segment) => segment.segmentRef)
    if (new Set(childRefs).size !== childRefs.length) throw new Error('Split segment references must be unique.')
    const conflicts = roof.segments.filter((segment) => segment.ref !== source.ref && childRefs.includes(segment.ref))
    if (conflicts.length) throw new Error(`Reference already exists: ${conflicts[0].ref}`)
    const splitArea = command.segments.reduce((sum, segment) => sum + polygonArea(segment.footprint), 0)
    if (Math.abs(splitArea - polygonArea(source.footprint)) > 0.02) throw new Error('Split footprints must cover the complete source segment without overlap or missing area.')
    if (command.segments.some((segment) => segment.footprint.some((point) => !pointInPolygon(point, source.footprint) && !source.footprint.some((start, index) => pointOnSegment(point, start, source.footprint[(index + 1) % source.footprint.length]))))) {
      throw new Error('Every split footprint must remain within the source segment footprint.')
    }
    roof.segments = [...roof.segments.filter((segment) => segment.ref !== source.ref), ...command.segments.map((definition) => createRoofSegment(roof, definition, source))]
    const affectedRefs = new Set([source.ref, ...childRefs])
    replaceRoofJunctions(building, affectedRefs, command.junctions ?? [])
    roof.baseElevationM = Math.max(...roof.segments.map((segment) => segment.baseElevationM))
    return
  }
  const targets = segmentRef ? roof.segments.filter((segment) => segment.ref === segmentRef) : roof.segments
  if (!targets.length) throw new Error(`Roof segment not found: ${segmentRef}`)
  const alignment = command.alignToSegmentRef ? roof.segments.find((segment) => segment.ref === command.alignToSegmentRef) : undefined
  if (command.alignToSegmentRef && !alignment) throw new Error(`Alignment roof segment not found: ${command.alignToSegmentRef}`)
  if (alignment && targets.some((segment) => segment.ref === alignment.ref)) throw new Error('A roof segment cannot align to itself.')
  if (command.colorHex && !/^#[0-9a-fA-F]{6}$/.test(command.colorHex)) throw new Error('Roof color must be a six-digit hex value such as #2D3435.')
  const synchronization = command.synchronization ?? 'roof-only'

  targets.forEach((segment) => {
    const nextType = command.roofType ?? segment.type; const nextPitch = command.pitchDegrees ?? segment.pitchDegrees
    const projected = { ...segment, type: nextType, pitchDegrees: nextPitch }
    let nextBase = segment.baseElevationM
    if (alignment) nextBase = (command.alignEdge ?? 'eaves') === 'ridge' ? roofSegmentRidgeElevation(alignment) - (roofSegmentRidgeElevation(projected) - projected.baseElevationM) : alignment.baseElevationM
    else if (command.targetEavesElevationM !== undefined) nextBase = command.targetEavesElevationM
    else if (command.baseElevationM !== undefined) nextBase = command.baseElevationM
    else if (command.verticalDeltaM !== undefined) nextBase += command.verticalDeltaM

    if (Math.abs(nextBase - segment.baseElevationM) > 0.0001 && synchronization === 'storey-height') {
      if (!segment.storeyRef) throw new Error(`Roof segment has no associated storey: ${segment.ref}`)
      const storey = getStorey(building, segment.storeyRef); const clearHeightM = nextBase - storey.elevationM
      if (clearHeightM < 2) throw new Error('Synchronized storey clear height cannot be below 2 m.')
      applyStorey(project, { type: 'storey.update', action: 'set-height', buildingRef: building.ref, storeyRef: storey.ref, clearHeightM })
    } else if (Math.abs(nextBase - segment.baseElevationM) > 0.0001 && synchronization === 'roof-and-supporting-walls') {
      const refs = supportingWallRefs(building, segment)
      if (!refs.length) throw new Error(`No supporting walls were resolved for roof segment: ${segment.ref}`)
      refs.forEach((ref) => { const wall = getWall(building, ref); const heightM = nextBase - wall.baseElevationM; if (heightM <= 0) throw new Error(`Roof elevation would overlap supporting wall: ${ref}`); wall.heightM = heightM })
    }

    segment.type = nextType; segment.pitchDegrees = nextPitch
    if (command.overhangM !== undefined) segment.overhangM = command.overhangM
    if (command.footprint) segment.footprint = clone(command.footprint)
    if (command.ridgeDirection) segment.ridgeDirection = command.ridgeDirection
    if (command.storeyRef) segment.storeyRef = command.storeyRef
    if (command.spaceRef) segment.spaceRef = command.spaceRef
    segment.baseElevationM = nextBase
    if (command.material) segment.finish.material = command.material
    if (command.colorHex) segment.finish.colorHex = command.colorHex.toUpperCase()
  })
  if (command.junctions) replaceRoofJunctions(building, new Set(targets.map((segment) => segment.ref)), command.junctions)
  roof.baseElevationM = Math.max(...roof.segments.map((segment) => segment.baseElevationM))
  if (!segmentRef) {
    if (command.roofType) roof.type = command.roofType
    if (command.pitchDegrees !== undefined) roof.pitchDegrees = command.pitchDegrees
    if (command.overhangM !== undefined) roof.overhangM = command.overhangM
    if (command.material) roof.finish.material = command.material
    if (command.colorHex) roof.finish.colorHex = command.colorHex.toUpperCase()
  }
}

const applyCommandMutable = (project: ProjectV2, command: ProjectCommand) => {
  if (command.type === 'interior.update') { applyInterior(getBuilding(project, command.buildingRef), command); return }
  if (command.type === 'site.update') applySite(project, command)
  else if (command.type === 'terrain.update') project.site.terrain.elevationPoints = clone(command.elevationPoints)
  else if (command.type === 'building.update') applyBuilding(project, command)
  else if (command.type === 'storey.update') applyStorey(project, command)
  else if (command.type === 'space.update') applySpace(project, command)
  else if (command.type === 'slab.update') {
    const building = getBuilding(project, command.buildingRef)
    const slab = building.slabs.find((item) => item.ref === command.slabRef)
    if (!slab) throw new Error(`Slab not found: ${command.slabRef}`)
    if (command.footprint) slab.footprint = clone(command.footprint)
    if (command.thicknessM !== undefined) slab.thicknessM = command.thicknessM
    if (command.topElevationM !== undefined) {
      const previousTop = slab.topElevationM; const delta = command.topElevationM - previousTop
      const hostedStorey = building.storeys.find((storey) => storey.baseSlabRef === slab.ref)
      const lowerStorey = building.storeys.find((storey) => storey.topBoundaryRef === slab.ref)
      slab.topElevationM = command.topElevationM
      if (lowerStorey) lowerStorey.clearHeightM = command.topElevationM - lowerStorey.elevationM
      if (hostedStorey && Math.abs(delta) > 0.0001) {
        const affected = building.storeys.filter((storey) => storey.level >= hostedStorey.level)
        affected.forEach((storey) => { storey.elevationM += delta })
        const wallRefs = new Set(affected.flatMap((storey) => storey.wallRefs)); building.walls.filter((wall) => wallRefs.has(wall.ref)).forEach((wall) => { wall.baseElevationM += delta })
        building.slabs.filter((candidate) => candidate.ref !== slab.ref && candidate.topElevationM > previousTop).forEach((candidate) => { candidate.topElevationM += delta })
        const spaceRefs = new Set(affected.flatMap((storey) => storey.spaceRefs)); building.platforms.filter((platform) => spaceRefs.has(platform.spaceRef)).forEach((platform) => { platform.elevationM += delta })
        building.ceilingFinishes.filter((finish) => spaceRefs.has(finish.spaceRef)).forEach((finish) => { finish.elevationM += delta })
        building.roof.baseElevationM += delta
        building.roof.segments.forEach((segment) => { if (affected.some((storey) => storey.ref === segment.storeyRef)) segment.baseElevationM += delta })
      }
    }
  } else if (command.type === 'wall.update') {
    const wall = getWall(getBuilding(project, command.buildingRef), command.wallRef)
    if (wall.locked) throw new Error(`Wall is locked: ${wall.ref}`)
    if (command.start) wall.start = clone(command.start); if (command.end) wall.end = clone(command.end)
    if (command.thicknessM !== undefined) wall.thicknessM = command.thicknessM
    if (command.heightM !== undefined) wall.heightM = command.heightM
  } else if (command.type === 'wall.finish') {
    const building = getBuilding(project, command.buildingRef)
    const wall = building.walls.find((item) => item.ref === command.wallRef)
    if (!/^#[0-9a-fA-F]{6}$/.test(command.colorHex)) throw new Error('Wall color must be a six-digit hex value such as #242927.')
    if (command.textureId !== undefined) validateTextureChoice('wall', command.textureId)
    const finish = { material: command.material, colorHex: command.colorHex.toUpperCase(), ...(command.textureId !== undefined ? { textureId: command.textureId } : {}) }
    if (wall) {
      if (wall.locked) throw new Error(`Wall is locked: ${wall.ref}`)
      wall.finish = finish
    } else {
      const gable = gableWallsForBuilding(building).find((item) => item.ref === command.wallRef)
      if (!gable) throw new Error(`Wall not found: ${command.wallRef}`)
      const segment = building.roof.segments.find((item) => item.ref === gable.segmentRef)!
      segment.gableWallFinishes = { ...segment.gableWallFinishes, [gable.side]: finish }
    }
  } else if (command.type === 'opening.update') {
    const wall = getWall(getBuilding(project, command.buildingRef), command.wallRef)
    const index = wall.openings.findIndex((item) => item.ref === command.openingRef)
    if (command.action === 'add') {
      if (index >= 0) throw new Error(`Reference already exists: ${command.openingRef}`)
      wall.openings.push({ ref: command.openingRef, kind: command.kind ?? 'window', wallRef: wall.ref, offsetM: command.offsetM ?? wallLength(wall) / 2, widthM: command.widthM ?? 1.2, heightM: command.heightM ?? 1.2, sillM: command.sillM ?? 0.9 })
    } else if (command.action === 'remove') wall.openings = wall.openings.filter((item) => item.ref !== command.openingRef)
    else {
      if (index < 0) throw new Error(`Opening not found: ${command.openingRef}`)
      const opening = wall.openings[index]
      if (command.offsetM !== undefined) opening.offsetM = command.offsetM; if (command.widthM !== undefined) opening.widthM = command.widthM
      if (command.heightM !== undefined) opening.heightM = command.heightM; if (command.sillM !== undefined) opening.sillM = command.sillM
    }
  } else if (command.type === 'roof.update') applyRoof(project, command)
  else if (command.type === 'platform.update') {
    const building = getBuilding(project, command.buildingRef); const storey = getStorey(building, command.storeyRef)
    if (command.action === 'add') { if (!command.footprint) throw new Error('Platform footprint is required.'); building.platforms.push({ ref: command.platformRef, spaceRef: command.spaceRef, footprint: clone(command.footprint), elevationM: command.elevationM ?? storey.elevationM + 2.2, thicknessM: command.thicknessM ?? 0.18 }); storey.platformRefs.push(command.platformRef) }
    else if (command.action === 'remove') { building.platforms = building.platforms.filter((item) => item.ref !== command.platformRef); storey.platformRefs = storey.platformRefs.filter((ref) => ref !== command.platformRef) }
    else { const platform = building.platforms.find((item) => item.ref === command.platformRef); if (!platform) throw new Error(`Platform not found: ${command.platformRef}`); if (command.footprint) platform.footprint = clone(command.footprint); if (command.elevationM !== undefined) platform.elevationM = command.elevationM }
  } else if (command.type === 'landscape.update') {
    const index = project.landscape.zones.findIndex((item) => item.ref === command.zoneRef)
    if (command.action === 'add') { if (!command.footprint) throw new Error('Landscape polygon is required.'); if (command.textureId !== undefined) validateTextureChoice('ground', command.textureId); project.landscape.zones.push({ ref: command.zoneRef, name: command.name ?? 'Landscape zone', kind: command.kind ?? 'lawn', footprint: clone(command.footprint), locked: false, ...(command.textureId !== undefined ? { textureId: command.textureId } : {}) }) }
    else if (command.action === 'remove') project.landscape.zones = project.landscape.zones.filter((item) => item.ref !== command.zoneRef)
    else {
      if (index < 0) throw new Error(`Landscape zone not found: ${command.zoneRef}`); const zone = project.landscape.zones[index]; if (zone.locked) throw new Error(`${zone.name} is locked.`)
      if (command.action === 'set-surface') { if (command.textureId === undefined) throw new Error('textureId is required to set a zone surface; use an id from list_textures or "none".'); validateTextureChoice('ground', command.textureId); zone.textureId = command.textureId }
      if (command.footprint) zone.footprint = clone(command.footprint); if (command.delta) zone.footprint = zone.footprint.map((point) => ({ x: point.x + command.delta!.x, z: point.z + command.delta!.z }))
    }
  } else if (command.type === 'plant.update') {
    if (command.action === 'set-height' && command.matureHeightM === undefined) throw new Error('Plant height is required.')
    if (command.matureHeightM !== undefined && (!Number.isFinite(command.matureHeightM) || command.matureHeightM <= 0)) throw new Error('Plant height must be a positive finite number.')
    if (command.matureHeightM !== undefined && command.action !== 'add' && command.action !== 'set-height') throw new Error('Plant height is only supported for add or set-height.')
    const index = project.landscape.plants.findIndex((item) => item.ref === command.plantRef)
    if (command.action === 'add') { if (!command.position) throw new Error('Plant position is required.'); project.landscape.plants.push({ ref: command.plantRef, name: command.name ?? 'Plant', species: command.species ?? 'Unspecified', kind: command.kind ?? 'shrub', position: clone(command.position), matureHeightM: command.matureHeightM ?? 1.5, canopyM: 1.2, sunNeed: 'sun', waterNeed: 0.7, hardinessMinC: -20, leafMonths: [4,5,6,7,8,9,10], bloomMonths: [], locked: false }) }
    else {
      if (index < 0) throw new Error(`Plant not found: ${command.plantRef}`)
      const plant = project.landscape.plants[index]
      if (command.action === 'unlock') plant.locked = false
      else {
        if (plant.locked) throw new Error(`${plant.name} is locked. Unlock it before changing it.`)
        if (command.action === 'remove') project.landscape.plants.splice(index, 1)
        else if (command.action === 'set-height') plant.matureHeightM = command.matureHeightM!
        else { if (!command.position) throw new Error('Plant position is required.'); plant.position = clone(command.position) }
      }
    }
  } else if (command.type === 'planting-area.update') {
    const existingRefs = new Set(project.landscape.plants.map((plant) => plant.ref))
    const duplicate = command.plants.find((plant, index) => existingRefs.has(plant.ref) || command.plants.findIndex((candidate) => candidate.ref === plant.ref) !== index)
    if (duplicate) throw new Error(`Reference already exists: ${duplicate.ref}`)
    project.landscape.plants.push(...clone(command.plants))
  } else if (command.type === 'garden-fixture.update') {
    const index = project.landscape.fixtures.findIndex((item) => item.ref === command.fixtureRef)
    if (command.action === 'add') {
      if (index >= 0) throw new Error(`Reference already exists: ${command.fixtureRef}`)
      if (!command.catalogId || !command.position) throw new Error('Fixture catalogId and position are required.')
      const definition = gardenFixtureById(command.catalogId)
      project.landscape.fixtures.push({ ref: command.fixtureRef, catalogId: command.catalogId, name: command.name ?? definition.name, position: clone(command.position), rotationDegrees: command.rotationDegrees ?? 0, locked: false })
    } else {
      if (index < 0) throw new Error(`Garden fixture not found: ${command.fixtureRef}`)
      const fixture = project.landscape.fixtures[index]
      if (fixture.locked) throw new Error(`${fixture.name} is locked.`)
      if (command.action === 'remove') project.landscape.fixtures.splice(index, 1)
      else {
        const grouped = groupedGardenFixtures(project.landscape.fixtures, fixture)
        const locked = grouped.find((item) => item.locked)
        if (locked) throw new Error(`${locked.name} is locked.`)
        if (command.action === 'move') {
          if (!command.position) throw new Error('Fixture position is required.')
          const delta = { x: command.position.x - fixture.position.x, z: command.position.z - fixture.position.z }
          grouped.forEach((item) => { item.position = { x: item.position.x + delta.x, z: item.position.z + delta.z } })
        } else {
          if (command.rotationDegrees === undefined) throw new Error('Fixture rotation is required.')
          const rotationDegrees = command.rotationDegrees
          grouped.forEach((item) => { item.rotationDegrees = rotationDegrees })
        }
      }
    }
  } else if (command.type === 'climate.update') {
    const month = project.climateProfile.months.find((item) => item.month === command.month); if (!month) throw new Error(`Month not found: ${command.month}`); Object.assign(month, command.values)
    if (!command.values.temperatureByDayPartC && (command.values.meanMinC !== undefined || command.values.meanMaxC !== undefined)) month.temperatureByDayPartC = estimateDayPartTemperatures(month.meanMinC, month.meanMaxC)
  }
}

export const applyCommand = (source: ProjectV2, command: ProjectCommand): ProjectV2 => {
  const project = clone(source); applyCommandMutable(project, command); project.updatedAt = new Date().toISOString(); return project
}
export const applyCommands = (source: ProjectV2, commands: ProjectCommand[]) => commands.reduce(applyCommand, source)

const allRefs = (building: BuildingModel) => [building.ref, building.roof.ref, ...building.roof.segments.map((item) => item.ref), ...building.roof.segments.flatMap(s => (s.windows ?? []).map(w => w.ref)), ...building.storeys.map((item) => item.ref), ...building.slabs.map((item) => item.ref), ...building.walls.map((item) => item.ref), ...building.spaces.map((item) => item.ref), ...building.platforms.map((item) => item.ref), ...building.ceilingFinishes.map((item) => item.ref), ...building.walls.flatMap((wall) => wall.openings.map((item) => item.ref))]

export const validateProject = (project: ProjectV2): ProjectIssue[] => {
  const issues: ProjectIssue[] = []
  const constructionParcels = project.site.parcels.filter((parcel) => parcel.landRole !== 'agricultural')
  if (polygonSelfIntersects(project.site.boundary)) issues.push({ severity: 'error', code: 'site.self-intersection', message: 'Site boundary self-intersects.', subjectRef: 'site' })
  project.buildings.forEach((building) => {
    if (buildingCrossesAgriculturalZone(project, building)) issues.push({ severity: 'warning', code: 'building.zoning', message: `${building.name} overlaps an agricultural zone shown in this project's planning map; review its placement.`, subjectRef: building.ref })
    const refs = [...allRefs(building), ...(building.furniture ?? []).map((item) => item.ref), ...(building.stairs ?? []).map((item) => item.ref)]; const duplicates = refs.filter((ref, index) => refs.indexOf(ref) !== index)
    if (duplicates.length) issues.push({ severity: 'error', code: 'ref.duplicate', message: `Duplicate reference: ${duplicates[0]}`, subjectRef: duplicates[0] })
    for (const stairs of building.stairs ?? []) {
      const lower = building.storeys.find((s) => s.ref === stairs.fromStoreyRef); const upper = building.storeys.find((s) => s.ref === stairs.toStoreyRef)
      if (!lower || !upper || upper.elevationM <= lower.elevationM) issues.push({ severity: 'error', code: 'stairs.connection', message: 'Stairs must connect an existing lower floor to an upper floor.', subjectRef: stairs.ref })
      if (stairs.uTurn && lower && upper) {
        const riser = (upper.elevationM - lower.elevationM) / stairs.steps
        const layout = uStairLayout(stairs, upper.elevationM - lower.elevationM)
        if (!layout || riser <= 0 || riser > .19 || stairs.widthM - .04 < .8 || stairs.uTurn.landingDepthM - .04 < .8 || 2 * riser + layout.tread < .6 || 2 * riser + layout.tread > .65) issues.push({ severity: 'error', code: 'stairs.dimensions', message: 'U stairs need at least two risers per flight, equal riser/going dimensions, at least 0.80 m clear width/landing, risers up to 0.19 m and 2h+s between 0.60 and 0.65 m.', subjectRef: stairs.ref })
        if (uStairHeadroom(building, stairs) < 2) issues.push({ severity: 'error', code: 'stairs.headroom', message: 'Keep at least 2.00 m model clearance above the stair walking surfaces; adjust the slab opening or roof clearance.', subjectRef: stairs.ref })
      }
    }
    for (const slab of building.slabs) for (const hole of slab.holes ?? []) {
      if (polygonSelfIntersects(hole) || polygonArea(hole) < 0.01 || hole.some((p) => !pointInPolygon(p, slab.footprint))) issues.push({ severity: 'error', code: 'slab.opening', message: 'A stair opening must stay within its floor slab.', subjectRef: slab.ref })
    }
    for (const item of building.furniture ?? []) {
      const host = building.storeys.find((floor) => floor.ref === item.storeyRef)
      const slab = building.slabs.find((floor) => floor.ref === host?.baseSlabRef)
      if (!InteriorItemSchema.safeParse(item).success || !host || !slab || item.heightM + (item.elevationM ?? 0) > availableInteriorHeight(item, building, host) || !itemFitsFloor(item, slab.footprint, slab.holes)) issues.push({ severity: 'error', code: 'interior.invalid', message: `${item.name} must fit on an existing floor with valid dimensions.`, subjectRef: item.ref })
      if (host) for (const warning of placementWarnings(item, building, host)) issues.push({ severity: 'warning', code: `interior.${warning.kind}`, message: `${item.name}: ${warning.message}`, subjectRef: item.ref })
    }
    building.storeys.forEach((storey) => {
      const base = building.slabs.find((slab) => slab.ref === storey.baseSlabRef)
      if (!base) issues.push({ severity: 'error', code: 'storey.base-slab', message: `${storey.name} has no base slab.`, subjectRef: storey.ref })
      storey.wallRefs.forEach((ref) => { if (!building.walls.some((wall) => wall.ref === ref)) issues.push({ severity: 'error', code: 'storey.wall', message: `${storey.name} references a missing wall.`, subjectRef: ref }) })
      storey.spaceRefs.forEach((ref) => { if (!building.spaces.some((space) => space.ref === ref)) issues.push({ severity: 'error', code: 'storey.space', message: `${storey.name} references a missing space.`, subjectRef: ref }) })
      const upper = building.storeys.find((item) => item.level === storey.level + 1)
      if (upper && storey.topBoundaryRef !== upper.baseSlabRef) issues.push({ severity: 'error', code: 'slab.shared-boundary', message: `${storey.name} ceiling must be the upper storey floor slab.`, subjectRef: storey.ref })
    })
    building.spaces.forEach((space) => {
      if (space.ceilingProfile) {
        const storey = building.storeys.find(s => s.spaceRefs.includes(space.ref))
        try {
          if (!storey || !roomCeilingProfile(building, storey, space)) issues.push({ severity: 'error', code: 'space.ceiling-roof', message: `${space.name} ceiling must fit beneath its selected gable roof.`, subjectRef: space.ref })
        } catch { issues.push({ severity: 'error', code: 'space.ceiling-roof', message: `${space.name} ceiling boundary is invalid.`, subjectRef: space.ref }) }
      }
      if (space.voidCeilingProfile) {
        const roof = building.roof.segments.find(segment => segment.ref === space.voidCeilingProfile!.roofSegmentRef)
        const upper = building.storeys.find(storey => storey.baseSlabRef === space.topBoundaryRef)
        if (!roof || roof.type !== 'gable' || !upper || roof.storeyRef !== upper.ref) issues.push({ severity: 'error', code: 'space.void-ceiling-roof', message: `${space.name} ceiling profile must reference a gable roof above its opening.`, subjectRef: space.ref })
      }
      try { const footprint = spaceFootprint(building, space); if (polygonArea(footprint) < 1 || polygonSelfIntersects(footprint)) issues.push({ severity: 'error', code: 'space.polygon', message: `${space.name} has an invalid polygon.`, subjectRef: space.ref }) }
      catch (error) { issues.push({ severity: 'error', code: 'space.wall', message: error instanceof Error ? error.message : 'Space boundary is invalid.', subjectRef: space.ref }) }
    })
    building.walls.forEach((wall) => wall.openings.forEach((opening: OpeningModel) => {
      if (opening.offsetM - opening.widthM / 2 < 0 || opening.offsetM + opening.widthM / 2 > wallLength(wall)) issues.push({ severity: 'error', code: 'opening.bounds', message: `${opening.ref} exceeds its host wall.`, subjectRef: opening.ref })
      if (opening.sillM + opening.heightM > wall.heightM) issues.push({ severity: 'error', code: 'opening.height', message: `${opening.ref} exceeds wall height.`, subjectRef: opening.ref })
      const profile = atticWallProfile(building, wall)
      if (profile) {
        const left = opening.offsetM - opening.widthM / 2, right = opening.offsetM + opening.widthM / 2
        const points = profile.filter((p) => p.x > left && p.x < right)
        for (const x of [left, right]) points.push({ x, z: wallProfileHeightAt(profile, x) })
        if (points.some((p) => p.z + 0.001 < opening.sillM + opening.heightM)) issues.push({ severity: 'error', code: 'opening.roof', message: `${opening.ref} exceeds the sloping roof.`, subjectRef: opening.ref })
      }
    }))
    if (!building.roof.segments.length) issues.push({ severity: 'error', code: 'roof.segments', message: `${building.name} must have at least one semantic roof segment.`, subjectRef: building.roof.ref })
    building.roof.segments.forEach((segment) => {
      for (const window of segment.windows ?? []) if (!roofWindowLayout(segment, window).fits) issues.push({ severity: 'error', code: 'roof.window', message: `${window.ref} must fit within one gable slope.`, subjectRef: window.ref })
      const storey = segment.storeyRef ? building.storeys.find((item) => item.ref === segment.storeyRef) : undefined
      if (segment.storeyRef && !storey) issues.push({ severity: 'error', code: 'roof.storey', message: `${segment.ref} references a missing supporting storey.`, subjectRef: segment.ref })
      if (segment.spaceRef && !building.spaces.some((space) => space.ref === segment.spaceRef)) issues.push({ severity: 'error', code: 'roof.space', message: `${segment.ref} references a missing supporting space.`, subjectRef: segment.ref })
      if (!/^#[0-9a-fA-F]{6}$/.test(segment.finish.colorHex)) issues.push({ severity: 'error', code: 'roof.finish', message: `${segment.ref} has an invalid finish colour.`, subjectRef: segment.ref })
      const supportRefs = supportingWallRefs(building, segment)
      if (segment.terrace) {
        try {
          const outline = roofTerraceOutline(building, segment)
          const openEdges = segment.terrace.openEdgeIndices ?? [segment.terrace.openEdgeIndex]
          if (segment.type !== 'flat' || openEdges.some((index) => index >= outline.length)) throw new Error('Terrace guards require valid edges on a flat roof.')
        } catch (error) {
          issues.push({ severity: 'error', code: 'roof.terrace', message: error instanceof Error ? error.message : 'Invalid connected terrace.', subjectRef: segment.ref })
        }
      }
      if (segment.canopy) {
        const canopy = segment.canopy
        if (canopy.slats) {
          const bounds = polygonBounds(segment.footprint)
          const rectangleArea = (bounds.maxX - bounds.minX) * (bounds.maxZ - bounds.minZ)
          if (segment.terrace || canopy.slats.widthM >= canopy.slats.spacingM || Math.abs(polygonArea(segment.footprint) - rectangleArea) > 0.001) {
            issues.push({ severity: 'error', code: 'roof.pergola', message: `${segment.ref} requires an axis-aligned rectangular footprint, gaps between slats and no roof terrace.`, subjectRef: segment.ref })
          }
        }
        const postFits = canopy.posts.every((post) => [-1, 1].every((x) => [-1, 1].every((z) =>
          pointInPolygon({ x: post.x + x * canopy.postWidthM / 2, z: post.z + z * canopy.postWidthM / 2 }, segment.footprint))))
        if (segment.type !== 'flat' || segment.baseElevationM + 0.24 - canopy.fasciaHeightM <= canopy.postBaseElevationM || segment.baseElevationM <= canopy.postBaseElevationM || !postFits || canopy.fasciaEdgeIndices.some((index) => index >= segment.footprint.length)) {
          issues.push({ severity: 'error', code: 'roof.canopy', message: `${segment.ref} requires a flat roof, positive clearance and posts/edges within its footprint.`, subjectRef: segment.ref })
        }
      }
      const attic = segment.type === 'gable' && storey?.kneeWallHeightM !== undefined
      if (attic && Math.abs(segment.baseElevationM - storey.elevationM - storey.kneeWallHeightM!) > 0.001) issues.push({ severity: 'error', code: 'roof.knee-wall', message: `${segment.ref} does not meet its knee wall height.`, subjectRef: segment.ref })
      if (storey && !attic && !supportRefs.length) {
        const supportTop = storey.elevationM + storey.clearHeightM
        if (segment.baseElevationM < supportTop - 0.02) issues.push({ severity: 'error', code: 'roof.support-overlap', message: `${segment.ref} is below the top of its supporting storey.`, subjectRef: segment.ref })
        if (segment.baseElevationM > supportTop + 0.02) issues.push({ severity: 'error', code: 'roof.support-gap', message: `${segment.ref} leaves a gap above its supporting storey.`, subjectRef: segment.ref })
      }
      if (!attic) supportRefs.forEach((ref) => {
        const wall = building.walls.find((item) => item.ref === ref); if (!wall) return
        const wallTop = wall.baseElevationM + wall.heightM
        if (segment.baseElevationM < wallTop - 0.02) issues.push({ severity: 'error', code: 'roof.wall-overlap', message: `${segment.ref} overlaps supporting wall ${ref}.`, subjectRef: segment.ref })
        if (segment.baseElevationM > wallTop + 0.02) issues.push({ severity: 'error', code: 'roof.wall-gap', message: `${segment.ref} is separated from supporting wall ${ref}.`, subjectRef: segment.ref })
      })
      segment.adjacentSegmentRefs.forEach((ref) => {
        const adjacent = building.roof.segments.find((item) => item.ref === ref)
        if (!adjacent) issues.push({ severity: 'error', code: 'roof.junction-ref', message: `${segment.ref} references missing adjacent segment ${ref}.`, subjectRef: segment.ref })
        else {
          if (!adjacent.adjacentSegmentRefs.includes(segment.ref)) issues.push({ severity: 'error', code: 'roof.junction-reciprocal', message: `${segment.ref} and ${ref} must declare the same roof junction.`, subjectRef: segment.ref })
          const touches = segment.footprint.some((point) => adjacent.footprint.some((start, index) => pointOnSegment(point, start, adjacent.footprint[(index + 1) % adjacent.footprint.length])))
            || adjacent.footprint.some((point) => segment.footprint.some((start, index) => pointOnSegment(point, start, segment.footprint[(index + 1) % segment.footprint.length])))
          if (!touches) issues.push({ severity: 'error', code: 'roof.junction-geometry', message: `${segment.ref} and ${ref} declare a junction but their footprints do not meet.`, subjectRef: segment.ref })
        }
      })
    })
    const junctionRefs = new Set<string>()
    building.roof.junctions.forEach((junction) => {
      if (junctionRefs.has(junction.ref)) issues.push({ severity: 'error', code: 'roof.junction-duplicate', message: `Duplicate roof junction reference: ${junction.ref}.`, subjectRef: junction.ref })
      junctionRefs.add(junction.ref)
      const first = building.roof.segments.find((segment) => segment.ref === junction.segmentRefs[0]); const second = building.roof.segments.find((segment) => segment.ref === junction.segmentRefs[1])
      if (!first || !second) issues.push({ severity: 'error', code: 'roof.junction-ref', message: `${junction.ref} references a missing roof segment.`, subjectRef: junction.ref })
      else if (!polygonsTouch(first.footprint, second.footprint)) issues.push({ severity: 'error', code: 'roof.junction-geometry', message: `${junction.ref} connects roof segment footprints that do not meet.`, subjectRef: junction.ref })
    })
    const footprint = buildingFootprintsWorld(building).flat()
    if (!footprint.every((point) => constructionParcels.some((parcel) => pointInPolygon(point, parcel.boundary)))) {
      const conceptInsideSite = building.designStatus === 'concept' && footprint.every((point) => pointInPolygon(point, project.site.boundary))
      issues.push({ severity: conceptInsideSite ? 'warning' : 'error', code: 'building.site', message: `${building.name} is outside the construction parcels.${conceptInsideSite ? ' Concept only; this placement is not approved for construction.' : ''}`, subjectRef: building.ref })
    }
  })
  project.landscape.zones.forEach((zone: LandscapeZone) => {
    if (polygonArea(zone.footprint) < 0.01 || polygonSelfIntersects(zone.footprint)) issues.push({ severity: 'error', code: 'landscape.polygon', message: `${zone.name} has an invalid polygon.`, subjectRef: zone.ref })
    if (!zone.footprint.every((point) => pointInPolygon(point, project.site.boundary))) issues.push({ severity: 'error', code: 'landscape.site', message: `${zone.name} extends outside the site.`, subjectRef: zone.ref })
  })
  const hostRefs = new Set(['site/terrain', ...project.landscape.zones.map((zone) => zone.ref), ...project.buildings.flatMap((building) => [building.roof.ref, ...building.roof.segments.map((segment) => segment.ref), ...building.slabs.map((slab) => slab.ref), ...building.walls.map((wall) => wall.ref), ...building.platforms.map((platform) => platform.ref)])])
  project.landscape.plants.forEach((plant) => {
    if (plant.placementRole !== 'context' && !pointInPolygon(plant.position, project.site.boundary)) issues.push({ severity: 'error', code: 'plant.site', message: `${plant.name} is outside the site.`, subjectRef: plant.ref })
    if (plant.attachment && !hostRefs.has(plant.attachment.hostRef)) issues.push({ severity: 'error', code: 'plant.support', message: `${plant.name} has an unknown support surface.`, subjectRef: plant.ref })
  })
  project.landscape.fixtures.forEach((fixture) => {
    const definition = gardenFixtureById(fixture.catalogId); const radians = -fixture.rotationDegrees * Math.PI / 180; const c = Math.cos(radians); const s = Math.sin(radians)
    const corners = [[-definition.widthM / 2, -definition.depthM / 2], [definition.widthM / 2, -definition.depthM / 2], [definition.widthM / 2, definition.depthM / 2], [-definition.widthM / 2, definition.depthM / 2]]
      .map(([x, z]) => ({ x: fixture.position.x + x * c + z * s, z: fixture.position.z - x * s + z * c }))
    if (!corners.every((corner) => project.site.parcels.some((parcel) => pointInPolygon(corner, parcel.boundary)))) issues.push({ severity: 'error', code: 'fixture.site', message: `${fixture.name} extends outside the owned parcels.`, subjectRef: fixture.ref })
  })
  const raisedBeds = project.landscape.fixtures.filter((fixture) => raisedBedSoilHeightM[fixture.catalogId] !== undefined)
  project.landscape.fixtures.filter((fixture) => gardenFixtureById(fixture.catalogId).category === 'crop' && !groundPlantingIds.includes(fixture.catalogId)).forEach((fixture) => {
    if (!raisedBeds.some((bed) => Math.hypot(bed.position.x - fixture.position.x, bed.position.z - fixture.position.z) < 0.15)) issues.push({ severity: 'error', code: 'fixture.crop-host', message: `${fixture.name} must remain colocated with a raised bed.`, subjectRef: fixture.ref })
  })
  issues.push(...sunMismatchIssues(project))
  if (project.site.knowledgeBase.geotechnical.documentationNeed) issues.push({ severity: 'warning', code: 'site.geotechnical-review', message: project.site.knowledgeBase.geotechnical.documentationNeed, subjectRef: 'site' })
  return issues
}

export const calculateMetrics = (project: ProjectV2): ProjectMetrics => {
  const slabArea = (building: BuildingModel) => building.storeys.reduce((area, storey) => {
    const slab = building.slabs.find((slab) => slab.ref === storey.baseSlabRef)
    return area + (slab ? polygonArea(slab.footprint) - (slab.holes ?? []).reduce((sum, hole) => sum + polygonArea(hole), 0) : 0)
  }, 0)
  const floorArea = (building: BuildingModel) => building.storeys.reduce((area, storey) => area + storey.spaceRefs.reduce((storeyArea, spaceRef) => {
    const space = building.spaces.find((candidate) => candidate.ref === spaceRef)
    return storeyArea + (space ? roomDimensions(building, space).area : 0)
  }, 0), 0)
  const homeAreaM2 = project.buildings.filter((building) => building.kind === 'house').reduce((sum, building) => sum + floorArea(building), 0)
  const garageAreaM2 = project.buildings.filter((building) => building.kind === 'garage').reduce((sum, building) => sum + slabArea(building), 0)
  const landscapeAreaM2 = project.landscape.zones.reduce((sum, zone) => sum + polygonArea(zone.footprint), 0)
  const green = new Set(['lawn', 'bed', 'rain-garden', 'vegetable'])
  return { homeAreaM2, garageAreaM2, landscapeAreaM2, greenAreaM2: project.landscape.zones.filter((zone) => green.has(zone.kind)).reduce((sum, zone) => sum + polygonArea(zone.footprint), 0), spaceCount: project.buildings.reduce((sum, building) => sum + building.spaces.length, 0), plantCount: project.landscape.plants.length, fixtureCount: project.landscape.fixtures.length, annualWaterBalanceMm: project.climateProfile.months.reduce((sum, month) => sum + month.precipitationMm + project.climateProfile.irrigationMm - month.et0Mm, 0) }
}
