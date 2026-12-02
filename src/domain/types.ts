export type Vec2 = { x: number; z: number }
export type Vec3 = { x: number; y: number; z: number }
export type Polygon2 = Vec2[]
export type TransformMode = 'translate' | 'scale' | 'rotate'
export type ViewerMode = 'edit' | 'measure-length' | 'measure-area' | 'measure-height' | 'plan'
export type HeightMeasureKind = 'auto' | 'object-height' | 'ground-to-eaves' | 'ground-to-ridge' | 'clear-height' | 'opening-height' | 'terrain-clearance'
export type RoofType = 'flat' | 'gable' | 'hip'
export type RoofMaterial = 'standing-seam-metal' | 'tile' | 'slate' | 'membrane'
export type BuildingKind = 'house' | 'garage'
export type ArchitecturalStyle = 'classic' | 'futuristic' | 'barn'
export type GardenZoneKind = 'lawn' | 'terrace' | 'path' | 'driveway' | 'bed' | 'rain-garden' | 'vegetable'
export type PlantKind = 'tree' | 'hedge' | 'shrub' | 'perennial' | 'grass' | 'crop' | 'wetland'
export type GardenFixtureCatalogId = 'raised-bed-2x1' | 'tomato-row' | 'potato-row' | 'cucumber-trellis' | 'greenhouse' | 'round-fire-lounge' | 'outdoor-dining-set' | 'garden-lounge-set' | 'slatted-bench' | 'sun-lounger' | 'cantilever-parasol' | 'jacuzzi' | 'outdoor-kitchen' | 'recycling-bins' | 'round-hot-tub' | 'garden-sauna' | 'pizza-oven' | 'kitchen-pergola' | 'kitchen-spa-canopy' | 'kitchen-spa-retractable' | 'pizza-oven-tall-flue' | 'compact-kitchen-spa' | 'outdoor-kitchen-l' | 'solar-table-20' | 'solar-table-10' | 'biological-treatment-study' | 'infiltration-study' | 'larch-bed-long' | 'larch-bed-square' | 'leafy-greens' | 'flower-mix' | 'flower-clump' | 'hydrangea' | 'timber-fence' | 'festoon-lights' | 'sunken-fire-lounge' | 'water-butt' | 'tomato-bed'

export type ClimateDayPart = 'night' | 'morning' | 'day' | 'evening'
export type TemperatureByDayPartC = Record<ClimateDayPart, number>
export interface ClimateMonth { month: number; meanMinC: number; meanMaxC: number; temperatureByDayPartC: TemperatureByDayPartC; precipitationMm: number; sunshineHours: number; et0Mm: number; frostDays: number; windKph: number }
export interface ClimateProfile {
  ref: string; name: string; latitude: number; longitude: number; timezone: string; provenance: string
  soil: { texture: 'sandy' | 'loam' | 'clay'; ph: number | null; drainage: 'fast' | 'balanced' | 'slow' }
  irrigationMm: number; months: ClimateMonth[]
}

export type ParcelLandRole = 'construction' | 'agricultural' | 'mixed'
export type GeometryConfidence = 'surveyed' | 'derived' | 'context-only'
export interface LandUseZone { ref: string; code: string; landRole: 'construction' | 'agricultural'; boundary: Polygon2; sourceRef: string; geometryConfidence: GeometryConfidence }
export interface PlotParcelModel { ref: string; cadastralNumber: string; landRole: ParcelLandRole; officialAreaM2: number; boundary: Polygon2; geometryConfidence: GeometryConfidence; landUseZones?: LandUseZone[] }
export interface SiteEntranceModel { ref: string; name: string; start: Vec2; end: Vec2; connectsTo: 'public-road'; geometryConfidence: 'user-marked' | 'surveyed'; gate?: { heightM: number; colorHex: string } }
/** Endpoints follow the enclosure counterclockwise in x/z; the fence thickness lies inside. */
export interface SiteFenceModel { ref: string; name: string; start: Vec2; end: Vec2; material: 'concrete' | 'panel'; heightM: number; colorHex: string }
export interface TerrainModel { boundary: Polygon2; elevationPoints: Array<Vec2 & { elevation: number }> }
/** Source-data shape used by the bundled Zielonki evidence module before it is nested into SiteModel. */
export interface PlotModel { boundary: Polygon2; northDegrees: number; elevationPoints: TerrainModel['elevationPoints']; parcels: PlotParcelModel[]; entrances: SiteEntranceModel[] }
export interface KnowledgeSource { ref: string; title: string; date: string; kind: 'planning-document' | 'survey-map' | 'subdivision-map' | 'working-measurement' | 'geotechnical-report' | 'specialist-email' | 'climate-dataset' | 'horticultural-guidance' | 'user-direction'; authority: 'official' | 'professional' | 'working' | 'user-provided'; summary: string; url?: string }
export interface SiteMeasurement { ref: string; label: string; value: number; unit: 'm' | 'm2' | 'percent'; sourceRef: string; confidence: 'official' | 'professional' | 'derived' | 'conceptual' }
export interface SoilInterval { fromM: number; toM: number; material: string; condition: string }
export interface BoreholeKnowledge { ref: string; label: string; position: Vec2; positionConfidence: 'map-derived' | 'surveyed'; depthM: number; groundwaterDepthM: number; intervals: SoilInterval[] }
export type PlantingGuideCategory = 'structure' | 'ornamental' | 'vegetable' | 'fruit-shrub' | 'fruit-tree'
export interface PlantRecommendation { ref: string; commonName: string; botanicalName: string; kind: PlantKind; category: PlantingGuideCategory; priority: 'best-fit' | 'conditional'; preferredMoisture: 'wet' | 'moist' | 'balanced' | 'dry'; sunNeed: 'shade' | 'partial' | 'sun'; minHardinessC: number; placement: string; siteFit: string; caution: string; plantingWindow?: string; harvestWindow?: string; sourceRefs: string[] }
export interface SoilAnalysisFinding { ref: string; label: string; observed: string; plantingImplication: string; confidence: 'documented' | 'inferred' | 'unknown'; sourceRefs: string[] }
export interface PlantingSoilAnalysis { summary: string; findings: SoilAnalysisFinding[]; testsNeeded: Array<{ test: string; reason: string }>; preparation: string[] }
export interface SiteKnowledgeBase {
  datasetVersion: string; locality: string; addressContext: string; cadastralDistrict: string; coordinateSystem: string; heightSystem: string
  sourceCadOrigin: { easting: number; northing: number }; sources: KnowledgeSource[]; measurements: SiteMeasurement[]
  terrain: { datumElevationM: number; observedRangeM: [number, number]; fallDirection: string; conceptualGradientPercent: number }
  geotechnical: { investigationDate: string; boreholes: BoreholeKnowledge[]; weakBearingToApproxM: number; groundwaterRangeM: [number, number]; foundationConcept: string; documentationNeed: string; reportClassification: string; constraints: string[] }
  planting: { strategy: string[]; soilAnalysis: PlantingSoilAnalysis; recommendations: PlantRecommendation[]; exclusions: string[] }
  designRules: Array<{ rule: string; basis: string; sourceRef: string }>; caveats: string[]
}
/** Surrounding context, excluded from the owner's editable buildings and project metrics. */
export interface NeighborBuilding {
  ref: string; name: string; footprint: Polygon2; groundElevationM: number
  eavesHeightM: number; ridgeHeightM: number; ridgeDirectionDegrees: number
  roofType: 'gable' | 'hip' | 'flat'; footprintSource: string; footprintConfidence: 'map-derived' | 'approximate'
  heightConfidence: 'estimated'; sourceDate: string
}
export interface SiteModel { boundary: Polygon2; northDegrees: number; terrain: TerrainModel; parcels: PlotParcelModel[]; entrances: SiteEntranceModel[]; fences?: SiteFenceModel[]; knowledgeBase: SiteKnowledgeBase; neighbors?: NeighborBuilding[] }

export interface OpeningModel { concealed?: { faceOffsetM: number; startFillerM?: number; endFillerM?: number }; finish?: InteriorFinish; ref: string; kind: 'door' | 'window'; glazed?: boolean; mullionFractions?: number[]; wallRef: string; offsetM: number; widthM: number; heightM: number; sillM: number; hinge?: 'left' | 'right'; swing?: 'in' | 'out' }
export interface InteriorFinish { presetId: string; color: string; rotationDegrees: number; tileM: number }
export interface WallFaceFinish extends InteriorFinish { spanM?: [number, number]; baseExtensionM?: number; followRoof?: boolean }
export type WallMaterial = 'charred-timber' | 'natural-timber' | 'light-render' | 'brick' | 'metal-panel'
/** `textureId` picks a scan from the texture library; omit for the material default, `none` for a flat colour. */
export interface WallFinish { material: WallMaterial; colorHex: string; textureId?: string }
export interface WallModel { groupRef?: string; ref: string; start: Vec2; end: Vec2; thicknessM: number; baseElevationM: number; heightM: number; openings: OpeningModel[]; finish?: WallFinish; faceFinishes?: { left?: WallFaceFinish; right?: WallFaceFinish }; locked: boolean }
export interface SpaceBoundaryUse { wallRef: string; direction: 1 | -1 }
export interface SpaceModel { ref: string; name: string; usage: string; boundary: SpaceBoundaryUse[]; baseSlabRef: string; topBoundaryRef: string; floorFinish?: InteriorFinish; ceilingFinish?: InteriorFinish; ceilingProfile?: { roofSegmentRef: string; verticalDropM: number }; voidCeilingFinish?: InteriorFinish; voidCeilingProfile?: { roofSegmentRef: string; verticalDropM: number }; locked: boolean }
export interface SlabModel { ref: string; footprint: Polygon2; holes?: Polygon2[]; topElevationM: number; thicknessM: number; edgeColorHex?: string; locked: boolean }
export interface CeilingFinishModel { ref: string; spaceRef: string; hostBoundaryRef: string; elevationM: number; thicknessM: number }
export interface PlatformModel { ref: string; spaceRef: string; footprint: Polygon2; elevationM: number; thicknessM: number }
export interface StoreyModel { ref: string; name: string; level: number; elevationM: number; clearHeightM: number; kneeWallHeightM?: number; baseSlabRef: string; topBoundaryRef: string; wallRefs: string[]; spaceRefs: string[]; platformRefs: string[]; ceilingFinishRefs: string[] }
export interface RoofFinish { material: RoofMaterial; colorHex: string }
export type RoofJunctionType = 'valley' | 'intersection'
export interface RoofJunctionModel { ref: string; type: RoofJunctionType; segmentRefs: [string, string] }
export interface RoofSegmentModel {
  /** Roof-light dimensions on the slope; position is in building-local plan coordinates. */
  windows?: Array<{ ref: string; position: Vec2; widthM: number; lengthM: number }>
  ref: string; footprint: Polygon2; storeyRef?: string; spaceRef?: string; baseElevationM: number; type: RoofType; pitchDegrees: number; overhangM: number
  ridgeDirection: 'x' | 'z'; finish: RoofFinish; adjacentSegmentRefs: string[]; gableWallFinishes?: Partial<Record<'min' | 'max', WallFinish>>
  /** Fractions across the gable, with a vertical inset below the roof slopes. */
  gableGlazing?: Partial<Record<'min' | 'max', { from: number; to: number; roofInsetM: number; hostOpeningRefs?: string[]; shape?: 'roof-following' | 'triangle'; continuousWithHost?: boolean; transomElevationsM?: number[] }>>
  /** Recessed facade below a roof extension, measured inward from the gable end. */
  /** On a flush roof footprint, the distance from the exterior face to the glazing host wall axis. */
  flushGableWallInsetM?: number
  gableRecess?: Partial<Record<'min' | 'max', { depthM: number; baseElevationM: number; soffitColorHex: string; sideColorHex?: string; sideExteriorColorHex?: string }>>
  gableFrame?: { widthM: number; depthM: number; colorHex: string }
  /** Glass guard and optional fascia around connected flat decks. Open edge indices refer to their merged perimeter. */
  terrace?: { railingHeightM: number; openEdgeIndex: number; frameColorHex: string; connectedSegmentRefs?: string[]; openEdgeIndices?: number[]; fasciaHeightM?: number }
  /** Ground-floor canopy details; elevations and post positions use building-local coordinates. */
  canopy?: { fasciaHeightM: number; fasciaEdgeIndices: number[]; frameColorHex?: string; soffitColorHex: string; postWidthM: number; postBaseElevationM: number; posts: Vec2[]; slats?: { direction: 'x' | 'z'; spacingM: number; widthM: number } }
}
export interface RoofModel {
  ref: string; type: RoofType; baseElevationM: number; pitchDegrees: number; overhangM: number; footprint?: Polygon2
  finish: RoofFinish; segments: RoofSegmentModel[]; junctions: RoofJunctionModel[]
}
export interface BuildingModel {
  stairCabinetVariants?: Partial<Record<StairVariant, InteriorItem[]>>
  /** A visual study may be saved outside construction land; planning issues remain visible. */
  designStatus?: 'concept'
  interiorSource?: { id: string; notes: string[] }
  furniture?: InteriorItem[]
  stairs?: StairModel[]
  ref: string; name: string; kind: BuildingKind; architecturalStyle: ArchitecturalStyle; garageMode?: 'integrated' | 'attached'
  position: Vec2; rotationDegrees: number; storeys: StoreyModel[]; slabs: SlabModel[]; walls: WallModel[]; spaces: SpaceModel[]
  platforms: PlatformModel[]; ceilingFinishes: CeilingFinishModel[]; roof: RoofModel
}

export interface StairModel {
  ref: string; fromStoreyRef: string; toStoreyRef: string; start: Vec2; runM: number; widthM: number; steps: number
  /** runM is the lower flight's horizontal going; steps counts all risers. Omitted lowerSteps means equal flights. */
  uTurn?: { landingDepthM: number; gapM: number; lowerSteps?: number; entrySide?: 'min-z' | 'max-z'; winders?: { count: 4; innerExtensionM: number; walkingGoingM: number } }
  finish?: { treadColor: string; closedRisers: boolean; railing: 'metal' | 'glass' }
}
export type StairVariant = 'open-9-9' | 'open-12-6' | 'classic-9-9' | 'winder-19-28'
export type InteriorCatalogId = 'fireplace' | 'oak-platform-bed' | 'oak-nightstand' | 'wool-rug' | 'brass-sconce' | 'oak-side-table' | 'boucle-chair' | 'corner-sofa' | 'tv-unit' | 'bar-stool' | 'sofa' | 'armchair' | 'coffee-table' | 'dining-table' | 'bed' | 'wardrobe' | 'thermal-buffer' | 'desk' | 'kitchen-counter' | 'kitchen-island' | 'fridge' | 'cooker' | 'sink' | 'bathtub' | 'compact-freestanding-bathtub' | 'bathroom-step-cabinet' | 'shower' | 'toilet' | 'vanity' | 'washer' | 'car' | 'camper'
export interface InteriorItem { ref: string; catalogId: InteriorCatalogId; storeyRef: string; name: string; position: Vec2; widthM: number; depthM: number; heightM: number; rotationDegrees: number; color: string; productId?: string; variantId?: string; elevationM?: number; groupRef?: string; locked?: boolean; cabinetry?: 'tall' | 'oven-tower' | 'under-stair' | 'base' | 'sink' | 'sink-insert' | 'island' | 'hob'; cabinetBackHeightM?: number; cabinetFrontHeightM?: number; seatingOverhangM?: number; seatingWidthM?: number; seatingOffsetM?: number; sofaModuleDepthM?: number; ceilingFit?: { spaceRef: string; gapM: number; doorHeightM: number } }
export type InteriorCommand = { type: 'interior.update'; buildingRef: string; storeyRef: string } & (
  { action: 'stairs'; layout: StairVariant; cabinet: boolean } |
  { action: 'put'; item: InteriorItem } | { action: 'remove'; itemRef: string } |
  { action: 'room'; spaceRef: string; name: string; usage?: string; widthM?: number; depthM?: number } |
  { action: 'lock'; itemRefs: string[]; locked: boolean } |
  { action: 'split'; spaceRef: string; start: Vec2; end: Vec2; partitionRef: string; newSpaceRef: string; name: string; thicknessM: number } |
  { action: 'merge'; wallRef: string } |
  { action: 'wall-group'; wallRefs: string[]; groupRef: string | null } |
  { action: 'walls-move'; wallRefs: string[]; delta: Vec2 } |
  { action: 'wall'; wallRef: string; start: Vec2; end: Vec2; thicknessM?: number; heightM?: number } |
  { action: 'opening'; wallRef: string; opening: OpeningModel } |
  { action: 'opening-remove'; wallRef: string; openingRef: string } |
  { action: 'finish'; targetRef: string; surface: 'floor' | 'ceiling' | 'left' | 'right'; finish: InteriorFinish }
)

/** `textureId` picks a ground scan from the texture library; omit for the kind default, `none` for a flat colour. */
export interface LandscapeZone { ref: string; name: string; kind: GardenZoneKind; footprint: Polygon2; locked: boolean; textureId?: string; colorHex?: string }
export interface SurfaceAttachment { hostRef: string; hostFace: 'top' | 'bottom' | 'inside' | 'outside' | 'terrain'; localPosition: Vec3; rotationDegrees: number }
export interface PlantModel { ref: string; name: string; species: string; kind: PlantKind; position: Vec2; matureHeightM: number; canopyM: number; sunNeed: 'shade' | 'partial' | 'sun'; waterNeed: number; hardinessMinC: number; leafMonths: number[]; bloomMonths: number[]; locked: boolean; attachment?: SurfaceAttachment; crownShape?: 'rounded' | 'conical'; placementRole?: 'site' | 'context'; surveyHandle?: string; trunkDiameterM?: number }
export interface GardenFixtureModel { ref: string; catalogId: GardenFixtureCatalogId; name: string; position: Vec2; rotationDegrees: number; locked: boolean }
export interface LandscapeModel { zones: LandscapeZone[]; plants: PlantModel[]; fixtures: GardenFixtureModel[]; fixtureCatalogVersion: number; orchardCatalogVersion: number }

export interface ProjectV2 { schemaVersion: 2; ref: string; name: string; units: 'metric'; revision: number; updatedAt: string; site: SiteModel; buildings: BuildingModel[]; landscape: LandscapeModel; climateProfile: ClimateProfile }
export type IssueSeverity = 'error' | 'warning' | 'note'
export interface ProjectIssue { severity: IssueSeverity; code: string; message: string; subjectRef?: string }
export interface ProjectMetrics { homeAreaM2: number; garageAreaM2: number; landscapeAreaM2: number; greenAreaM2: number; spaceCount: number; plantCount: number; fixtureCount: number; annualWaterBalanceMm: number }

export type SiteUpdateCommand = { type: 'site.update'; boundary?: Polygon2; northDegrees?: number; entrance?: { ref: string; start: Vec2; end: Vec2 } }
export type TerrainUpdateCommand = { type: 'terrain.update'; elevationPoints: TerrainModel['elevationPoints'] }
export type BuildingUpdateCommand = { type: 'building.update'; action: 'add' | 'remove' | 'move' | 'set-style'; buildingRef: string; name?: string; kind?: BuildingKind; architecturalStyle?: ArchitecturalStyle; position?: Vec2; rotationDegrees?: number; moveLinkedFeatures?: boolean }
export type StoreyUpdateCommand = {
  type: 'storey.update'; action: 'add' | 'remove' | 'set-height' | 'extend-footprint'; buildingRef: string; storeyRef: string
  name?: string; clearHeightM?: number; footprint?: Polygon2; extensionFootprint?: Polygon2; spaceRef?: string; spaceName?: string; usage?: string
}
export type SlabUpdateCommand = { type: 'slab.update'; action: 'set-footprint' | 'set-thickness' | 'set-elevation'; buildingRef: string; slabRef: string; footprint?: Polygon2; thicknessM?: number; topElevationM?: number }
export type SpaceUpdateCommand = { type: 'space.update'; action: 'add' | 'remove' | 'set-footprint' | 'set-usage' | 'set-lowered-ceiling'; buildingRef: string; storeyRef: string; spaceRef: string; name?: string; usage?: string; footprint?: Polygon2; ceilingElevationM?: number }
export type WallUpdateCommand = { type: 'wall.update'; action: 'move' | 'set-thickness' | 'set-height'; buildingRef: string; wallRef: string; start?: Vec2; end?: Vec2; thicknessM?: number; heightM?: number }
export type WallFinishUpdateCommand = { type: 'wall.finish'; buildingRef: string; wallRef: string; material: WallMaterial; colorHex: string; textureId?: string }
export type OpeningUpdateCommand = { type: 'opening.update'; action: 'add' | 'remove' | 'resize' | 'move'; buildingRef: string; wallRef: string; openingRef: string; kind?: OpeningModel['kind']; offsetM?: number; widthM?: number; heightM?: number; sillM?: number }
export interface RoofSegmentDefinition {
  segmentRef: string; footprint: Polygon2; ridgeDirection: 'x' | 'z'; storeyRef?: string; spaceRef?: string
  roofType?: RoofType; pitchDegrees?: number; overhangM?: number; baseElevationM?: number; material?: RoofMaterial; colorHex?: string
}
export type RoofUpdateCommand = {
  type: 'roof.update'; action?: 'update' | 'add-segment' | 'split-segment'; buildingRef: string; roofRef?: string; segmentRef?: string
  footprint?: Polygon2; ridgeDirection?: 'x' | 'z'; storeyRef?: string; spaceRef?: string; segments?: RoofSegmentDefinition[]; junctions?: RoofJunctionModel[]
  roofType?: RoofType; pitchDegrees?: number; overhangM?: number
  baseElevationM?: number; targetEavesElevationM?: number; verticalDeltaM?: number; material?: RoofMaterial; colorHex?: string
  synchronization?: 'roof-only' | 'roof-and-supporting-walls' | 'storey-height'; alignToSegmentRef?: string; alignEdge?: 'eaves' | 'ridge'
}
export type PlatformUpdateCommand = { type: 'platform.update'; action: 'add' | 'remove' | 'resize'; buildingRef: string; storeyRef: string; spaceRef: string; platformRef: string; footprint?: Polygon2; elevationM?: number; thicknessM?: number }
export type LandscapeUpdateCommand = { type: 'landscape.update'; action: 'add' | 'remove' | 'set-footprint' | 'move' | 'set-surface'; zoneRef: string; name?: string; kind?: GardenZoneKind; footprint?: Polygon2; delta?: Vec2; textureId?: string }
export type PlantUpdateCommand = { type: 'plant.update'; action: 'add' | 'remove' | 'move' | 'unlock' | 'set-height'; plantRef: string; name?: string; species?: string; kind?: PlantKind; position?: Vec2; matureHeightM?: number }
export interface PlantingAreaMetadata {
  plantingRef: string; mode: 'boundary' | 'line' | 'polygon'; sourceRefs: string[]; totalLengthM?: number; areaM2?: number
  spacingM: number; rowCount: number; inwardOffsetM: number; cornerTreatment: 'include' | 'distribute' | 'skip'
}
export type PlantingAreaUpdateCommand = { type: 'planting-area.update'; metadata: PlantingAreaMetadata; plants: PlantModel[] }
export type GardenFixtureUpdateCommand = { type: 'garden-fixture.update'; action: 'add' | 'remove' | 'move' | 'rotate'; fixtureRef: string; catalogId?: GardenFixtureCatalogId; name?: string; position?: Vec2; rotationDegrees?: number }
export type ClimateUpdateCommand = { type: 'climate.update'; month: number; values: Partial<Omit<ClimateMonth, 'month'>> }
export type ProjectCommand = InteriorCommand | SiteUpdateCommand | TerrainUpdateCommand | BuildingUpdateCommand | StoreyUpdateCommand | SlabUpdateCommand | SpaceUpdateCommand | WallUpdateCommand | WallFinishUpdateCommand | OpeningUpdateCommand | RoofUpdateCommand | PlatformUpdateCommand | LandscapeUpdateCommand | PlantUpdateCommand | PlantingAreaUpdateCommand | GardenFixtureUpdateCommand | ClimateUpdateCommand

export interface VariantModel { ref: string; label: string; baseRevision: number; createdAt: string; commands: ProjectCommand[]; project: ProjectV2; issues: ProjectIssue[]; metrics: ProjectMetrics }
export type ProposalStatus = 'pending' | 'approved' | 'rejected' | 'stale'
export interface ProposalRecord extends VariantModel {
  status: ProposalStatus; decisionAt?: string; resultingRevision?: number; rejectionReason?: string; sourceChangeSetRef?: string; recreatedFromRef?: string
}
export interface DraftChangeSetModel { ref: string; label: string; baseRevision: number; createdAt: string; commands: ProjectCommand[]; status: 'draft' | 'stale' }
export interface PersistedWorkspace { version: 1; project: ProjectV2; proposals: ProposalRecord[]; draftChangeSets: DraftChangeSetModel[] }
export interface HeightMeasurementPoint { x: number; y: number; z: number; reference: string }
export interface HeightMeasurement {
  objectRef?: string; buildingRef?: string; kind: HeightMeasureKind | 'free-vertical'; label: string; heightM: number
  bottomPoint: HeightMeasurementPoint; topPoint: HeightMeasurementPoint
  bottomElevation: { localProjectM: number; absoluteM: number }; topElevation: { localProjectM: number; absoluteM: number }
}
export interface SeasonalMonthAnalysis { month: number; temperatureByDayPartC: TemperatureByDayPartC; daylightHours: number; sunriseLocal: number | null; sunsetLocal: number | null; solarNoonAltitudeDeg: number; representativeSunHours: number; waterBalanceMm: number; droughtRisk: 'low' | 'moderate' | 'high'; frostRisk: 'low' | 'moderate' | 'high'; activePlants: number; bloomingPlants: number; notes: string[] }

export type StructureViewRequest = { type: 'site-plan' } | { type: 'axonometric' } | { type: 'north-elevation' | 'south-elevation' | 'east-elevation' | 'west-elevation' } | { type: 'storey-plan'; storeyRef: string } | { type: 'section'; axis: 'longitudinal' | 'transverse'; offsetM?: number } | { type: 'sun-study'; month: number; day: number; hour: number }
export interface StructureViewDescriptor { type: StructureViewRequest['type']; title: string; buildingRefs: string[]; storeyRef?: string; presentation: 'visible-in-page'; imageUrl: string }
export interface StructureReport {
  ref: string; createdAt: string; projectRef: string; projectName: string; projectRevision: number; views: StructureViewDescriptor[]
  buildings: Array<{ ref: string; name: string; positionM: Vec2; rotationDegrees: number; widthM: number; depthM: number; heightM: number; baseElevationM: number }>
}
