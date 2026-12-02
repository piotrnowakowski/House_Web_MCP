import { uStairOpening } from '../domain/stairs'
import { DetailedGardenDining, SunkenFireLounge } from './gardenDetails'
import { FineGardenGravelMaterial, GardenPavingMaterial } from './gardenPaving'
import { excavatedGroundGeometry, gardenExcavations } from './gardenGround'
import { metreBoxGeometry } from './metreGeometry'
import { SiteFence } from './SiteFence'
import { plantVisualSeed } from './vegetationGeometry'
import { DetailedGreenhouse, RoundFireLounge, OrnamentalGrass, GardenSpaStructure, FloweringBorderPlant, ThujaPlant, SolarTable } from './GardenStructures'
import { gableGlazingProfile } from '../domain/gableGlazing'
import { atticWallProfile, wallProfileHeightAt } from '../domain/attic'
import { CLEAR_MEASUREMENT_EVENT } from './events'
import { ObjectTransparency } from './ObjectTransparency'
import { FestoonLightsVisual, FlowerMixVisual, HydrangeaVisual, LarchBedVisual, LeafyGreensVisual, TimberFenceVisual, TomatoBedVisual, WaterButtVisual } from './kitchenGardenVisuals'
import { Html, Line as DreiLine, TransformControls } from '@react-three/drei'
import { useFrame, useThree, type RootState } from '@react-three/fiber'
import CameraControls from 'camera-controls'
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Box3, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, EdgesGeometry, Group, LinearFilter, MathUtils, Matrix4, Mesh, MeshStandardMaterial, MOUSE, Object3D,
  OrthographicCamera, PerspectiveCamera, Plane, PlaneGeometry, Quaternion, Raycaster, Scene, Shape, ShapeGeometry, Sphere, Spherical, SRGBColorSpace, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh'
import { buildingGroundOffset, buildingLocalBounds, elevationAt, pointInPolygon, polygonBounds, polygonCentroid, spaceFootprint } from '../domain/geometry'
import { gardenFixtureById, raisedBedSoilHeightM } from '../domain/gardenFixtures'
import { SpaFixture } from './SpaFixtures'
import { RoofWindows, roofWindowCutouts } from './RoofWindows'
import { measureHeight } from '../domain/heightMeasurements'
import type { BuildingModel, CeilingFinishModel, GardenFixtureModel, LandscapeZone, PlantModel, Polygon2, ProjectV2, RoofSegmentModel, SiteEntranceModel, SlabModel, StoreyModel, StructureReport, WallModel, WallMaterial } from '../domain/types'
import { inferWallOpeningLayout } from '../domain/wallOpeningLayouts'
import { isExteriorWall, livingVoidPartitions } from '../domain/zielonkiInterior'
import { ProductModel } from '../interior/ProductModel'
import { Staircase } from '../interior/Staircase'
import { ConcealedDoor } from '../interior/ConcealedDoor'
import { FinishMaterial } from '../interior/FinishMaterial'
import { InteriorFinishes } from './InteriorFinishes'
import { roofPanelThicknessM } from './roofPanels'
import { ceilingGeometry } from '../interior/ceilingGeometry'
import { fitVisiblePlot } from './fitVisiblePlot'
import { resolveGableWallFinish, resolveWallFinish } from '../domain/wallFinishes'
import { gableWallInset, recessSideBattenOffsets, recessSideFaceColors, recessSideLayout } from '../domain/gableRecess'
import { geometryService, solidInputsForBuilding } from '../geometry/geometryService'
import type { GeneratedSolid } from '../geometry/types'
import { registerStructureViewCapture, type ExpandedStructureView } from '../services/structureViews'
import { gableEndWall, gableRoofJunction, gableWallsForBuilding, roofWings, type RoofWing } from '../domain/roofWings'
import { clippedRoofBox, gableVolumePlanes, roofJunctionCutouts, roofJunctionPlanes } from '../geometry/roofJunction'
import { CompassRose, SUN_DISTANCE_M, SunHoursOverlay, SunLight, SunPath, sunStateFor } from './sun'
import { StudyEnvironment } from './sun/StudyEnvironment'
import { CucumberTrellisVisual, FruitTreeVisual, hasFruitTreeVisual, PotatoRowVisual, SurveyTreeVisual, TomatoRowVisual } from './gardenVisuals'
import { RealisticGrass } from './grassVisuals'
import { interiorFloorTexture, raisedBedSoilTexture, raisedBedTexture, resolveWallTexture, resolveZoneTexture, terrainTexture, tintForTexturedFinish, zoneTintFor } from './materialCatalog'
import { TexturedMaterial, TexturePreloader, waitForTextures } from './materials'
import { useStudioStore } from '../state/store'
import { landUseAreas } from '../domain/zoning'
import { zielonkiZoningBoundary } from '../../knowledge-bank/zielonki/zoning'
import { draftZoningBoundary, usesDraftPlan } from '../../knowledge-bank/zielonki/draftPlan'
import { measurementScreenPoint, siteMeasurementEdges, snapMeasurementPoint, type MeasurementEdge } from './measurementSnapping'
import { MeasurementPoint } from './MeasurementPoint'
import { GlazedGable } from './GlazedGable'
import { GableFrame } from './GableFrame'
import { RoofTerrace } from './RoofTerrace'
import { RoofCanopy } from './RoofCanopy'
import { Pergola } from './Pergola'
import { NeighborBuildings } from './NeighborBuildings'
import { neighborViewpoint } from '../domain/neighbors'
import { TERRAIN_SURFACE_Y, groundContactY, groundedBoxCenterY, groundSurfaceY } from './groundContact'

const REAL = { slab: '#d6d0bf', wall: '#e8e1d2', roof: '#6f4735', soil: '#918867' }
const BARN = { slab: '#777269', wall: '#282d2c', roof: '#343a3b' }
const MAX_ORBIT_DISTANCE = 420
const SCENE_FAR = 1200
const KEYBOARD_PAN_STEP_M = 2.5
const STOREY_EXPLODE_GAP_M = 2.8
const ROOM_EXPLODE_DISTANCE_M = 2.6
const handledPlotFocus = new Map<string, number>()


CameraControls.install({
  THREE: { MOUSE, Vector2, Vector3, Vector4, Quaternion, Matrix4, Spherical, Box3, Sphere, Raycaster, MathUtils },
})

const polygonShape = (points: Polygon2) => {
  const shape = new Shape()
  points.forEach((point, index) => index ? shape.lineTo(point.x, -point.z) : shape.moveTo(point.x, -point.z))
  shape.closePath()
  return shape
}

const localPolygonGeometry = (points: Polygon2) => {
  const geometry = new ShapeGeometry(polygonShape(points))
  geometry.rotateX(-Math.PI / 2)
  return geometry
}

/** A flat plane whose UVs are in metres so textures tile at physical scale. */
const metrePlaneGeometry = (width: number, depth: number) => {
  const geometry = new PlaneGeometry(width, depth); const uv = geometry.attributes.uv
  for (let index = 0; index < uv.count; index += 1) uv.setXY(index, uv.getX(index) * width, uv.getY(index) * depth)
  geometry.rotateX(-Math.PI / 2)
  return geometry
}


function MeasurementLabel({ position, type, children }: { position: Vector3; type: 'length' | 'area' | 'height'; children: React.ReactNode }) {
  return <Html position={position} center zIndexRange={[18, 0]} style={{ pointerEvents: 'none' }}><div className={`spatial-measurement-label ${type}`} role="status" aria-label={`${type === 'length' ? 'Length' : type === 'area' ? 'Area' : 'Height'} measurement`}>{children}</div></Html>
}

function InteractiveMeasurements() {
  const { camera, gl, scene } = useThree()
  const viewerMode = useStudioStore((state) => state.viewerMode)
  const selectedRef = useStudioStore((state) => state.selectedRef)
  const heightMeasureKind = useStudioStore((state) => state.heightMeasureKind)
  const project = useStudioStore((state) => state.project)
  const setToast = useStudioStore((state) => state.setToast)
  const measuredPoints = useStudioStore(s => s.measurementPoints)
  const lengthPoints = useMemo(() => measuredPoints.map(p => new Vector3(p.x, p.y, p.z)), [measuredPoints])
  const [areaRect, setAreaRectState] = useState<{ start: Vector3; end: Vector3; dragging: boolean } | null>(null)
  const [freeHeightPoints, setFreeHeightPointsState] = useState<Vector3[]>([])
  const lengthRef = useRef<Vector3[]>([])
  lengthRef.current = lengthPoints
  const areaRef = useRef<{ start: Vector3; end: Vector3; dragging: boolean } | null>(null)
  const freeHeightRef = useRef<Vector3[]>([])
  const raycaster = useMemo(() => new Raycaster(), [])
  const groundPlane = useMemo(() => new Plane(new Vector3(0, 1, 0), 0), [])
  const snapEdges = useMemo(() => siteMeasurementEdges(project), [project])
  const [snapPreview, setSnapPreview] = useState<Vector3 | null>(null)
  const semanticHeightRef = useRef<Vector3[]>([])
  const setLengthPoints = (points: Vector3[]) => { lengthRef.current = points; useStudioStore.getState().setMeasurementPoints(points.map(p => ({ x: p.x, y: p.y, z: p.z }))) }
  const setAreaRect = (rect: { start: Vector3; end: Vector3; dragging: boolean } | null) => { areaRef.current = rect; setAreaRectState(rect) }
  const setFreeHeightPoints = (points: Vector3[]) => { freeHeightRef.current = points; setFreeHeightPointsState(points) }
  const clear = () => { setLengthPoints([]); setAreaRect(null); setFreeHeightPoints([]); setSnapPreview(null); setToast(null) }

  useEffect(() => { setLengthPoints([]); setAreaRect(null); setFreeHeightPoints([]); setSnapPreview(null) }, [viewerMode, project.ref])
  useEffect(() => {
    const onClear = () => clear()
    window.addEventListener(CLEAR_MEASUREMENT_EVENT, onClear)
    return () => window.removeEventListener(CLEAR_MEASUREMENT_EVENT, onClear)
  })
  useEffect(() => {
    if (viewerMode !== 'measure-length' && viewerMode !== 'measure-area' && viewerMode !== 'measure-height') return
    const element = gl.domElement
    let drag: { index: number; pointerId: number; original: Vector3[] } | null = null
    const geometryEdges = new WeakMap<BufferGeometry, MeasurementEdge[]>()
    const currentPoints = () => viewerMode === 'measure-length' ? lengthRef.current : viewerMode === 'measure-height' ? freeHeightRef.current.length ? freeHeightRef.current : semanticHeightRef.current : areaRef.current ? [areaRef.current.start, areaRef.current.end] : []
    const updatePoints = (points: Vector3[]) => {
      if (viewerMode === 'measure-length') setLengthPoints(points)
      else if (viewerMode === 'measure-height') setFreeHeightPoints(points)
      else if (points.length === 2) setAreaRect({ start: points[0], end: points[1], dragging: false })
    }
    const pointOnGround = (event: PointerEvent) => {
      const bounds = element.getBoundingClientRect()
      const snapped = event.altKey ? null : snapMeasurementPoint(new Vector2(event.clientX, event.clientY), snapEdges, camera, bounds)
      setSnapPreview(snapped)
      if (snapped) return snapped
      const pointer = new Vector2(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1)
      raycaster.setFromCamera(pointer, camera)
      const point = raycaster.ray.intersectPlane(groundPlane, new Vector3())
      if (!point) return null
      point.y = groundContactY(0.14)
      return point
    }
    const stopEditorClick = (event: PointerEvent) => { event.preventDefault(); event.stopImmediatePropagation() }
    const pointOnGeometry = (event: PointerEvent) => {
      const bounds = element.getBoundingClientRect()
      if (viewerMode === 'measure-length' && !event.altKey) {
        const boundary = snapMeasurementPoint(new Vector2(event.clientX, event.clientY), snapEdges, camera, bounds)
        if (boundary) { setSnapPreview(boundary); return boundary }
      }
      const pointer = new Vector2(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1)
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObjects(scene.children, true).find((intersection) => {
        if (!(intersection.object instanceof Mesh)) return false
        for (let object: Object3D | null = intersection.object; object; object = object.parent) {
          if (!object.visible || object.userData.editorOnly || object.userData.measurementOverlay || object.userData.captureSource === 'ghost') return false
        }
        return true
      })
      if (hit && hit.object instanceof Mesh && !event.altKey) {
        const mesh = hit.object
        let edges = geometryEdges.get(mesh.geometry)
        if (!edges) {
          const geometry = new EdgesGeometry(mesh.geometry)
          const positions = geometry.attributes.position
          edges = []
          for (let i = 0; i < positions.count; i += 2) edges.push([new Vector3().fromBufferAttribute(positions, i), new Vector3().fromBufferAttribute(positions, i + 1)])
          geometry.dispose(); geometryEdges.set(mesh.geometry, edges)
        }
        const worldEdges: MeasurementEdge[] = edges.map(([a, b]) => [a.clone().applyMatrix4(mesh.matrixWorld), b.clone().applyMatrix4(mesh.matrixWorld)])
        const snapped = snapMeasurementPoint(new Vector2(event.clientX, event.clientY), worldEdges, camera, bounds)
        setSnapPreview(snapped ?? hit.point)
        return snapped ?? hit.point.clone()
      }
      setSnapPreview(null)
      return hit?.point.clone() ?? null
    }
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || drag) return
      const bounds = element.getBoundingClientRect()
      const points = currentPoints()
      const index = points.findIndex((point) => {
        const screen = measurementScreenPoint(point, camera, bounds)
        return screen && screen.distanceTo(new Vector2(event.clientX, event.clientY)) <= 16
      })
      if (index >= 0) {
        stopEditorClick(event)
        drag = { index, pointerId: event.pointerId, original: points }
        element.setPointerCapture(event.pointerId); element.style.cursor = 'grabbing'
        return
      }
      if (viewerMode === 'measure-height') {
        if (!event.shiftKey) return
        const point = pointOnGeometry(event)
        if (!point) return
        stopEditorClick(event)
        if (freeHeightRef.current.length === 1) {
          const points = [freeHeightRef.current[0], point]; setFreeHeightPoints(points)
          setToast(`Vertical height: ${Math.abs(points[1].y - points[0].y).toFixed(2)} m.`)
        } else { setFreeHeightPoints([point]); setToast('First height point placed. Shift-click the second point.') }
        return
      }
      const point = viewerMode === 'measure-length' ? pointOnGeometry(event) ?? pointOnGround(event) : pointOnGround(event)
      if (!point) return
      stopEditorClick(event)
      if (viewerMode === 'measure-length') {
        if (lengthRef.current.length === 1) {
          const points = [lengthRef.current[0], point]
          setLengthPoints(points)
          setToast(`Length: ${points[0].distanceTo(points[1]).toFixed(2)} m.`)
        } else {
          setLengthPoints([point])
          setToast('First point placed. Click the second point.')
        }
      } else {
        element.setPointerCapture(event.pointerId)
        setAreaRect({ start: point, end: point.clone(), dragging: true })
        setToast('Drag to size the rectangle, then release.')
      }
    }
    const onPointerMove = (event: PointerEvent) => {
      if (drag) {
        if (event.pointerId !== drag.pointerId) return
        stopEditorClick(event)
        const point = viewerMode === 'measure-area' ? pointOnGround(event) : pointOnGeometry(event) ?? pointOnGround(event)
        if (point) updatePoints(currentPoints().map((value, index) => index === drag!.index ? point : value))
        return
      }
      if (viewerMode === 'measure-height') { if (event.shiftKey) pointOnGeometry(event); else setSnapPreview(null) }
      else if (viewerMode === 'measure-length') pointOnGeometry(event)
      else pointOnGround(event)
      const bounds = element.getBoundingClientRect()
      const overPoint = currentPoints().some((point) => {
        const screen = measurementScreenPoint(point, camera, bounds)
        return screen && screen.distanceTo(new Vector2(event.clientX, event.clientY)) <= 16
      })
      element.style.cursor = overPoint ? 'grab' : 'crosshair'
      if (viewerMode !== 'measure-area' || !areaRef.current?.dragging) return
      const point = pointOnGround(event)
      if (!point) return
      stopEditorClick(event)
      setAreaRect({ start: areaRef.current.start, end: point, dragging: true })
    }
    const onPointerUp = (event: PointerEvent) => {
      if (drag) {
        if (event.pointerId !== drag.pointerId) return
        onPointerMove(event)
        drag = null
        if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId)
        element.style.cursor = 'crosshair'
        setToast('Measurement updated. Drag either point to adjust.')
        return
      }
      if (viewerMode !== 'measure-area' || !areaRef.current?.dragging) return
      const point = pointOnGround(event) ?? areaRef.current.end
      stopEditorClick(event)
      if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId)
      const rect = { start: areaRef.current.start, end: point, dragging: false }
      setAreaRect(rect)
      const width = Math.abs(rect.end.x - rect.start.x); const depth = Math.abs(rect.end.z - rect.start.z)
      setToast(width < 0.05 || depth < 0.05 ? 'Drag a larger rectangle to measure area.' : `Area: ${(width * depth).toFixed(2)} m².`)
    }
    const cancel = (event: PointerEvent) => {
      if (drag?.pointerId === event.pointerId) { updatePoints(drag.original); drag = null }
      if (areaRef.current?.dragging) setAreaRect(null)
      if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId)
      element.style.cursor = 'crosshair'; setSnapPreview(null)
    }
    const leave = () => { if (!drag && !areaRef.current?.dragging) setSnapPreview(null) }
    const cancelOnClear = () => {
      if (drag) { const pointerId = drag.pointerId; drag = null; if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId) }
    }
    element.addEventListener('pointerdown', onPointerDown, true)
    element.addEventListener('pointermove', onPointerMove, true)
    element.addEventListener('pointerup', onPointerUp, true)
    element.addEventListener('pointercancel', cancel, true)
    element.addEventListener('lostpointercapture', cancel, true)
    element.addEventListener('pointerleave', leave)
    window.addEventListener(CLEAR_MEASUREMENT_EVENT, cancelOnClear)
    return () => {
      element.removeEventListener('pointerdown', onPointerDown, true)
      element.removeEventListener('pointermove', onPointerMove, true)
      element.removeEventListener('pointerup', onPointerUp, true)
      element.removeEventListener('pointercancel', cancel, true)
      element.removeEventListener('lostpointercapture', cancel, true)
      element.removeEventListener('pointerleave', leave)
      window.removeEventListener(CLEAR_MEASUREMENT_EVENT, cancelOnClear)
      cancelOnClear(); element.style.cursor = ''
    }
  }, [camera, gl, groundPlane, project, raycaster, scene, setToast, snapEdges, viewerMode])

  const length = lengthPoints.length === 2 ? lengthPoints[0].distanceTo(lengthPoints[1]) : null
  const areaWidth = areaRect ? Math.abs(areaRect.end.x - areaRect.start.x) : 0
  const areaDepth = areaRect ? Math.abs(areaRect.end.z - areaRect.start.z) : 0
  const areaCenter = areaRect ? new Vector3((areaRect.start.x + areaRect.end.x) / 2, Math.max(areaRect.start.y, areaRect.end.y) + 0.08, (areaRect.start.z + areaRect.end.z) / 2) : null
  const areaCorners = areaRect && areaCenter ? [
    new Vector3(areaRect.start.x, areaCenter.y, areaRect.start.z), new Vector3(areaRect.end.x, areaCenter.y, areaRect.start.z),
    new Vector3(areaRect.end.x, areaCenter.y, areaRect.end.z), new Vector3(areaRect.start.x, areaCenter.y, areaRect.end.z), new Vector3(areaRect.start.x, areaCenter.y, areaRect.start.z),
  ] : []
  const semanticHeight = useMemo(() => {
    if (viewerMode !== 'measure-height' || !selectedRef || freeHeightPoints.length) return null
    try { return measureHeight(project, { mode: 'semantic', objectRef: selectedRef, measurement: heightMeasureKind }) }
    catch { return null }
  }, [freeHeightPoints.length, heightMeasureKind, project, selectedRef, viewerMode])
  const semanticHeightPoints = semanticHeight ? [new Vector3(semanticHeight.bottomPoint.x, semanticHeight.bottomPoint.y, semanticHeight.bottomPoint.z), new Vector3(semanticHeight.topPoint.x, semanticHeight.topPoint.y, semanticHeight.topPoint.z)] : []
  semanticHeightRef.current = semanticHeightPoints
  const freeVerticalPoints = freeHeightPoints.length === 2 ? [freeHeightPoints[0], new Vector3(freeHeightPoints[0].x, freeHeightPoints[1].y, freeHeightPoints[0].z)] : []
  return <group userData={{ editorOnly: true, measurementOverlay: true }}>
    {snapPreview && <Html center position={snapPreview} style={{ pointerEvents: 'none' }}><span className="measurement-snap-preview">Snapped</span></Html>}
    {viewerMode === 'measure-length' && lengthPoints.map((point, index) => <MeasurementPoint key={index} position={point} waiting={lengthPoints.length === 1} />)}
    {viewerMode === 'measure-length' && lengthPoints.length === 2 && <>
      <DreiLine points={lengthPoints} color="#b9e84d" lineWidth={3} depthTest={false} renderOrder={29} />
      <MeasurementLabel type="length" position={lengthPoints[0].clone().lerp(lengthPoints[1], 0.5).add(new Vector3(0, 0.35, 0))}><strong>{length?.toFixed(2)} m</strong><span>point to point</span></MeasurementLabel>
    </>}
    {viewerMode === 'measure-area' && areaRect && areaCenter && <>
      <mesh position={areaCenter} rotation={[-Math.PI / 2, 0, 0]} renderOrder={28} userData={{ editorOnly: true, measurementOverlay: true }}><planeGeometry args={[Math.max(areaWidth, 0.01), Math.max(areaDepth, 0.01)]} /><meshBasicMaterial color="#b9e84d" transparent opacity={0.22} depthWrite={false} depthTest side={DoubleSide} /></mesh>
      <DreiLine points={areaCorners} color="#b9e84d" lineWidth={3} depthTest renderOrder={29} />
      <MeasurementPoint position={areaRect.start} /><MeasurementPoint position={areaRect.end} />
      {areaWidth >= 0.05 && areaDepth >= 0.05 && <MeasurementLabel type="area" position={areaCenter.clone().add(new Vector3(0, 0.35, 0))}><strong>{(areaWidth * areaDepth).toFixed(2)} m²</strong><span>{areaWidth.toFixed(2)} × {areaDepth.toFixed(2)} m</span></MeasurementLabel>}
    </>}
    {viewerMode === 'measure-height' && freeHeightPoints.map((value, index) => <MeasurementPoint key={`free-height-${index}`} position={value} waiting={freeHeightPoints.length === 1} />)}
    {viewerMode === 'measure-height' && freeVerticalPoints.length === 2 && <>
      <DreiLine points={freeVerticalPoints} color="#b9e84d" lineWidth={3} depthTest={false} renderOrder={29} />
      <MeasurementLabel type="height" position={freeVerticalPoints[0].clone().lerp(freeVerticalPoints[1], 0.5).add(new Vector3(0.35, 0, 0))}><strong>{Math.abs(freeVerticalPoints[1].y - freeVerticalPoints[0].y).toFixed(2)} m</strong><span>free vertical · local project</span></MeasurementLabel>
    </>}
    {viewerMode === 'measure-height' && semanticHeight && semanticHeightPoints.length === 2 && <>
      <MeasurementPoint position={semanticHeightPoints[0]} /><MeasurementPoint position={semanticHeightPoints[1]} />
      <DreiLine points={semanticHeightPoints} color="#b9e84d" lineWidth={3} depthTest={false} renderOrder={29} />
      <MeasurementLabel type="height" position={semanticHeightPoints[0].clone().lerp(semanticHeightPoints[1], 0.5).add(new Vector3(0.35, 0, 0))}><strong>{semanticHeight.heightM.toFixed(2)} m</strong><span>{semanticHeight.label} · {semanticHeight.bottomElevation.absoluteM.toFixed(2)}–{semanticHeight.topElevation.absoluteM.toFixed(2)} m abs.</span></MeasurementLabel>
    </>}
  </group>
}

function ThatOpenBridge() {
  const { gl, set, size, invalidate } = useThree()
  const repositioningRef = useStudioStore((state) => state.repositioningRef)
  const selectedRef = useStudioStore((state) => state.selectedRef)
  const viewerMode = useStudioStore((state) => state.viewerMode)
  const explode = useStudioStore((state) => state.explodeStoreys)
  const project = useStudioStore((state) => state.project)
  const refocusRequest = useStudioStore((state) => state.cameraRefocusRequest)
  const gardenFocusRequest = useStudioStore((state) => state.gardenFocusRequest)
  const neighborViewRequest = useStudioStore((state) => state.neighborViewRequest)
  const handledNeighborView = useRef(neighborViewRequest.sequence)
  const handledRefocusRequest = useRef(handledPlotFocus.get(project.ref) ?? 0)
  const handledGardenFocusRequest = useRef(gardenFocusRequest.sequence)
  const handledExplode = useRef(explode)
  const bridge = useRef<{
    controls: CameraControls
    perspective: PerspectiveCamera
    orthographic: OrthographicCamera
    active: PerspectiveCamera | OrthographicCamera
  } | null>(null)

  const usePerspectiveCamera = (current: NonNullable<typeof bridge.current>) => {
    if (current.active !== current.perspective) {
      current.perspective.position.copy(current.active.position)
      current.perspective.quaternion.copy(current.active.quaternion)
      current.perspective.updateProjectionMatrix()
      current.controls.camera = current.perspective
      current.active = current.perspective
      set({ camera: current.perspective })
    }
    current.controls.mouseButtons.wheel = CameraControls.ACTION.DOLLY
    current.controls.mouseButtons.middle = CameraControls.ACTION.DOLLY
    current.controls.touches.two = CameraControls.ACTION.TOUCH_DOLLY_TRUCK
  }

  const useOrthographicCamera = (current: NonNullable<typeof bridge.current>) => {
    if (current.active !== current.orthographic) {
      const aspect = Math.max(gl.domElement.clientWidth, 1) / Math.max(gl.domElement.clientHeight, 1)
      const halfHeight = Math.max(
        Math.tan(MathUtils.degToRad(current.perspective.fov * 0.5)) * current.controls.distance,
        1,
      )
      current.orthographic.left = -halfHeight * aspect
      current.orthographic.right = halfHeight * aspect
      current.orthographic.top = halfHeight
      current.orthographic.bottom = -halfHeight
      current.orthographic.zoom = 1
      current.orthographic.position.copy(current.active.position)
      current.orthographic.quaternion.copy(current.active.quaternion)
      current.orthographic.updateProjectionMatrix()
      current.controls.camera = current.orthographic
      current.active = current.orthographic
      set({ camera: current.orthographic })
    }
    current.controls.mouseButtons.wheel = CameraControls.ACTION.ZOOM
    current.controls.mouseButtons.middle = CameraControls.ACTION.ZOOM
    current.controls.touches.two = CameraControls.ACTION.TOUCH_ZOOM_TRUCK
  }

  useEffect(() => {
    const aspect = Math.max(gl.domElement.clientWidth, 1) / Math.max(gl.domElement.clientHeight, 1)
    const perspective = new PerspectiveCamera(60, aspect, 0.1, SCENE_FAR)
    const orthographic = new OrthographicCamera(-25 * aspect, 25 * aspect, 25, -25, 0.1, SCENE_FAR)
    const controls = new CameraControls(perspective, gl.domElement)
    const requestFrame = () => invalidate()
    const frameEvents = ['controlstart', 'control', 'transitionstart', 'wake', 'update'] as const
    frameEvents.forEach(event => controls.addEventListener(event, requestFrame))
    controls.maxDistance = MAX_ORBIT_DISTANCE
    controls.mouseButtons.middle = CameraControls.ACTION.DOLLY
    controls.setLookAt(22, 13, 27, 0, 3, 1.5, false)
    const cameraKey = `plot-camera/${project.ref}`
    try {
      const raw = sessionStorage.getItem(cameraKey)
      if (raw) {
        const saved = JSON.parse(raw)
        controls.fromJSON(saved.controls ?? raw, false)
        const view = saved.view
        if (view?.enabled && view.fullWidth === gl.domElement.clientWidth && view.fullHeight === gl.domElement.clientHeight) {
          perspective.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height)
        }
      }
    } catch { /* A missing or obsolete camera does not prevent opening a project. */ }
    bridge.current = { controls, perspective, orthographic, active: perspective }
    // camera-controls has its own event types; Drei only needs the shared enabled flag.
    set({ camera: perspective, controls: controls as unknown as RootState['controls'] })
    return () => {
      try {
        if (controls.camera === perspective) sessionStorage.setItem(cameraKey, JSON.stringify({ controls: controls.toJSON(), view: perspective.view }))
      } catch { /* Navigation also works without browser storage. */ }
      frameEvents.forEach(event => controls.removeEventListener(event, requestFrame))
      controls.dispose()
      set({ controls: null })
      bridge.current = null
    }
  }, [gl, set, project.ref, invalidate])

  useEffect(() => {
    let pointerOverViewport = false
    const setPointerInside = () => { pointerOverViewport = true }
    const setPointerOutside = () => { pointerOverViewport = false }
    const panWithArrows = (event: KeyboardEvent) => {
      if (!pointerOverViewport || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
      const active = document.activeElement
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement || (active instanceof HTMLElement && active.isContentEditable)) return
      const controls = bridge.current?.controls
      if (!controls?.enabled) return
      const position = controls.getPosition(new Vector3())
      const target = controls.getTarget(new Vector3())
      const forward = target.clone().sub(position).setY(0)
      if (forward.lengthSq() < 0.0001) forward.set(0, 0, -1)
      forward.normalize()
      const right = new Vector3(-forward.z, 0, forward.x)
      const direction = event.key === 'ArrowUp' ? forward : event.key === 'ArrowDown' ? forward.clone().negate() : event.key === 'ArrowRight' ? right : right.clone().negate()
      direction.multiplyScalar(KEYBOARD_PAN_STEP_M)
      event.preventDefault()
      void controls.setLookAt(position.x + direction.x, position.y, position.z + direction.z, target.x + direction.x, target.y, target.z + direction.z, true)
    }
    gl.domElement.addEventListener('pointerenter', setPointerInside)
    gl.domElement.addEventListener('pointerleave', setPointerOutside)
    window.addEventListener('keydown', panWithArrows)
    return () => {
      gl.domElement.removeEventListener('pointerenter', setPointerInside)
      gl.domElement.removeEventListener('pointerleave', setPointerOutside)
      window.removeEventListener('keydown', panWithArrows)
    }
  }, [gl])

  useEffect(() => {
    const current = bridge.current
    if (!current) return
    const aspect = Math.max(size.width, 1) / Math.max(size.height, 1)
    current.perspective.aspect = aspect
    const view = current.perspective.view
    if (view && (view.fullWidth !== size.width || view.fullHeight !== size.height)) current.perspective.clearViewOffset()
    current.perspective.updateProjectionMatrix()
    const halfHeight = Math.max((current.orthographic.top - current.orthographic.bottom) * 0.5, 1)
    current.orthographic.left = -halfHeight * aspect
    current.orthographic.right = halfHeight * aspect
    current.orthographic.updateProjectionMatrix()
  }, [size.width, size.height])
  useEffect(() => {
    const current = bridge.current
    if (!current) return
    if (viewerMode === 'plan') {
      useOrthographicCamera(current)
      current.controls.mouseButtons.left = CameraControls.ACTION.TRUCK
      current.controls.touches.one = CameraControls.ACTION.TOUCH_TRUCK
    } else {
      usePerspectiveCamera(current)
      current.controls.maxDistance = MAX_ORBIT_DISTANCE
      const measuring = viewerMode.startsWith('measure-')
      current.controls.mouseButtons.left = measuring ? CameraControls.ACTION.NONE : CameraControls.ACTION.ROTATE
      current.controls.touches.one = measuring ? CameraControls.ACTION.NONE : CameraControls.ACTION.TOUCH_ROTATE
      if (measuring) current.controls.stop()
    }
  }, [viewerMode])
  useEffect(() => {
    const controls = bridge.current?.controls
    if (!controls) return
    const moving = viewerMode === 'edit' && !!repositioningRef && selectedRef === repositioningRef
    if (moving) controls.stop()
    controls.enabled = !moving
  }, [repositioningRef, selectedRef, viewerMode])
  useEffect(() => {
    if (handledRefocusRequest.current === refocusRequest) return
    handledRefocusRequest.current = refocusRequest
    handledPlotFocus.set(project.ref, refocusRequest)
    const current = bridge.current
    if (!current) return
    usePerspectiveCamera(current); current.controls.maxDistance = MAX_ORBIT_DISTANCE
    fitVisiblePlot(project, current.controls, current.perspective, gl.domElement)
  }, [project, refocusRequest])
  useEffect(() => {
    if (handledGardenFocusRequest.current === gardenFocusRequest.sequence) return
    handledGardenFocusRequest.current = gardenFocusRequest.sequence
    const current = bridge.current
    if (!current) return
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    usePerspectiveCamera(current); current.controls.maxDistance = MAX_ORBIT_DISTANCE
    void current.controls.setFocalOffset(2.4, 0, 0, smooth)
    void current.controls.setLookAt(gardenFocusRequest.targetX + 5.5, 4.6, gardenFocusRequest.targetZ + 7, gardenFocusRequest.targetX, 0.65, gardenFocusRequest.targetZ, smooth)
  }, [gardenFocusRequest])
  useEffect(() => {
    if (handledNeighborView.current === neighborViewRequest.sequence) return
    handledNeighborView.current = neighborViewRequest.sequence
    const current = bridge.current, house = project.buildings[0]
    const neighbor = project.site.neighbors?.find((item) => item.ref === neighborViewRequest.ref)
    if (!current || !house || !neighbor) return
    const eye = neighborViewpoint(neighbor, house.position, neighborViewRequest.eyeHeightM)
    usePerspectiveCamera(current)
    current.controls.setFocalOffset(0, 0, 0, false)
    current.perspective.clearViewOffset()
    void current.controls.setLookAt(eye.x, eye.y, eye.z, house.position.x, eye.y, house.position.z, false)
  }, [neighborViewRequest, project])
  useEffect(() => {
    if (handledExplode.current === explode) return
    handledExplode.current = explode
    const current = bridge.current; const building = project.buildings[0]
    if (!current || !building) return
    const bounds = buildingLocalBounds(building); const width = bounds.maxX - bounds.minX; const depth = bounds.maxZ - bounds.minZ
    const highestLevel = Math.max(...building.storeys.map((storey) => storey.level))
    const roofRise = building.roof.type === 'flat' ? 0.24 : Math.tan(MathUtils.degToRad(building.roof.pitchDegrees)) * width / 2
    const explodedTop = building.roof.baseElevationM + roofRise + (highestLevel + 1) * STOREY_EXPLODE_GAP_M
    const targetX = building.position.x; const targetY = explode ? explodedTop * 0.44 : 1.4; const targetZ = building.position.z
    const span = Math.max(width + ROOM_EXPLODE_DISTANCE_M * 2, depth + ROOM_EXPLODE_DISTANCE_M * 2, explodedTop)
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    usePerspectiveCamera(current); current.controls.maxDistance = MAX_ORBIT_DISTANCE
    void current.controls.setFocalOffset(0, 0, 0, smooth)
    void current.controls.setLookAt(
      targetX + (explode ? span * 1.05 : 18), targetY + (explode ? span * 0.72 : 12), targetZ + (explode ? span * 1.15 : 20),
      targetX, targetY, targetZ, smooth,
    )
  }, [explode, project])
  useFrame((_, delta) => { if (bridge.current?.controls.enabled && bridge.current.controls.update(Math.min(delta, 0.05))) invalidate() })
  return null
}

function useGeneratedSolids(project: ProjectV2, building: BuildingModel) {
  const [solids, setSolids] = useState<GeneratedSolid[]>([])
  useEffect(() => {
    let active = true
    geometryService.generate(project.revision, solidInputsForBuilding(building)).then((next) => { if (active && next.length) setSolids(next) })
      .catch((error) => useStudioStore.getState().setToast(`Geometry worker: ${error instanceof Error ? error.message : 'failed'}`))
    return () => { active = false }
  }, [building, project.revision])
  return solids
}

const wallSurface: Record<WallMaterial, { roughness: number; metalness: number }> = {
  'charred-timber': { roughness: 0.94, metalness: 0.01 }, 'natural-timber': { roughness: 0.86, metalness: 0.01 },
  'light-render': { roughness: 0.98, metalness: 0 }, brick: { roughness: 1, metalness: 0 }, 'metal-panel': { roughness: 0.48, metalness: 0.62 },
}

const shade = (hex: string, factor: number) => `#${new Color(hex).multiplyScalar(factor).getHexString()}`

function GeneratedMesh({ solid, selected, buildingRef, style, slab, wall, yOffset, ghost }: { solid: GeneratedSolid; selected: boolean; buildingRef: string; style: BuildingModel['architecturalStyle']; slab?: SlabModel; wall?: WallModel; yOffset: number; ghost?: boolean }) {
  const geometry = useMemo(() => {
    const value = new BufferGeometry()
    value.setAttribute('position', new BufferAttribute(solid.positions, 3)); value.setAttribute('uv', new BufferAttribute(solid.uvs, 2)); value.setIndex(new BufferAttribute(solid.indices, 1)); value.computeVertexNormals()
    computeBoundsTree.call(value)
    return value
  }, [solid])
  useEffect(() => () => { disposeBoundsTree.call(geometry); geometry.dispose() }, [geometry])
  const isWall = Boolean(wall) || solid.ref.includes('wall'); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  const palette = style === 'barn' ? BARN : REAL
  const finish = resolveWallFinish(wall, style); const surface = wallSurface[finish.material]
  const texture = isWall ? resolveWallTexture(finish) : undefined
  const material = texture
    ? <TexturedMaterial asset={texture.id} rotation={texture.rotation} color={selected ? '#b9e84d' : tintForTexturedFinish(finish.colorHex)} fallbackColor={selected ? '#b9e84d' : finish.colorHex} emissive={selected ? '#6c812f' : '#000000'} emissiveIntensity={selected ? 0.35 : 0} transparent={Boolean(ghost)} opacity={ghost ? 0.33 : 1} depthWrite={!ghost} side={DoubleSide} roughness={surface.roughness} metalness={surface.metalness} />
    : <meshStandardMaterial color={isWall ? finish.colorHex : selected ? '#b9e84d' : slab?.edgeColorHex ?? palette.slab} emissive={isWall && selected ? '#6c812f' : '#000000'} emissiveIntensity={isWall && selected ? 0.35 : 0} transparent={Boolean(ghost)} opacity={ghost ? 0.33 : 1} depthWrite={!ghost} side={isWall ? DoubleSide : undefined} roughness={isWall ? surface.roughness : 0.78} metalness={isWall ? surface.metalness : 0.02} />
  return <mesh geometry={geometry} position={[0, yOffset, 0]} castShadow receiveShadow raycast={acceleratedRaycast} userData={{ semanticRef: solid.ref, buildingRef }} onPointerDown={(event) => { event.stopPropagation(); setSelectedRef(solid.ref) }}>
    {material}
  </mesh>
}

const isLShapedBarn = (building: BuildingModel) => building.architecturalStyle === 'barn'
  && building.slabs[0]?.footprint.length === 6
  && (Boolean(building.interiorSource) || building.walls.some((wall) => wall.ref === 'wall/front-glass'))

function BarnGlazing({ building, ghost }: { building: BuildingModel; ghost?: boolean }) {
  const connectedRefs = useMemo(() => new Set(building.roof.segments.flatMap(segment => (['min', 'max'] as const).flatMap(side => gableGlazingProfile(segment, side, building)?.panels.filter(p => p.connected).map(p => p.hostRef) ?? []))), [building])
  const selectedRef = useStudioStore((state) => state.selectedRef); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  const internalWalls = new Set(['wall/rear-partition', 'wall/wing-divider', 'wall/upper-north'])
  const panes = building.walls.flatMap((wall) => (building.interiorSource ? !isExteriorWall(building, wall) : internalWalls.has(wall.ref)) ? [] : wall.openings.map((opening) => ({ wall, opening })))
  return <>{panes.map(({ wall, opening }) => {
    const dx = wall.end.x - wall.start.x; const dz = wall.end.z - wall.start.z; const length = Math.hypot(dx, dz)
    const ux = dx / length; const uz = dz / length; const rotation = -Math.atan2(dz, dx)
    const x = wall.start.x + ux * opening.offsetM; const z = wall.start.z + uz * opening.offsetM
    const y = wall.baseElevationM + opening.sillM + opening.heightM / 2
    const connected = connectedRefs.has(opening.ref)
    const mullions = opening.mullionFractions ? opening.mullionFractions.map(f => (f - 0.5) * opening.widthM) : opening.kind === 'door' && !opening.glazed ? [] : opening.kind === 'door' && opening.glazed ? [0]
      : opening.widthM > 5 ? [-opening.widthM / 6, opening.widthM / 6] : opening.widthM > 2.6 ? [0] : []
    // Close the storey seam only for an aligned lower opening in this facade.
    const lowerPane = connected ? panes.find(({ wall: lw, opening: lo }) => {
      if (lw.baseElevationM >= wall.baseElevationM || Math.abs(lo.widthM - opening.widthM) > 0.001) return false
      const ll = Math.hypot(lw.end.x - lw.start.x, lw.end.z - lw.start.z)
      const lx = lw.start.x + (lw.end.x - lw.start.x) * lo.offsetM / ll
      const lz = lw.start.z + (lw.end.z - lw.start.z) * lo.offsetM / ll
      const gap = wall.baseElevationM + opening.sillM - lw.baseElevationM - lo.sillM - lo.heightM
      return gap > 0 && gap < 0.6 && Math.hypot(lx - x, lz - z) < 0.15
    }) : undefined
    const beamHeight = lowerPane ? wall.baseElevationM + opening.sillM - lowerPane.wall.baseElevationM - lowerPane.opening.sillM - lowerPane.opening.heightM : 0
    const joinedOpenings = wall.openings.filter(o => connectedRefs.has(o.ref))
    const beamStart = Math.min(...joinedOpenings.map(o => o.offsetM - o.widthM / 2))
    const beamEnd = Math.max(...joinedOpenings.map(o => o.offsetM + o.widthM / 2))
    const frame = selectedRef === opening.ref ? '#b9e84d' : '#121817'
    const opaqueDoor = Boolean(building.interiorSource && opening.kind === 'door' && !opening.glazed)
    return <group key={opening.ref} position={[x, y, z]} rotation={[0, rotation, 0]} userData={{ semanticRef: opening.ref, buildingRef: building.ref }} onPointerDown={(event) => { event.stopPropagation(); if (!ghost) setSelectedRef(opening.ref) }}>
      {/* Alpha-blended glass otherwise writes an opaque depth shadow over the entire opening. */}
      <mesh position={[0, connected ? 0.02 : 0, 0]} castShadow={opaqueDoor} receiveShadow userData={{ openingPane: opening.ref, clearGlazing: !opaqueDoor }}><boxGeometry args={[Math.max(0.08, opening.widthM - 0.08), Math.max(0.08, opening.heightM - (connected ? 0.04 : 0.08)), 0.045]} />
        {building.interiorSource && opening.kind === 'door' && !opening.glazed
          ? opening.finish ? <FinishMaterial finish={opening.finish} /> : <meshStandardMaterial color="#303736" roughness={0.62} metalness={0.3} transparent={Boolean(ghost)} opacity={ghost ? 0.2 : 1} />
          : <meshStandardMaterial color="#78959a" transparent opacity={ghost ? 0.2 : 0.42} roughness={0.08} metalness={0.08} depthWrite={false} />}
      </mesh>
      {beamHeight > 0 && joinedOpenings[0].ref === opening.ref && <mesh position={[(beamStart + beamEnd) / 2 - opening.offsetM, -opening.heightM / 2 - beamHeight / 2, 0]} castShadow receiveShadow><boxGeometry args={[beamEnd - beamStart + 0.08, beamHeight, wall.thicknessM + 0.02]} /><meshStandardMaterial color='#121817' roughness={0.8} /></mesh>}
      {!connected && <mesh position={[0, opening.heightM / 2, 0]} castShadow><boxGeometry args={[opening.widthM + 0.08, 0.075, 0.11]} /><meshStandardMaterial color={frame} roughness={0.5} /></mesh>}
      <mesh position={[0, -opening.heightM / 2, 0]} castShadow><boxGeometry args={[opening.widthM + 0.08, 0.075, 0.11]} /><meshStandardMaterial color={frame} roughness={0.5} /></mesh>
      <mesh position={[opening.widthM / 2, 0, 0]} castShadow><boxGeometry args={[0.075, opening.heightM, 0.11]} /><meshStandardMaterial color={frame} roughness={0.5} /></mesh>
      <mesh position={[-opening.widthM / 2, 0, 0]} castShadow><boxGeometry args={[0.075, opening.heightM, 0.11]} /><meshStandardMaterial color={frame} roughness={0.5} /></mesh>
      {mullions.map((offset) => <mesh key={offset} position={[offset, 0, 0]} castShadow><boxGeometry args={[0.065, opening.heightM, 0.105]} /><meshStandardMaterial color={frame} roughness={0.5} /></mesh>)}
      {opening.kind === 'door' && !opening.glazed && opening.widthM > 3 && Array.from({ length: Math.floor(opening.heightM / .45) }, (_, index) => <mesh key={`panel-${index}`} position={[0, -opening.heightM / 2 + (index + 1) * .45, .028]}><boxGeometry args={[opening.widthM - .1, .014, .012]} /><meshStandardMaterial color='#1c2526' /></mesh>)}
      {opening.kind === 'door' && opening.glazed && [-0.09, 0.09].map((depth) =>
        <mesh key={depth} position={[0.12, 1.05 - opening.heightM / 2, depth]}><boxGeometry args={[0.025, 0.24, 0.045]} /><meshStandardMaterial color={frame} metalness={0.5} roughness={0.35} /></mesh>)}
    </group>
  })}</>
}

function BarnCladding({ building, ghost }: { building: BuildingModel; ghost?: boolean }) {
  const internalWalls = new Set(['wall/rear-partition', 'wall/wing-divider', 'wall/upper-north'])
  return <>{building.walls.filter((wall) => !internalWalls.has(wall.ref)).flatMap((wall) => {
    const finish = resolveWallFinish(wall, building.architecturalStyle)
    if (!['charred-timber', 'metal-panel'].includes(finish.material) || resolveWallTexture(finish)) return []
    const dx = wall.end.x - wall.start.x; const dz = wall.end.z - wall.start.z; const length = Math.hypot(dx, dz)
    const ux = dx / length; const uz = dz / length; const nx = uz; const nz = -ux; const rotation = -Math.atan2(dz, dx)
    const spacing = finish.material === 'metal-panel' ? 0.64 : 0.34
    const stripWidth = finish.material === 'metal-panel' ? 0.022 : 0.026
    const profile = atticWallProfile(building, wall)
    const strips = Array.from({ length: Math.floor(length / spacing) }, (_, index) => ({ offset: spacing / 2 + index * spacing, index }))
    return strips.flatMap(({ offset, index }) => {
      // Fit the entire strip below the same sloping cap as the wall solid.
      const left = Math.max(0, offset - stripWidth / 2), right = Math.min(length, offset + stripWidth / 2)
      const height = profile ? Math.min(wallProfileHeightAt(profile, left), wallProfileHeightAt(profile, right),
        ...profile.filter(p => p.x > left && p.x < right).map(p => p.z)) : wall.heightM
      const blocked = wall.openings.filter((opening) => Math.abs(offset - opening.offsetM) < opening.widthM / 2 + 0.08)
        .map((opening) => ({ start: Math.min(height, Math.max(0, opening.sillM - 0.04)), end: Math.min(height, opening.sillM + opening.heightM + 0.04) })).sort((a, b) => a.start - b.start)
      const segments: Array<{ start: number; end: number }> = []; let cursor = 0
      blocked.forEach((interval) => { if (interval.start > cursor + 0.03) segments.push({ start: cursor, end: interval.start }); cursor = Math.max(cursor, interval.end) })
      if (cursor < height - 0.03) segments.push({ start: cursor, end: height })
      return segments.map((segment, segmentIndex) => <mesh key={`${wall.ref}-batten-${index}-${segmentIndex}`} position={[
        wall.start.x + ux * offset + nx * (wall.thicknessM / 2 + 0.018),
        wall.baseElevationM + (segment.start + segment.end) / 2,
        wall.start.z + uz * offset + nz * (wall.thicknessM / 2 + 0.018),
      ]} rotation={[0, rotation, 0]} castShadow>
        <boxGeometry args={[stripWidth, segment.end - segment.start, 0.038]} />
        <meshStandardMaterial color={shade(finish.colorHex, index % 3 === 0 ? 1.2 : 0.72)} roughness={finish.material === 'metal-panel' ? 0.42 : 0.96} metalness={finish.material === 'metal-panel' ? 0.65 : 0} transparent={Boolean(ghost)} opacity={ghost ? 0.32 : 1} depthWrite={!ghost} />
      </mesh>)
    })
  })}</>
}

function InteriorFloor({ position, width, depth, color }: { position: [number, number, number]; width: number; depth: number; color: string }) {
  const geometry = useMemo(() => metrePlaneGeometry(width, depth), [depth, width])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} position={position} receiveShadow><TexturedMaterial asset={interiorFloorTexture.asset} color={interiorFloorTexture.tint} fallbackColor={color} roughness={0.55} normalScale={0.35} /></mesh>
}

function BarnInteriorWarmth({ ghost }: { ghost?: boolean }) {
  if (ghost) return null
  return <group userData={{ editorOnly: true }}>
    <InteriorFloor position={[0, 0.483, -2]} width={15.7} depth={5.7} color="#a9855d" />
    <InteriorFloor position={[-5, 0.498, 5.5]} width={5.7} depth={8.7} color="#ad8b61" />
    <InteriorFloor position={[-5, 3.483, 5.5]} width={5.7} depth={8.7} color="#987650" />
    <pointLight position={[-5, 2.3, 6]} color="#ffd29a" intensity={18} distance={9} decay={2} />
    <pointLight position={[-5, 5.35, 6.5]} color="#ffd6a3" intensity={14} distance={8} decay={2} />
    <pointLight position={[3.6, 2.15, -1]} color="#ffd09a" intensity={20} distance={10} decay={2} />
  </group>
}

function roofSurfaceMaterial(segment: RoofSegmentModel, selected: boolean, ghost?: boolean) {
  const metallic = segment.finish.material === 'standing-seam-metal'
  return <meshStandardMaterial color={selected ? '#b9e84d' : segment.finish.colorHex} roughness={metallic ? 0.42 : 0.78} metalness={metallic ? 0.58 : 0.04} transparent={Boolean(ghost)} opacity={ghost ? 0.35 : 1} depthWrite={!ghost} />
}

function RoofPanel({ size, position, rotation, planes, cutouts, plumbEnds, children, castShadow = false }: { size: [number, number, number]; position: [number, number, number]; rotation: [number, number, number]; planes: Plane[]; cutouts?: Plane[][]; plumbEnds?: boolean; children: ReactNode; castShadow?: boolean }) {
  const geometry = useMemo(() => clippedRoofBox(size, position, rotation, planes, cutouts, plumbEnds), [...size, ...position, ...rotation, planes, cutouts, plumbEnds])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} castShadow={castShadow}>{children}</mesh>
}

/** Gable slopes extend past exposed walls; at a junction they stop on the adjoining roof surface. */
function GableWing({ building, wing, segment, ghost, selected }: { building: BuildingModel; wing: RoofWing; segment: RoofSegmentModel; ghost?: boolean; selected: boolean }) {
  const selectedRef = useStudioStore((state) => state.selectedRef); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  const bounds = polygonBounds(wing.footprint); const over = wing.overhangM; const pitch = MathUtils.degToRad(segment.pitchDegrees)
  const base = wing.baseElevationM; const ridge = wing.ridgeElevationM; const alongZ = wing.ridgeAxis === 'z'
  const width = bounds.maxX - bounds.minX; const depth = bounds.maxZ - bounds.minZ
  const cx = (bounds.minX + bounds.maxX) / 2; const cz = (bounds.minZ + bounds.maxZ) / 2
  const span = alongZ ? width : depth; const eaveY = base - Math.tan(pitch) * over
  const half = span / 2 + over; const slope = half / Math.cos(pitch); const midY = (eaveY + ridge) / 2
  const roofMaterial = roofSurfaceMaterial(segment, selected, ghost)
  const junction = useMemo(() => gableRoofJunction(building, wing), [building, wing])
  const junctionPlanes = useMemo(() => roofJunctionPlanes(junction), [junction])
  const junctionCutouts = useMemo(() => [...roofJunctionCutouts(building, wing), ...roofWindowCutouts(segment)], [building, wing, segment])
  const panelEdges = { planes: junctionPlanes, cutouts: junctionCutouts, plumbEnds: segment.flushGableWallInsetM !== undefined }
  const gables = useMemo(() => {
    const value = new BufferGeometry()
    const positions = alongZ ? [bounds.minX, base, 0, bounds.maxX, base, 0, cx, ridge, 0] : [0, base, bounds.minZ, 0, base, bounds.maxZ, 0, ridge, cz]
    value.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    value.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, span, 0, span / 2, ridge - base]), 2))
    value.setIndex([0, 1, 2]); value.computeVertexNormals()
    const reversed = value.clone()
    reversed.setIndex([0, 2, 1]); reversed.computeVertexNormals()
    // Each end needs an outward normal, including for shadow-map normal bias.
    return alongZ ? [reversed, value] : [value, reversed]
  }, [alongZ, base, bounds.maxX, bounds.maxZ, bounds.minX, bounds.minZ, cx, cz, ridge, span])
  useEffect(() => () => gables.forEach(geometry => geometry.dispose()), [gables])
  const ends = alongZ ? [bounds.minZ, bounds.maxZ] : [bounds.minX, bounds.maxX]
  const seamSpacing = alongZ ? 0.72 : 0.78
  const seams = segment.finish.material === 'standing-seam-metal' ? Array.from({ length: Math.max(2, Math.floor((alongZ ? depth : width) / seamSpacing)) }, (_, index) => (alongZ ? bounds.minZ : bounds.minX) + seamSpacing / 2 + index * seamSpacing) : []
  const seamMaterial = <meshStandardMaterial color="#151b1c" metalness={0.7} roughness={0.35} transparent={Boolean(ghost)} opacity={ghost ? 0.35 : 1} depthWrite={!ghost} />
  const frameMaterial = <meshStandardMaterial color="#111716" roughness={0.48} />
  return <group>
    <RoofWindows segment={segment} />
    {alongZ ? <>
      <RoofPanel position={[cx - half / 2, midY, cz]} rotation={[0, 0, pitch]} size={[slope, roofPanelThicknessM, depth + over * 2]} {...panelEdges} castShadow>{roofMaterial}</RoofPanel>
      <RoofPanel position={[cx + half / 2, midY, cz]} rotation={[0, 0, -pitch]} size={[slope, roofPanelThicknessM, depth + over * 2]} {...panelEdges} castShadow>{roofMaterial}</RoofPanel>
    </> : <>
      <RoofPanel position={[cx, midY, cz - half / 2]} rotation={[-pitch, 0, 0]} size={[width + over * 2, roofPanelThicknessM, slope]} {...panelEdges} castShadow>{roofMaterial}</RoofPanel>
      <RoofPanel position={[cx, midY, cz + half / 2]} rotation={[pitch, 0, 0]} size={[width + over * 2, roofPanelThicknessM, slope]} {...panelEdges} castShadow>{roofMaterial}</RoofPanel>
    </>}
    {ends.map((value, index) => {
      if (junction?.side === (index === 0 ? 'min' : 'max')) return null
      const outward = index === 0 ? -1 : 1
      value -= outward * gableWallInset(segment, index === 0 ? 'min' : 'max')
      const offset = value + outward * 0.02; const frameOffset = value + outward * 0.06
      const wall = gableEndWall(building, wing, alongZ ? 'z' : 'x', value)
      const gableWall = gableWallsForBuilding(building).find((gable) => gable.segmentRef === wing.ref && gable.side === (index === 0 ? 'min' : 'max'))!
      const finish = resolveGableWallFinish(building, gableWall); const texture = resolveWallTexture(finish); const surface = wallSurface[finish.material]
      const glass = building.architecturalStyle === 'barn' && Boolean(wall) && inferWallOpeningLayout(wall!) === 'full-glass'
      const wallSelected = gableWall.ref === selectedRef
      if (segment.gableGlazing?.[gableWall.side]) return <group key={index} userData={{ semanticRef: gableWall.ref, buildingRef: building.ref }} onPointerDown={(event) => { if (ghost) return; event.stopPropagation(); setSelectedRef(gableWall.ref) }}>
        <GlazedGable building={building} segment={segment} side={gableWall.side} value={offset} claddingDepth={segment.flushGableWallInsetM === undefined ? 0 : ends[index] - offset} finish={finish} selected={wallSelected} ghost={ghost} />
      </group>
      const at = (across: number, y: number, along: number): [number, number, number] => alongZ ? [across, y, along] : [along, y, across]
      const cladding = !glass && !texture && ['charred-timber', 'metal-panel'].includes(finish.material)
      const spacing = finish.material === 'metal-panel' ? 0.64 : 0.34
      const battens = cladding ? Array.from({ length: Math.floor(span / spacing) }, (_, battenIndex) => {
        const acrossOffset = -span / 2 + spacing / 2 + battenIndex * spacing
        const height = (ridge - base) * Math.max(0, 1 - Math.abs(acrossOffset) / (span / 2))
        return { acrossOffset, height, battenIndex }
      }) : []
      return <group key={index} userData={{ semanticRef: gableWall.ref, buildingRef: building.ref }} onPointerDown={(event) => { if (ghost) return; event.stopPropagation(); setSelectedRef(gableWall.ref) }}>
        <mesh geometry={gables[index]} position={alongZ ? [0, 0, offset] : [offset, 0, 0]} castShadow receiveShadow>{glass
          ? <meshStandardMaterial color="#7e999c" transparent opacity={ghost ? 0.2 : 0.43} roughness={0.08} side={DoubleSide} depthWrite={false} />
          : texture
            ? <TexturedMaterial asset={texture.id} rotation={texture.rotation} color={wallSelected ? '#b9e84d' : tintForTexturedFinish(finish.colorHex)} fallbackColor={wallSelected ? '#b9e84d' : finish.colorHex} emissive={wallSelected ? '#6c812f' : '#000000'} emissiveIntensity={wallSelected ? 0.35 : 0} transparent={Boolean(ghost)} opacity={ghost ? 0.33 : 1} depthWrite={!ghost} side={DoubleSide} roughness={surface.roughness} metalness={surface.metalness} />
            : <meshStandardMaterial color={wallSelected ? '#b9e84d' : finish.colorHex} emissive={wallSelected ? '#6c812f' : '#000000'} emissiveIntensity={wallSelected ? 0.35 : 0} roughness={surface.roughness} metalness={surface.metalness} side={DoubleSide} transparent={Boolean(ghost)} opacity={ghost ? 0.35 : 1} depthWrite={!ghost} />}</mesh>
        {battens.map(({ acrossOffset, height, battenIndex }) => <mesh key={`gable-batten-${battenIndex}`} position={at((alongZ ? cx : cz) + acrossOffset, base + height / 2, frameOffset)} castShadow>
          <boxGeometry args={alongZ ? [finish.material === 'metal-panel' ? 0.022 : 0.026, height, 0.038] : [0.038, height, finish.material === 'metal-panel' ? 0.022 : 0.026]} />
          <meshStandardMaterial color={wallSelected ? '#b9e84d' : shade(finish.colorHex, battenIndex % 3 === 0 ? 1.2 : 0.72)} roughness={surface.roughness} metalness={surface.metalness} transparent={Boolean(ghost)} opacity={ghost ? 0.32 : 1} depthWrite={!ghost} />
        </mesh>)}
        {glass && [-span / 4, 0, span / 4].map((mullion, mullionIndex) => {
          const height = mullion === 0 ? ridge - base : (ridge - base) / 2
          return <mesh key={mullionIndex} position={at((alongZ ? cx : cz) + mullion, base + height / 2, frameOffset)}><boxGeometry args={alongZ ? [0.075, height, 0.1] : [0.1, height, 0.075]} />{frameMaterial}</mesh>
        })}
        {glass && <mesh position={at(alongZ ? cx : cz, base, frameOffset)}><boxGeometry args={alongZ ? [span, 0.09, 0.1] : [0.1, 0.09, span]} />{frameMaterial}</mesh>}
      </group>
    })}
    {(['min', 'max'] as const).map(side => {
      const recess = segment.gableRecess?.[side]
      if (!recess || junction?.side === side) return null
      const edge = side === 'min' ? ends[0] : ends[1]
      const center = edge + (side === 'min' ? 1 : -1) * recess.depthM / 2
      const at = (across: number, y: number): [number, number, number] => alongZ ? [across, y, center] : [center, y, across]
      const middle = alongZ ? cx : cz
      const lining = recessSideLayout(building, segment, side)
      const sideColor = recess.sideColorHex ?? recess.soffitColorHex
      const sideHeight = base - recess.baseElevationM
      const sideBattens = recess.sideColorHex ? recessSideBattenOffsets(lining.depth) : []
      return <group key={`recess-${side}`} userData={{ semanticRef: `${segment.ref}/recess/${side}` }}>
        <mesh position={at(middle, recess.baseElevationM + .015)} receiveShadow>
          <boxGeometry args={alongZ ? [span, .06, recess.depthM] : [recess.depthM, .06, span]} />
          <meshStandardMaterial color={recess.soffitColorHex} roughness={.9} />
        </mesh>
        {Array.from({ length: Math.floor(span / .15) }, (_, i) => <mesh key={`deck-joint-${i}`} position={at(middle - span / 2 + (i + 1) * .15, recess.baseElevationM + .047)}>
          <boxGeometry args={alongZ ? [.006, .003, recess.depthM] : [recess.depthM, .003, .006]} />
          <meshStandardMaterial color="#796048" roughness={1} />
        </mesh>)}
        {[-1, 1].map(sign => <group key={sign}>
          <mesh position={at(middle + sign * span / 4, (base + ridge) / 2 - .14)} rotation={alongZ ? [0, 0, -sign * pitch] : [sign * pitch, 0, 0]} receiveShadow>
            <boxGeometry args={alongZ ? [span / 2 / Math.cos(pitch), .04, recess.depthM] : [recess.depthM, .04, span / 2 / Math.cos(pitch)]} />
            <meshStandardMaterial color={recess.soffitColorHex} roughness={.85} />
          </mesh>
          <mesh position={alongZ ? [middle + sign * span / 2, (base + recess.baseElevationM) / 2, lining.center] : [lining.center, (base + recess.baseElevationM) / 2, middle + sign * span / 2]} castShadow receiveShadow>
            <boxGeometry args={alongZ ? [lining.thickness, sideHeight, lining.depth] : [lining.depth, sideHeight, lining.thickness]} />
            {recessSideFaceColors(sideColor, recess.sideExteriorColorHex, alongZ, sign).map((color, face) =>
              <meshStandardMaterial key={face} attach={`material-${face}`} color={color} roughness={.9} />)}
          </mesh>
          {sideBattens.map((offset, battenIndex) => <mesh key={`side-batten-${battenIndex}`} position={alongZ
            ? [middle + sign * span / 2 - sign * (lining.thickness / 2 + .018), (base + recess.baseElevationM) / 2, lining.center + offset]
            : [lining.center + offset, (base + recess.baseElevationM) / 2, middle + sign * span / 2 - sign * (lining.thickness / 2 + .018)]} castShadow>
            <boxGeometry args={alongZ ? [.038, sideHeight, .026] : [.026, sideHeight, .038]} />
            <meshStandardMaterial color={shade(sideColor, battenIndex % 3 === 0 ? 1.2 : .72)} roughness={.96} />
          </mesh>)}
        </group>)}
      </group>
    })}
    {segment.gableFrame && (['min', 'max'] as const).filter((side) => side !== junction?.side).map((side) =>
      <GableFrame key={`portal-${side}`} building={building} segment={segment} side={side} selected={selected} ghost={ghost} />)}
    {seams.flatMap((along) => alongZ ? [
      <RoofPanel key={`a-${along}`} position={[cx - half / 2, midY + 0.12, along]} rotation={[0, 0, pitch]} size={[slope, 0.025, 0.032]} {...panelEdges}>{seamMaterial}</RoofPanel>,
      <RoofPanel key={`b-${along}`} position={[cx + half / 2, midY + 0.12, along]} rotation={[0, 0, -pitch]} size={[slope, 0.025, 0.032]} {...panelEdges}>{seamMaterial}</RoofPanel>,
    ] : [
      <RoofPanel key={`a-${along}`} position={[along, midY + 0.12, cz - half / 2]} rotation={[-pitch, 0, 0]} size={[0.032, 0.025, slope]} {...panelEdges}>{seamMaterial}</RoofPanel>,
      <RoofPanel key={`b-${along}`} position={[along, midY + 0.12, cz + half / 2]} rotation={[pitch, 0, 0]} size={[0.032, 0.025, slope]} {...panelEdges}>{seamMaterial}</RoofPanel>,
    ])}
  </group>
}

/** Flat or hip roof segment drawn from the same segment numbers the height tools report. */
function SegmentRoof({ wing, segment, ghost, selected }: { wing: RoofWing; segment: RoofSegmentModel; ghost?: boolean; selected: boolean }) {
  const bounds = polygonBounds(wing.footprint); const width = bounds.maxX - bounds.minX; const depth = bounds.maxZ - bounds.minZ
  const cx = (bounds.minX + bounds.maxX) / 2; const cz = (bounds.minZ + bounds.maxZ) / 2; const over = wing.overhangM; const pitch = MathUtils.degToRad(segment.pitchDegrees)
  const eaveY = wing.baseElevationM - Math.tan(pitch) * over
  const hipGeometry = useMemo(() => {
    const value = new BufferGeometry()
    value.setAttribute('position', new BufferAttribute(new Float32Array([
      bounds.minX - over, eaveY, bounds.minZ - over, bounds.maxX + over, eaveY, bounds.minZ - over,
      bounds.maxX + over, eaveY, bounds.maxZ + over, bounds.minX - over, eaveY, bounds.maxZ + over,
      cx, wing.ridgeElevationM, cz,
    ]), 3)); value.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]); value.computeVertexNormals(); return value
  }, [bounds.maxX, bounds.maxZ, bounds.minX, bounds.minZ, cx, cz, eaveY, over, wing.ridgeElevationM])
  useEffect(() => () => hipGeometry.dispose(), [hipGeometry])
  if (segment.type === 'flat') return <mesh position={[cx, wing.baseElevationM + 0.12, cz]} castShadow><boxGeometry args={[width + over * 2, 0.24, depth + over * 2]} />{roofSurfaceMaterial(segment, selected, ghost)}</mesh>
  return <mesh geometry={hipGeometry} castShadow>{roofSurfaceMaterial(segment, selected, ghost)}</mesh>
}

/** Roofs are drawn segment by segment from the roofWings adapter over roof.segments, so the picture matches heights and sun occlusion. */
function Roof({ building, selected, yOffset, ghost }: { building: BuildingModel; selected: boolean; yOffset: number; ghost?: boolean }) {
  const wings = useMemo(() => roofWings(building), [building])
  const selectedRef = useStudioStore((state) => state.selectedRef); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  return <group position={[0, yOffset, 0]} userData={{ semanticRef: building.roof.ref, buildingRef: building.ref }}>
    {wings.map((wing) => {
      const segment = building.roof.segments.find((item) => item.ref === wing.ref) ?? building.roof.segments[0]
      const highlighted = selected || selectedRef === wing.ref
      return <group key={wing.ref} userData={{ semanticRef: wing.ref, buildingRef: building.ref }} onPointerDown={(event) => { event.stopPropagation(); if (!ghost) setSelectedRef(wing.ref) }}>
        {segment.canopy?.slats ? <Pergola segment={segment} selected={highlighted} ghost={ghost} /> : segment.type === 'gable' ? <GableWing building={building} wing={wing} segment={segment} ghost={ghost} selected={highlighted} /> : <SegmentRoof wing={wing} segment={segment} ghost={ghost} selected={highlighted} />}
        {segment.type === 'flat' && segment.terrace && <RoofTerrace building={building} segment={segment} selected={highlighted} ghost={ghost} />}
        {segment.type === 'flat' && segment.canopy && !segment.canopy.slats && <RoofCanopy segment={segment} selected={highlighted} ghost={ghost} />}
      </group>
    })}
  </group>
}

function FinishSurface({ footprint, y, refValue, buildingRef, color }: { footprint: Polygon2; y: number; refValue: string; buildingRef: string; color: string }) {
  const geometry = useMemo(() => localPolygonGeometry(footprint), [footprint])
  useEffect(() => () => geometry.dispose(), [geometry])
  const selectedRef = useStudioStore((state) => state.selectedRef); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  return <mesh geometry={geometry} position={[0, y, 0]} userData={{ semanticRef: refValue, buildingRef }} onPointerDown={(event) => { event.stopPropagation(); setSelectedRef(refValue) }}><meshStandardMaterial color={selectedRef === refValue ? '#b9e84d' : color} side={DoubleSide} roughness={0.75} /></mesh>
}

function AtticCeilingSurface({ building, storey, finish, footprint, explodeOffset }: { building: BuildingModel; storey: StoreyModel; finish: CeilingFinishModel; footprint: Polygon2; explodeOffset: number }) {
  const geometry = useMemo(() => ceilingGeometry(building, storey, footprint, storey.clearHeightM, false, finish.elevationM - storey.elevationM - finish.thicknessM), [building, storey, footprint, finish])
  useEffect(() => () => geometry.dispose(), [geometry])
  const selectedRef = useStudioStore((state) => state.selectedRef); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  return <mesh geometry={geometry} position={[0, storey.elevationM + storey.level * explodeOffset, 0]} userData={{ semanticRef: finish.ref, buildingRef: building.ref }} onPointerDown={(event) => { event.stopPropagation(); setSelectedRef(finish.ref) }}><meshStandardMaterial color={selectedRef === finish.ref ? '#b9e84d' : '#d8d5c8'} side={DoubleSide} roughness={0.75} /></mesh>
}

function PlatformsAndFinishes({ building, explodeOffset }: { building: BuildingModel; explodeOffset: number }) {
  return <>{building.platforms.map((platform) => {
    const storey = building.storeys.find((item) => item.platformRefs.includes(platform.ref)); return <FinishSurface key={platform.ref} footprint={platform.footprint} y={platform.elevationM + (storey?.level ?? 0) * explodeOffset} refValue={platform.ref} buildingRef={building.ref} color="#a18a66" />
  })}{building.ceilingFinishes.map((finish) => {
    const space = building.spaces.find((item) => item.ref === finish.spaceRef); const storey = building.storeys.find((item) => item.ceilingFinishRefs.includes(finish.ref)); if (!space) return null
    if (storey?.kneeWallHeightM !== undefined) return <AtticCeilingSurface key={finish.ref} building={building} storey={storey} finish={finish} footprint={spaceFootprint(building, space)} explodeOffset={explodeOffset} />
    return <FinishSurface key={finish.ref} footprint={spaceFootprint(building, space)} y={finish.elevationM + (storey?.level ?? 0) * explodeOffset} refValue={finish.ref} buildingRef={building.ref} color="#d8d5c8" />
  })}</>
}

function SpaceOverlay({ building, spaceRef, explodedOffset, explode }: { building: BuildingModel; spaceRef: string; explodedOffset: number; explode: boolean }) {
  const selectedRef = useStudioStore((state) => state.selectedRef); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  const space = building.spaces.find((item) => item.ref === spaceRef)!; const storey = building.storeys.find((item) => item.spaceRefs.includes(space.ref))!
  const footprint = useMemo(() => spaceFootprint(building, space), [building, space])
  const geometry = useMemo(() => localPolygonGeometry(footprint), [footprint])
  useEffect(() => () => geometry.dispose(), [geometry])
  const centroid = polygonCentroid(footprint); const bounds = buildingLocalBounds(building)
  const buildingCenter = { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 }
  const storeySpaces = storey.spaceRefs.filter((ref) => building.spaces.some((item) => item.ref === ref)); const roomIndex = Math.max(0, storeySpaces.indexOf(space.ref))
  let directionX = centroid.x - buildingCenter.x; let directionZ = centroid.z - buildingCenter.z
  if (Math.hypot(directionX, directionZ) < 0.25) {
    const angle = -Math.PI / 4 + roomIndex * (Math.PI * 2 / Math.max(1, storeySpaces.length))
    directionX = Math.cos(angle); directionZ = Math.sin(angle)
  }
  const magnitude = Math.hypot(directionX, directionZ) || 1
  const roomOffset = explode ? { x: directionX / magnitude * ROOM_EXPLODE_DISTANCE_M, z: directionZ / magnitude * ROOM_EXPLODE_DISTANCE_M } : { x: 0, z: 0 }
  const y = storey.elevationM + 0.024 + storey.level * explodedOffset
  const outline = [...footprint, footprint[0]].map((point) => new Vector3(point.x + roomOffset.x, y + 0.035, point.z + roomOffset.z))
  return <>
    {explode && <DreiLine points={[new Vector3(centroid.x, y + 0.04, centroid.z), new Vector3(centroid.x + roomOffset.x, y + 0.04, centroid.z + roomOffset.z)]} color="#7d948b" lineWidth={1} transparent opacity={0.7} depthTest={false} />}
    <group position={[roomOffset.x, y, roomOffset.z]}>
      <mesh geometry={geometry} userData={{ semanticRef: space.ref, buildingRef: building.ref, explodedRoom: explode }} onPointerDown={(event) => { event.stopPropagation(); setSelectedRef(space.ref) }}>
        <meshBasicMaterial color={selectedRef === space.ref ? '#b9e84d' : '#72c6b7'} transparent opacity={explode ? 0.56 : selectedRef === space.ref ? 0.42 : 0.12} side={DoubleSide} depthWrite={false} />
      </mesh>
      {explode && <Html position={[centroid.x, 0.42, centroid.z]} center zIndexRange={[12, 0]}>
        <div className="exploded-room-label" aria-label={`${space.name}, ${storey.name}`} data-space-ref={space.ref} data-storey-ref={storey.ref}>
          <span>{storey.name}</span><strong>{space.name}</strong>
        </div>
      </Html>}
    </group>
    {explode && <DreiLine points={outline} color="#b9e84d" lineWidth={1.6} transparent opacity={0.88} depthTest={false} />}
  </>
}

function SpaceOverlays({ building, explodedOffset, explode }: { building: BuildingModel; explodedOffset: number; explode: boolean }) {
  return <>{building.spaces.map((space) => <SpaceOverlay key={space.ref} building={building} spaceRef={space.ref} explodedOffset={explodedOffset} explode={explode} />)}</>
}

const buildingCornersWorld = (building: BuildingModel, position = building.position) => {
  const bounds = buildingLocalBounds(building); const rotation = MathUtils.degToRad(building.rotationDegrees); const c = Math.cos(rotation); const s = Math.sin(rotation)
  return [{ x: bounds.minX, z: bounds.minZ }, { x: bounds.maxX, z: bounds.minZ }, { x: bounds.maxX, z: bounds.maxZ }, { x: bounds.minX, z: bounds.maxZ }].map((point) => ({ x: position.x + point.x * c + point.z * s, z: position.z - point.x * s + point.z * c }))
}

const placementValid = (project: ProjectV2, building: BuildingModel, position: { x: number; z: number }) => {
  const corners = buildingCornersWorld(building, position)
  const constructionParcels = landUseAreas(project).filter((zone) => zone.landRole === 'construction')
  if (!corners.every((corner) => constructionParcels.some((parcel) => pointInPolygon(corner, parcel.boundary)))) return false
  return project.buildings.filter((other) => other.ref !== building.ref).every((other) => {
    const b = buildingCornersWorld(other); const ax = corners.map((p) => p.x); const az = corners.map((p) => p.z); const bx = b.map((p) => p.x); const bz = b.map((p) => p.z)
    return Math.max(...ax) <= Math.min(...bx) || Math.min(...ax) >= Math.max(...bx) || Math.max(...az) <= Math.min(...bz) || Math.min(...az) >= Math.max(...bz)
  })
}

/** Continue the same bedroom partition vertically to the living roof's underside. */
function LivingVoidWall({ building, wall, wing, yOffset, ghost }: { building: BuildingModel; wall: WallModel; wing: RoofWing; yOffset: number; ghost?: boolean }) {
  const selectedRef = useStudioStore((state) => state.selectedRef); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  const geometry = useMemo(() => {
    const bottom = wall.baseElevationM + wall.heightM
    const height = Math.max(0, wing.ridgeElevationM - bottom)
    // At the ridge junction the wall straddles both wings; clip only to the two roof slopes.
    const roofSlopes = gableVolumePlanes(wing, -0.1).slice(4)
    const value = clippedRoofBox([wall.thicknessM, height, Math.abs(wall.end.z - wall.start.z)],
      [wall.start.x, bottom + height / 2, (wall.start.z + wall.end.z) / 2], [0, 0, 0], roofSlopes)
    const positions = value.getAttribute('position')
    const uvs = Array.from({ length: positions.count }, (_, i) => [positions.getZ(i) - Math.min(wall.start.z, wall.end.z), positions.getY(i) - wall.baseElevationM]).flat()
    value.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
    return value
  }, [wall, wing])
  useEffect(() => () => geometry.dispose(), [geometry])
  const finish = resolveWallFinish(wall, building.architecturalStyle)
  const texture = resolveWallTexture(finish); const surface = wallSurface[finish.material]
  const selected = selectedRef === wall.ref
  return <mesh geometry={geometry} position={[0, yOffset, 0]} castShadow receiveShadow userData={{ semanticRef: wall.ref, buildingRef: building.ref, livingVoidPartition: true }} onPointerDown={(event) => { if (ghost) return; event.stopPropagation(); setSelectedRef(wall.ref) }}>
    {texture ? <TexturedMaterial asset={texture.id} rotation={texture.rotation} color={selected ? '#b9e84d' : tintForTexturedFinish(finish.colorHex)} fallbackColor={finish.colorHex} roughness={surface.roughness} metalness={surface.metalness} transparent={Boolean(ghost)} opacity={ghost ? 0.35 : 1} depthWrite={!ghost} />
      : <meshStandardMaterial color={selected ? '#b9e84d' : finish.colorHex} roughness={surface.roughness} metalness={surface.metalness} transparent={Boolean(ghost)} opacity={ghost ? 0.35 : 1} depthWrite={!ghost} />}
  </mesh>
}

function Building({ project, building, ghost, observation = false, onGeometry }: { project: ProjectV2; building: BuildingModel; ghost?: boolean; observation?: boolean; onGeometry?: (root: Group, building: BuildingModel) => void }) {
  const solids = useGeneratedSolids(project, building); const selectedRef = useStudioStore((state) => observation ? null : state.selectedRef); const transformMode = useStudioStore((state) => state.transformMode)
  const viewerMode = useStudioStore((state) => state.viewerMode); const explode = useStudioStore((state) => !observation && state.explodeStoreys)
  const commitCommand = useStudioStore((state) => state.commitCommand); const setToast = useStudioStore((state) => state.setToast); const repositioningRef = useStudioStore((state) => state.repositioningRef); const endReposition = useStudioStore((state) => state.endReposition)
  const group = useRef<Group>(null); const invalid = useRef(false); const selected = selectedRef === building.ref
  const detailedBarn = isLShapedBarn(building) || building.architecturalStyle === 'barn' && Boolean(building.interiorSource)
  const explodedOffset = explode ? STOREY_EXPLODE_GAP_M : 0
  useEffect(() => {
    if (group.current && solids.length) onGeometry?.(group.current, building)
  }, [solids, building, onGeometry])
  const terrainOffset = buildingGroundOffset(building, TERRAIN_SURFACE_Y)
  const offsetFor = (ref: string) => {
    const storey = building.storeys.find((item) => item.wallRefs.includes(ref) || item.baseSlabRef === ref)
    return (storey?.level ?? 0) * explodedOffset
  }
  const roofOffset = explode ? (Math.max(...building.storeys.map((storey) => storey.level)) + 1) * explodedOffset : 0
  return <>
    <group ref={group} position={[building.position.x, terrainOffset, building.position.z]} rotation={[0, MathUtils.degToRad(building.rotationDegrees), 0]} userData={{ semanticRef: building.ref, buildingRef: building.ref, captureRoot: true, captureSource: ghost ? 'ghost' : 'committed' }} onDoubleClick={(event) => { event.stopPropagation(); useStudioStore.getState().setSelectedRef(building.ref) }}>
      {solids.map((solid) => <GeneratedMesh key={solid.ref} solid={solid} selected={selectedRef === solid.ref} buildingRef={building.ref} style={building.architecturalStyle} slab={building.slabs.find((slab) => slab.ref === solid.ref)} wall={building.walls.find((wall) => wall.ref === solid.ref)} yOffset={offsetFor(solid.ref)} ghost={ghost} />)}
      {detailedBarn && <BarnGlazing building={building} ghost={ghost} />}
      {detailedBarn && <BarnCladding building={building} ghost={ghost} />}
      {isLShapedBarn(building) && !building.interiorSource && <BarnInteriorWarmth ghost={ghost} />}
      {!ghost && building.walls.filter(wall => wall.openings.some(opening => opening.concealed)).map(wall => <group key={`concealed/${wall.ref}`} position={[wall.start.x,wall.baseElevationM,wall.start.z]} rotation={[0,-Math.atan2(wall.end.z-wall.start.z,wall.end.x-wall.start.x),0]}>{wall.openings.filter(opening => opening.concealed).map(opening => <ConcealedDoor key={opening.ref} opening={opening} wallHeight={wall.heightM} />)}</group>)}
      {!ghost && building.stairs?.filter(stair => stair.finish).map(stair => {
        const lower = building.storeys.find(s => s.ref === stair.fromStoreyRef)!
        const upper = building.storeys.find(s => s.ref === stair.toStoreyRef)!
        return <Staircase key={stair.ref} stairs={stair} rise={upper.elevationM-lower.elevationM} base={lower.elevationM} plan={false} opening={uStairOpening(building, stair)} />
      })}
      {!ghost && building.furniture?.map((item) => <group key={item.ref} userData={{ semanticRef: item.ref, buildingRef: building.ref }} onClick={event => { if (event.delta < 5 && viewerMode === 'edit') { event.stopPropagation(); useStudioStore.getState().setSelectedRef(item.ref) } }} position={[item.position.x, (item.elevationM ?? 0) + (building.storeys.find((s) => s.ref === item.storeyRef)?.elevationM ?? 0) + (building.storeys.find((s) => s.ref === item.storeyRef)?.level ?? 0) * explodedOffset, item.position.z]} rotation={[0, item.rotationDegrees * Math.PI / 180, 0]}><ProductModel item={item} building={building} mobile={window.innerWidth <= 900} />{selectedRef === item.ref && <mesh position-y={item.heightM / 2}><boxGeometry args={[item.widthM + 0.025, item.heightM + 0.025, item.depthM + 0.025]} /><meshBasicMaterial color='#b9e84d' wireframe depthTest={false} /></mesh>}</group>)}
      <Roof building={building} selected={selectedRef === building.roof.ref} yOffset={roofOffset} ghost={ghost} />
      {livingVoidPartitions(building).map(({ wall, wing }) => <LivingVoidWall key={wall.ref} building={building} wall={wall} wing={wing} yOffset={offsetFor(wall.ref)} ghost={ghost} />)}
      {!ghost && <InteriorFinishes building={building} explodeOffset={explodedOffset} roofOffset={roofOffset} />}
      {!ghost && <>{!observation && <SpaceOverlays building={building} explodedOffset={explodedOffset} explode={explode} />}<PlatformsAndFinishes building={building} explodeOffset={explodedOffset} /></>}
    </group>
    {selected && repositioningRef === building.ref && !ghost && viewerMode === 'edit' && group.current && <TransformControls object={group.current} mode={transformMode === 'scale' ? 'translate' : transformMode} showY={false} userData={{ editorOnly: true }}
      onObjectChange={() => {
        if (!group.current) return
        invalid.current = !placementValid(project, building, { x: group.current.position.x, z: group.current.position.z })
        group.current.traverse((object) => { if (object instanceof Mesh && object.material instanceof MeshStandardMaterial) object.material.emissive.set(invalid.current ? '#8b161d' : '#000000') })
      }}
      onMouseUp={() => {
        if (!group.current) return
        if (invalid.current) { group.current.position.set(building.position.x, terrainOffset, building.position.z); setToast('Placement reverted: collision, missing site support, or out-of-site footprint.') }
        else commitCommand({ type: 'building.update', action: 'move', buildingRef: building.ref, position: { x: group.current.position.x, z: group.current.position.z }, rotationDegrees: MathUtils.radToDeg(group.current.rotation.y) })
        endReposition()
      }} />}
  </>
}

const PLANNING_TINT_Y = 0.055

function ParcelSurface({ boundary, landRole, planning = false, holes }: { boundary: Polygon2; landRole: 'construction' | 'agricultural'; planning?: boolean; holes: Polygon2[] }) {
  const geometry = useMemo(() => excavatedGroundGeometry(boundary, holes), [boundary, holes])
  const edges = useMemo(() => new EdgesGeometry(geometry, 1), [geometry])
  useEffect(() => () => { edges.dispose(); geometry.dispose() }, [edges, geometry])
  const construction = landRole === 'construction'
  const fill = construction
    ? planning ? '#e6a348' : '#829665'
    : '#627b50'
  return <group>
    <mesh geometry={geometry} position={[0, TERRAIN_SURFACE_Y + (planning ? PLANNING_TINT_Y : 0.006), 0]} renderOrder={1} receiveShadow>
      <meshStandardMaterial color={fill} transparent opacity={construction ? planning ? 0.58 : 0.34 : 0.82} roughness={1} side={DoubleSide} depthWrite={false} />
    </mesh>
    <lineSegments geometry={edges} position={[0, TERRAIN_SURFACE_Y + (planning ? 0.065 : 0.012), 0]} renderOrder={2}>
      <lineBasicMaterial color={construction ? '#526b45' : '#4d6841'} transparent opacity={construction ? 0.95 : 0.88} depthWrite={false} />
    </lineSegments>
  </group>
}

function RoadEntranceMarker({ entrance }: { entrance: SiteEntranceModel }) {
  const start = entrance.start; const end = entrance.end
  const centerX = (start.x + end.x) / 2; const centerZ = (start.z + end.z) / 2
  const length = Math.hypot(end.x - start.x, end.z - start.z); const angle = -Math.atan2(end.z - start.z, end.x - start.x)
  const markerColor = '#e9b92f'
  return <group position={[centerX, groundContactY(), centerZ]} rotation={[0, angle, 0]} userData={{ semanticRef: entrance.ref }}>
    <mesh position-y={groundedBoxCenterY(0.07)} renderOrder={5} receiveShadow><boxGeometry args={[length, 0.07, 0.72]} /><meshStandardMaterial color={markerColor} emissive={markerColor} emissiveIntensity={0.14} roughness={0.72} /></mesh>
    {[-length / 2, length / 2].map((offset, index) => <mesh key={index} position={[offset, 0.43, 0]} castShadow><cylinderGeometry args={[0.09, 0.11, 0.86, 10]} /><meshStandardMaterial color="#f7d568" roughness={0.62} /></mesh>)}
    <Html center position={[0, 1.25, 0]} distanceFactor={15} zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
      <span className="site-entrance-label">{entrance.name}</span>
    </Html>
  </group>
}

function TerrainAndSite({ project, observation = false }: { project: ProjectV2; observation?: boolean }) {
  const holes = useMemo(() => gardenExcavations(project), [project])
  const boundaryGeometry = useMemo(() => excavatedGroundGeometry(project.site.boundary, holes), [project.site.boundary, holes])
  const neighbouringGround = useMemo(() => {
    const trees = project.landscape.plants.filter((plant) => plant.surveyHandle && plant.placementRole === 'context')
    if (!trees.length) return null
    const minX = Math.min(...trees.map((tree) => tree.position.x)) - 8; const maxX = Math.max(...trees.map((tree) => tree.position.x)) + 8
    const minZ = Math.min(...trees.map((tree) => tree.position.z)) - 8; const maxZ = Math.max(...trees.map((tree) => tree.position.z)) + 8
    return localPolygonGeometry([{ x: minX, z: minZ }, { x: maxX, z: minZ }, { x: maxX, z: maxZ }, { x: minX, z: maxZ }])
  }, [project.landscape.plants])
  useEffect(() => () => boundaryGeometry.dispose(), [boundaryGeometry])
  useEffect(() => () => neighbouringGround?.dispose(), [neighbouringGround])
  return <group userData={{ semanticRef: 'site' }}>
    {neighbouringGround && <mesh geometry={neighbouringGround} position={[0, TERRAIN_SURFACE_Y - 0.01, 0]} receiveShadow userData={{ contextOnly: true }}><TexturedMaterial asset={terrainTexture.asset} color="#727b60" fallbackColor="#727b60" roughness={1} side={DoubleSide} normalScale={0.4} /></mesh>}
    <mesh geometry={boundaryGeometry} position={[0, TERRAIN_SURFACE_Y, 0]} receiveShadow userData={{ semanticRef: 'site/terrain' }}><TexturedMaterial asset={terrainTexture.asset} color={terrainTexture.tint} fallbackColor={REAL.soil} roughness={1} side={DoubleSide} normalScale={0.4} /></mesh>
    {!observation && landUseAreas(project).map((zone) => <ParcelSurface key={zone.ref} holes={holes} boundary={zone.boundary} landRole={zone.landRole} planning={Boolean(zone.code)} />)}
    {!observation && (usesDraftPlan(project) || project.site.parcels.some((parcel) => parcel.landUseZones?.some((zone) => zone.sourceRef === 'source/mpzp-boundary-v2'))) && <group userData={{ semanticRef: 'site/zoning' }}>
      <DreiLine points={(usesDraftPlan(project) ? draftZoningBoundary : zielonkiZoningBoundary).map((point) => [point.x, 0.12, point.z] as [number, number, number])} color="#ffc15a" lineWidth={3} dashed dashSize={0.65} gapSize={0.3} depthTest={false} renderOrder={12} />
    </group>}
    {project.site.fences?.map(fence => <SiteFence key={fence.ref} {...fence} semanticRef={fence.ref} />)}
    {project.site.entrances.map((entrance) => {
      if (!entrance.gate) return observation ? null : <RoadEntranceMarker key={entrance.ref} entrance={entrance} />
      const { start, end } = entrance, length = Math.hypot(end.x - start.x, end.z - start.z)
      const inward = pointInPolygon({ x: (start.x + end.x) / 2 - (end.z - start.z) / length * 0.1, z: (start.z + end.z) / 2 + (end.x - start.x) / length * 0.1 }, project.site.boundary)
      return <SiteFence key={entrance.ref} start={inward ? start : end} end={inward ? end : start} {...entrance.gate} material="gate" semanticRef={entrance.ref} />
    })}
  </group>
}

const zoneColor: Record<LandscapeZone['kind'], string> = { lawn: '#738e55', terrace: '#c5b99b', path: '#c1b695', driveway: '#a69f8f', bed: '#684f44', 'rain-garden': '#4f8075', vegetable: '#66834d' }

function ZoneSurface({ zone }: { zone: LandscapeZone }) {
  const project = useStudioStore(state => state.project)
  const holes = useMemo(() => gardenExcavations(project), [project])
  const selectedRef = useStudioStore((state) => state.selectedRef); const setSelectedRef = useStudioStore((state) => state.setSelectedRef); const month = useStudioStore((state) => state.month)
  const repositioningRef = useStudioStore((state) => state.repositioningRef); const commitCommand = useStudioStore((state) => state.commitCommand); const endReposition = useStudioStore((state) => state.endReposition); const setToast = useStudioStore((state) => state.setToast)
  const geometry = useMemo(() => excavatedGroundGeometry(zone.footprint, holes), [zone.footprint, holes])
  useEffect(() => () => geometry.dispose(), [geometry])
  // Finished surfaces are a render skin on the flat visible terrain, not a
  // second elevation model. Ground-bound solids use exact contact at y = 0.
  const y = groundSurfaceY() - (zone.kind === 'lawn' ? 0.001 : 0)
  // Keep coplanar finishes stable in distant garden views without raising physical ground.
  const surfaceDepth = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }
  const selected = selectedRef === zone.ref; const texture = resolveZoneTexture(zone); const grass = texture?.id === 'leafy-grass'; const group = useRef<Group>(null)
  const gardenGravel = texture?.id === 'river-pebbles' && (zone.ref.startsWith('zone/kitchen-garden/') || zone.ref === 'zone/fire-lounge/approach')
  const loungePaving = texture?.id === 'concrete-tiles' && zone.ref === 'zone/fire-lounge/apron'
  return <><group ref={group} position={[0, y, 0]} userData={{ semanticRef: zone.ref }}>
    <mesh geometry={geometry} renderOrder={zone.kind === 'lawn' ? 2 : 3} receiveShadow onPointerDown={(event) => { event.stopPropagation(); setSelectedRef(zone.ref) }}>{gardenGravel
      ? <FineGardenGravelMaterial selected={selected} depthOffset={-4} />
      : loungePaving ? <GardenPavingMaterial selected={selected} depthOffset={-4} />
      : texture
      ? <TexturedMaterial asset={texture.id} color={selected ? '#b9e84d' : zoneTintFor(zone, month)} fallbackColor={selected ? '#b9e84d' : zoneColor[zone.kind]} transparent roughness={grass ? 1 : 0.9} side={DoubleSide} normalScale={grass ? 0.5 : 0.7} {...surfaceDepth} />
      : <meshStandardMaterial color={selected ? '#b9e84d' : zoneColor[zone.kind]} roughness={0.95} transparent side={DoubleSide} {...surfaceDepth} />}</mesh>
  </group>{selected && !zone.locked && repositioningRef === zone.ref && group.current && <TransformControls object={group.current} mode="translate" showY={false} userData={{ editorOnly: true }} onMouseUp={() => {
    if (!group.current) return
    try { commitCommand({ type: 'landscape.update', action: 'move', zoneRef: zone.ref, delta: { x: group.current.position.x, z: group.current.position.z } }) }
    catch (error) { group.current.position.set(0, y, 0); setToast(error instanceof Error ? error.message : 'Landscape zone move could not be applied.') }
    finally { endReposition() }
  }} />}</>
}

function Landscape({ project }: { project: ProjectV2 }) {
  const selectedRef = useStudioStore((state) => state.selectedRef); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  return <>{project.landscape.zones.map((zone) => <ZoneSurface key={zone.ref} zone={zone} />)}
    {project.landscape.plants.map((plant) => <Plant key={plant.ref} plant={plant} project={project} selected={selectedRef === plant.ref} onSelect={() => setSelectedRef(plant.ref)} />)}</>
}

function Plant({ plant, project, selected, onSelect, ghost = false }: { plant: PlantModel; project: ProjectV2; selected: boolean; onSelect: () => void; ghost?: boolean }) {
  const month = useStudioStore((state) => state.month); const repositioningRef = useStudioStore((state) => state.repositioningRef); const commitCommand = useStudioStore((state) => state.commitCommand); const endReposition = useStudioStore((state) => state.endReposition); const setToast = useStudioStore((state) => state.setToast)
  const treesVisible = useStudioStore(state => state.treesVisible)
  const y = groundContactY(); const group = useRef<Group>(null)
  if (plant.kind === 'tree' && !treesVisible) return null
  return <><group ref={group} position={[plant.position.x, y, plant.position.z]} userData={{ semanticRef: plant.ref }} onPointerDown={(event) => { event.stopPropagation(); if (!ghost) onSelect() }}>
    {plant.kind === 'grass' ? <OrnamentalGrass height={plant.matureHeightM} width={plant.canopyM} seed={plantVisualSeed(plant.ref)} selected={selected} ghost={ghost} /> : plant.species.startsWith('Thuja ') ? <ThujaPlant plant={plant} selected={selected} ghost={ghost} /> : /^(Hydrangea|Lavandula)/.test(plant.species) ? <FloweringBorderPlant plant={plant} month={month} selected={selected} ghost={ghost} /> : plant.surveyHandle ? <SurveyTreeVisual plant={plant} month={month} selected={selected} ghost={ghost} /> : hasFruitTreeVisual(plant) ? <FruitTreeVisual plant={plant} month={month} selected={selected} ghost={ghost} /> : <SurveyTreeVisual plant={plant} month={month} selected={selected} ghost={ghost} />}
  </group>{selected && !ghost && repositioningRef === plant.ref && group.current && <TransformControls object={group.current} mode="translate" showY={false} userData={{ editorOnly: true }} onMouseUp={() => {
    if (!group.current) return
    try { commitCommand({ type: 'plant.update', action: 'move', plantRef: plant.ref, position: { x: group.current.position.x, z: group.current.position.z } }) }
    catch (error) { group.current.position.set(plant.position.x, y, plant.position.z); setToast(error instanceof Error ? error.message : 'Plant move could not be applied.') }
    finally { endReposition() }
  }} />}</>
}

const fixtureMaterial = (color: string, selected: boolean, ghost: boolean) => <meshStandardMaterial color={selected ? '#b9e84d' : color} roughness={0.82} transparent={ghost} opacity={ghost ? 0.42 : 1} />

function TimberBoard({ position, size, selected, ghost, textured }: { position: [number, number, number]; size: [number, number, number]; selected: boolean; ghost: boolean; textured: boolean }) {
  const geometry = useMemo(() => metreBoxGeometry(size[0], size[1], size[2]), [size])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} position={position} castShadow>{textured && !selected
    ? <TexturedMaterial asset={raisedBedTexture.asset} color={raisedBedTexture.tint} fallbackColor="#8b623d" roughness={0.85} transparent={ghost} opacity={ghost ? 0.42 : 1} />
    : fixtureMaterial('#8b623d', selected, ghost)}</mesh>
}

function SoilFill({ selected, ghost }: { selected: boolean; ghost: boolean }) {
  const geometry = useMemo(() => metreBoxGeometry(2.16, 0.32, 0.96), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} position={[0, 0.24, 0]} castShadow receiveShadow>{selected
    ? fixtureMaterial('#473426', selected, ghost)
    : <TexturedMaterial asset={raisedBedSoilTexture.asset} color={raisedBedSoilTexture.tint} fallbackColor="#473426" roughness={1} transparent={ghost} opacity={ghost ? 0.42 : 1} />}</mesh>
}

function RaisedBedFixture({ selected, ghost }: { selected: boolean; ghost: boolean }) {
  const textured = true
  return <group>
    <SoilFill selected={selected} ghost={ghost} />
    <mesh position={[0, 0.43, 0]} castShadow><boxGeometry args={[2.08, 0.09, 0.88]} />{fixtureMaterial('#5c4936', selected, ghost)}</mesh>
    {([[-1.13, 0], [1.13, 0]] as const).map(([x, z], index) => <TimberBoard key={`end-${index}`} position={[x, 0.28, z]} size={[0.12, 0.46, 1.2]} selected={selected} ghost={ghost} textured={textured} />)}
    {([[-0.54], [0.54]] as const).map(([z], index) => <TimberBoard key={`side-${index}`} position={[0, 0.28, z]} size={[2.4, 0.46, 0.12]} selected={selected} ghost={ghost} textured={textured} />)}
  </group>
}

function TomatoRowFixture({ selected, ghost }: { selected: boolean; ghost: boolean }) {
  return <TomatoRowVisual selected={selected} ghost={ghost} />
}

function PotatoRowFixture({ selected, ghost }: { selected: boolean; ghost: boolean }) {
  return <PotatoRowVisual selected={selected} ghost={ghost} />
}

function CucumberTrellisFixture({ selected, ghost }: { selected: boolean; ghost: boolean }) {
  return <CucumberTrellisVisual selected={selected} ghost={ghost} />
}

function LoungeSeat({ width, position, rotation = 0, selected, ghost }: { width: number; position: [number, number, number]; rotation?: number; selected: boolean; ghost: boolean }) {
  return <group position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, 0.28, 0]} castShadow><boxGeometry args={[width, 0.32, 0.78]} />{fixtureMaterial('#343a38', selected, ghost)}</mesh>
    <mesh position={[0, 0.51, -0.02]} castShadow><boxGeometry args={[Math.max(0.42, width - 0.22), 0.16, 0.58]} />{fixtureMaterial('#d8c9aa', selected, ghost)}</mesh>
    <mesh position={[0, 0.72, 0.31]} rotation={[Math.PI / 18, 0, 0]} castShadow><boxGeometry args={[Math.max(0.42, width - 0.2), 0.5, 0.14]} />{fixtureMaterial('#c8b894', selected, ghost)}</mesh>
    {[-width / 2 + 0.07, width / 2 - 0.07].map((x) => <mesh key={x} position={[x, 0.48, 0]} castShadow><boxGeometry args={[0.12, 0.32, 0.8]} />{fixtureMaterial('#343a38', selected, ghost)}</mesh>)}
  </group>
}

function GardenLoungeSetFixture({ selected, ghost }: { selected: boolean; ghost: boolean }) {
  return <group>
    <LoungeSeat width={2.25} position={[0, 0, 1.03]} selected={selected} ghost={ghost} />
    <LoungeSeat width={0.9} position={[-1.4, 0, -0.55]} rotation={-Math.PI / 2} selected={selected} ghost={ghost} />
    <LoungeSeat width={0.9} position={[1.4, 0, -0.55]} rotation={Math.PI / 2} selected={selected} ghost={ghost} />
    <mesh position={[0, 0.31, -0.45]} castShadow receiveShadow><boxGeometry args={[1.25, 0.1, 0.72]} />{fixtureMaterial('#986f4a', selected, ghost)}</mesh>
    {[-0.5, 0.5].flatMap((x) => [-0.25, 0.25].map((z) => <mesh key={`${x}-${z}`} position={[x, 0.15, z - 0.45]}><boxGeometry args={[0.05, 0.3, 0.05]} />{fixtureMaterial('#343a38', selected, ghost)}</mesh>))}
  </group>
}

function SlattedBenchFixture({ selected, ghost }: { selected: boolean; ghost: boolean }) {
  return <group>
    {[-0.24, -0.12, 0, 0.12, 0.24].map((z) => <mesh key={z} position={[0, 0.49, z]} castShadow><boxGeometry args={[1.8, 0.07, 0.09]} />{fixtureMaterial('#9a704a', selected, ghost)}</mesh>)}
    {[0.64, 0.76, 0.88].map((y) => <mesh key={y} position={[0, y, 0.29]} rotation={[Math.PI / 24, 0, 0]} castShadow><boxGeometry args={[1.8, 0.075, 0.09]} />{fixtureMaterial('#8b623d', selected, ghost)}</mesh>)}
    {[-0.71, 0.71].map((x) => <mesh key={x} position={[x, 0.3, 0]} castShadow><boxGeometry args={[0.09, 0.6, 0.52]} />{fixtureMaterial('#414744', selected, ghost)}</mesh>)}
  </group>
}

function SunLoungerFixture({ selected, ghost }: { selected: boolean; ghost: boolean }) {
  return <group>
    <mesh position={[0, 0.31, -0.35]} rotation={[0.02, 0, 0]} castShadow><boxGeometry args={[0.7, 0.12, 1.25]} />{fixtureMaterial('#d8c9aa', selected, ghost)}</mesh>
    <mesh position={[0, 0.58, 0.55]} rotation={[-Math.PI / 5.5, 0, 0]} castShadow><boxGeometry args={[0.7, 0.12, 0.9]} />{fixtureMaterial('#c8b894', selected, ghost)}</mesh>
    {[-0.34, 0.34].map((x) => <mesh key={x} position={[x, 0.22, 0]} castShadow><boxGeometry args={[0.07, 0.12, 1.95]} />{fixtureMaterial('#8b623d', selected, ghost)}</mesh>)}
    {[-0.7, 0.66].map((z) => [-0.31, 0.31].map((x) => <mesh key={`${x}-${z}`} position={[x, 0.11, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.12, 10]} />{fixtureMaterial('#414744', selected, ghost)}</mesh>))}
  </group>
}

function CantileverParasolFixture({ selected, ghost }: { selected: boolean; ghost: boolean }) {
  return <group>
    <mesh position={[1.12, 0.07, 0]} castShadow receiveShadow><cylinderGeometry args={[0.32, 0.38, 0.14, 12]} />{fixtureMaterial('#333a38', selected, ghost)}</mesh>
    <mesh position={[1.12, 1.18, 0]} castShadow><cylinderGeometry args={[0.045, 0.055, 2.22, 10]} />{fixtureMaterial('#343a38', selected, ghost)}</mesh>
    <mesh position={[0.55, 2.25, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.035, 0.045, 1.18, 10]} />{fixtureMaterial('#343a38', selected, ghost)}</mesh>
    <mesh position={[0, 2.28, 0]} castShadow><coneGeometry args={[1.5, 0.34, 12]} />{fixtureMaterial('#d8c9aa', selected, ghost)}</mesh>
    <mesh position={[0, 2.08, 0]} castShadow><cylinderGeometry args={[0.025, 0.025, 0.36, 8]} />{fixtureMaterial('#343a38', selected, ghost)}</mesh>
  </group>
}

function BinLabel({ label, ghost }: { label: string; ghost: boolean }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(label, 256, 64, 490)
    const result = new CanvasTexture(canvas); result.colorSpace = SRGBColorSpace
    return result
  }, [label])
  useEffect(() => () => texture.dispose(), [texture])
  return <mesh position={[0, 0.72, 0.335]}><planeGeometry args={[0.5, 0.125]} /><meshBasicMaterial map={texture} transparent depthWrite={false} opacity={ghost ? 0.42 : 1} /></mesh>
}

function RecyclingBinsFixture({ selected, ghost }: { selected: boolean; ghost: boolean }) {
  const bins = [['#2674b8', 'PAPIER'], ['#e8c12e', 'METALE / PLASTIK'], ['#39845a', 'SZKŁO'], ['#805339', 'BIO'], ['#343a40', 'ZMIESZANE']]
  return <group>
    <mesh position={[0, 0.04, 0]} receiveShadow><boxGeometry args={[3.6, 0.08, 1.1]} />{fixtureMaterial('#aaa79c', selected, ghost)}</mesh>
    {bins.map(([color, label], index) => <group key={label} position={[(index - 2) * 0.68, 0, 0]}>
      <mesh position={[0, 0.63, 0]} castShadow={!ghost} receiveShadow><boxGeometry args={[0.57, 0.96, 0.66]} />{fixtureMaterial(color, selected, ghost)}</mesh>
      <mesh position={[0, 1.14, 0]} castShadow={!ghost}><boxGeometry args={[0.62, 0.08, 0.73]} />{fixtureMaterial(color, selected, ghost)}</mesh>
      <mesh position={[0, 1.2, 0.18]} castShadow={!ghost}><boxGeometry args={[0.22, 0.04, 0.05]} />{fixtureMaterial('#252b2b', selected, ghost)}</mesh>
      {[-0.24, 0.24].map(x => <mesh key={x} position={[x, 0.2, -0.25]} rotation={[0, 0, Math.PI / 2]} castShadow={!ghost}><cylinderGeometry args={[0.1, 0.1, 0.07, 12]} />{fixtureMaterial('#202626', selected, ghost)}</mesh>)}
      <BinLabel label={label} ghost={ghost} />
    </group>)}
  </group>
}

function GardenFixtureModel({ catalogId, selected, ghost }: { catalogId: GardenFixtureModel['catalogId']; selected: boolean; ghost: boolean }) {
  switch (catalogId) {
    case 'solar-table-20': return <SolarTable selected={selected} ghost={ghost} />
    case 'solar-table-10': return <SolarTable columns={5} selected={selected} ghost={ghost} />
    case 'biological-treatment-study': case 'infiltration-study': {
      const tank = catalogId === 'biological-treatment-study', w = tank ? 1.5 : 2, d = tank ? 3 : 6
      return <group>
        {/* The dashed ground outline is a planning reserve, not an exposed tank or designed drain. */}
        {[-1, 1].flatMap(side => [
          ...Array.from({ length: Math.ceil(d / .4) }, (_, i) => <mesh key={`z${side}-${i}`} position={[side*w/2,.035,-d/2+(i+.5)*d/Math.ceil(d/.4)]}><boxGeometry args={[.035,.025,.2]} />{fixtureMaterial('#489FA5',selected,ghost)}</mesh>),
          ...Array.from({ length: Math.ceil(w / .4) }, (_, i) => <mesh key={`x${side}-${i}`} position={[-w/2+(i+.5)*w/Math.ceil(w/.4),.035,side*d/2]}><boxGeometry args={[.2,.025,.035]} />{fixtureMaterial('#489FA5',selected,ghost)}</mesh>),
        ])}
        {tank && [-.85,.85].map(z => <mesh key={z} position={[0,.06,z]} castShadow={!ghost}><cylinderGeometry args={[.3,.3,.12,32]} />{fixtureMaterial('#40544C',selected,ghost)}</mesh>)}
      </group>
    }
    case 'round-hot-tub': case 'garden-sauna': case 'pizza-oven': case 'pizza-oven-tall-flue': case 'kitchen-pergola': case 'kitchen-spa-canopy': case 'kitchen-spa-retractable': case 'compact-kitchen-spa': return <GardenSpaStructure kind={catalogId} selected={selected} ghost={ghost} />
    case 'greenhouse': return <DetailedGreenhouse selected={selected} ghost={ghost} />
    case 'round-fire-lounge': return <RoundFireLounge selected={selected} ghost={ghost} />
    case 'recycling-bins': return <RecyclingBinsFixture selected={selected} ghost={ghost} />
    case 'jacuzzi': case 'outdoor-kitchen': case 'outdoor-kitchen-l': return <SpaFixture kind={catalogId} selected={selected} ghost={ghost} />
    case 'outdoor-dining-set': return <DetailedGardenDining selected={selected} ghost={ghost} />
    case 'garden-lounge-set': return <GardenLoungeSetFixture selected={selected} ghost={ghost} />
    case 'slatted-bench': return <SlattedBenchFixture selected={selected} ghost={ghost} />
    case 'sun-lounger': return <SunLoungerFixture selected={selected} ghost={ghost} />
    case 'cantilever-parasol': return <CantileverParasolFixture selected={selected} ghost={ghost} />
    case 'raised-bed-2x1': return <RaisedBedFixture selected={selected} ghost={ghost} />
    case 'tomato-row': return <TomatoRowFixture selected={selected} ghost={ghost} />
    case 'potato-row': return <PotatoRowFixture selected={selected} ghost={ghost} />
    case 'cucumber-trellis': return <CucumberTrellisFixture selected={selected} ghost={ghost} />
    case 'sunken-fire-lounge': return <SunkenFireLounge selected={selected} ghost={ghost} />
    case 'larch-bed-long': return <LarchBedVisual length={3.6} width={1.2} selected={selected} ghost={ghost} />
    case 'larch-bed-square': return <LarchBedVisual length={1.2} width={1.2} selected={selected} ghost={ghost} />
    case 'tomato-bed': return <TomatoBedVisual length={3.3} selected={selected} ghost={ghost} />
    case 'leafy-greens': return <LeafyGreensVisual length={3.3} selected={selected} ghost={ghost} />
    case 'flower-mix': return <FlowerMixVisual length={3.3} selected={selected} ghost={ghost} />
    case 'flower-clump': return <FlowerMixVisual length={1} width={1} seed={3} selected={selected} ghost={ghost} />
    case 'hydrangea': return <HydrangeaVisual selected={selected} ghost={ghost} />
    case 'timber-fence': return <TimberFenceVisual selected={selected} ghost={ghost} />
    case 'festoon-lights': return <FestoonLightsVisual length={6} selected={selected} ghost={ghost} />
    case 'water-butt': return <WaterButtVisual selected={selected} ghost={ghost} />
  }
}

function GardenFixture({ fixture, project, ghost = false }: { fixture: GardenFixtureModel; project: ProjectV2; ghost?: boolean }) {
  const selectedRef = useStudioStore((state) => state.selectedRef); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  const repositioningRef = useStudioStore((state) => state.repositioningRef); const commitCommand = useStudioStore((state) => state.commitCommand); const endReposition = useStudioStore((state) => state.endReposition); const setToast = useStudioStore((state) => state.setToast)
  const definition = gardenFixtureById(fixture.catalogId)
  const hostedInBed = definition.category === 'crop' && project.landscape.fixtures.find((candidate) => raisedBedSoilHeightM[candidate.catalogId] !== undefined && Math.hypot(candidate.position.x - fixture.position.x, candidate.position.z - fixture.position.z) < 0.15)
  const y = groundContactY(hostedInBed ? raisedBedSoilHeightM[hostedInBed.catalogId] : 0)
  const selected = selectedRef === fixture.ref; const group = useRef<Group>(null)
  return <><group ref={group} position={[fixture.position.x, y, fixture.position.z]} rotation={[0, -MathUtils.degToRad(fixture.rotationDegrees), 0]} userData={{ semanticRef: fixture.ref }} onPointerDown={(event) => { event.stopPropagation(); if (!ghost) setSelectedRef(fixture.ref) }}>
    <GardenFixtureModel catalogId={fixture.catalogId} selected={selected} ghost={ghost} />
  </group>{selected && !ghost && repositioningRef === fixture.ref && group.current && <TransformControls object={group.current} mode="translate" showY={false} userData={{ editorOnly: true }} onMouseUp={() => {
    if (!group.current) return
    try { commitCommand({ type: 'garden-fixture.update', action: 'move', fixtureRef: fixture.ref, position: { x: group.current.position.x, z: group.current.position.z } }) }
    catch (error) { group.current.position.set(fixture.position.x, y, fixture.position.z); setToast(error instanceof Error ? error.message : 'Fixture move could not be applied.') }
    finally { endReposition() }
  }} />}</>
}

function GardenFixtures({ project, fixtures = project.landscape.fixtures, ghost = false }: { project: ProjectV2; fixtures?: GardenFixtureModel[]; ghost?: boolean }) {
  return <>{fixtures.map((fixture) => <GardenFixture key={`${ghost ? 'ghost-' : ''}${fixture.ref}`} fixture={fixture} project={project} ghost={ghost} />)}</>
}

const selectedBounds = (project: ProjectV2, refs: string[]) => refs.reduce((box, ref) => {
  const building = project.buildings.find((item) => item.ref === ref)!
  const y0 = Math.min(...building.slabs.map((slab) => slab.topElevationM - slab.thicknessM)); const y1 = building.roof.baseElevationM + 5
  buildingCornersWorld(building).forEach((point) => { box.expandByPoint(new Vector3(point.x, y0, point.z)); box.expandByPoint(new Vector3(point.x, y1, point.z)) })
  return box
}, new Box3())

const makeCaptureCamera = (view: ExpandedStructureView, project: ProjectV2, aspect: number) => {
  const bounds = view.type === 'site-plan'
    ? project.site.boundary.reduce((box, point) => box.expandByPoint(new Vector3(point.x, 0, point.z)), new Box3()).expandByScalar(1.5)
    : view.type === 'sun-study' ? selectedBounds(project, view.buildingRefs).expandByScalar(20) : selectedBounds(project, view.buildingRefs)
  const center = bounds.getCenter(new Vector3()); const size = bounds.getSize(new Vector3()); const span = Math.max(size.x, size.y, size.z, 10)
  if (view.type === 'axonometric') { const camera = new PerspectiveCamera(34, aspect, 0.1, 500); camera.position.copy(center).add(new Vector3(span * 1.5, span, span * 1.5)); camera.lookAt(center); camera.updateProjectionMatrix(); return camera }
  const camera = new OrthographicCamera(-span * aspect * 0.62, span * aspect * 0.62, span * 0.62, -span * 0.62, 0.1, Math.max(500, span * 6))
  if (view.type === 'site-plan' || view.type === 'storey-plan' || view.type === 'sun-study') camera.position.copy(center).add(new Vector3(0, span * 3, 0.001))
  else {
    const north = MathUtils.degToRad(project.site.northDegrees); let angle = north
    if (view.type === 'south-elevation') angle += Math.PI
    if (view.type === 'east-elevation') angle += Math.PI / 2
    if (view.type === 'west-elevation') angle -= Math.PI / 2
    if (view.type === 'section') angle += view.axis === 'transverse' ? Math.PI / 2 : 0
    camera.position.copy(center).add(new Vector3(Math.sin(angle) * span * 3, size.y * 0.15, Math.cos(angle) * span * 3))
  }
  camera.lookAt(center); camera.updateProjectionMatrix(); return camera
}

const pixelsToBlob = (pixels: Uint8Array, width: number, height: number, title: string, project: ProjectV2, names: string[], annotations: boolean, planView: boolean) => new Promise<Blob>((resolve, reject) => {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; const context = canvas.getContext('2d')
  if (!context) { reject(new Error('2D report canvas unavailable.')); return }
  const image = context.createImageData(width, height)
  for (let y = 0; y < height; y += 1) image.data.set(pixels.subarray((height - y - 1) * width * 4, (height - y) * width * 4), y * width * 4)
  context.putImageData(image, 0, 0)
  if (annotations) {
    context.fillStyle = 'rgba(10,16,15,.82)'; context.fillRect(0, 0, width, 62); context.fillRect(0, height - 42, width, 42)
    context.fillStyle = '#f1f5ed'; context.font = '600 24px system-ui'; context.fillText(title, 24, 39); context.font = '13px system-ui'; context.fillStyle = '#c8d3cc'; context.fillText(names.join(' · '), 24, height - 16)
    // Plan views look straight down with screen up = -z, so true north on paper is (sin θ, cos θ) in canvas coordinates; other views keep a plain up arrow as a label.
    const north = project.site.northDegrees * Math.PI / 180; const direction = planView ? { x: Math.sin(north), y: Math.cos(north) } : { x: 0, y: -1 }
    const arrowBase = { x: width - 48, y: 31 }; const tip = { x: arrowBase.x + direction.x * 16, y: arrowBase.y + direction.y * 16 }; const tail = { x: arrowBase.x - direction.x * 12, y: arrowBase.y - direction.y * 12 }
    const side = { x: -direction.y * 6, y: direction.x * 6 }
    context.strokeStyle = '#b9e84d'; context.lineWidth = 3; context.beginPath(); context.moveTo(tail.x, tail.y); context.lineTo(tip.x, tip.y); context.stroke()
    context.fillStyle = '#b9e84d'; context.beginPath(); context.moveTo(tip.x + direction.x * 7, tip.y + direction.y * 7); context.lineTo(tip.x + side.x, tip.y + side.y); context.lineTo(tip.x - side.x, tip.y - side.y); context.fill()
    context.fillText('N', tip.x + direction.x * 14 - 4, tip.y + direction.y * 14 + 4)
    context.strokeStyle = '#f1f5ed'; context.lineWidth = 4; context.beginPath(); context.moveTo(width - 180, height - 20); context.lineTo(width - 80, height - 20); context.stroke(); context.fillText('5 m', width - 172, height - 27); context.fillText(`site north ${project.site.northDegrees.toFixed(1)}°`, width - 340, height - 16)
  }
  canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG report encoding failed.')), 'image/png')
})

/** Temporarily points the scene sun at the requested moment for a sun-study capture; returns the restore function. */
const overrideSunForStudy = (scene: Scene, project: ProjectV2, view: Extract<ExpandedStructureView, { type: 'sun-study' }>) => {
  let light: DirectionalLight | null = null
  scene.traverse((object) => { if (!light && object instanceof DirectionalLight && object.userData.sunLight) light = object })
  if (!light) return null
  const sunLight: DirectionalLight = light
  const previous = { position: sunLight.position.clone(), intensity: sunLight.intensity, color: sunLight.color.clone() }
  const sun = sunStateFor(project, { month: view.month, day: view.day, hour: view.hour })
  const centre = sunLight.target.position
  sunLight.position.set(centre.x + sun.direction.x * SUN_DISTANCE_M, centre.y + Math.max(0.02, sun.direction.y) * SUN_DISTANCE_M, centre.z + sun.direction.z * SUN_DISTANCE_M)
  sunLight.intensity = sun.altitudeDeg <= 0 ? 0 : 2.6; sunLight.color.set('#fff3dc')
  return () => { sunLight.position.copy(previous.position); sunLight.intensity = previous.intensity; sunLight.color.copy(previous.color) }
}

function StructureCaptureController() {
  const { gl, scene, invalidate } = useThree()
  useEffect(() => {
    let mounted = true
    const unregister = registerStructureViewCapture(async (project, views, includeAnnotations, signal) => {
      const originalProject = useStudioStore.getState().project
      const checkCancelled = () => {
        if (signal.aborted || !mounted || gl.getContext().isContextLost() || useStudioStore.getState().project !== originalProject) {
          throw new DOMException('Architectural report cancelled.', 'AbortError')
        }
      }
      await waitForTextures(3000, project)
      checkCancelled()
      const width = 960; const height = 640
      const target = new WebGLRenderTarget(width, height, { minFilter: LinearFilter, magFilter: LinearFilter })
      target.texture.colorSpace = SRGBColorSpace
      const results: StructureReport['views'] = []
      const source = project === originalProject ? 'committed' : 'ghost'
      try {
        for (const view of views) {
          checkCancelled()
          const previousTarget = gl.getRenderTarget()
          const previousClipping = gl.clippingPlanes
          const previousLocal = gl.localClippingEnabled
          const visibility = new Map<Object3D, boolean>()
          const materials = new Map<MeshStandardMaterial, { transparent: boolean; opacity: number }>()
          const pixels = new Uint8Array(width * height * 4)
          let restoreSun: (() => void) | null = null
          let readback: ReturnType<typeof gl.readRenderTargetPixelsAsync>
          try {
            scene.traverse(object => {
              if (object.userData.editorOnly) { visibility.set(object, object.visible); object.visible = false }
              if (object.userData.captureContext) {
                visibility.set(object, object.visible)
                object.visible = view.type === 'site-plan' || view.type === 'sun-study'
              }
              if (!object.userData.captureRoot) return
              visibility.set(object, object.visible)
              object.visible = view.buildingRefs.includes(object.userData.buildingRef) && object.userData.captureSource === source
              if (object.visible) object.traverse(child => {
                if (!(child instanceof Mesh)) return
                for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
                  if (!(material instanceof MeshStandardMaterial) || materials.has(material)) continue
                  materials.set(material, { transparent: material.transparent, opacity: material.opacity })
                  material.transparent = false; material.opacity = 1
                }
              })
            })
            const camera = makeCaptureCamera(view, project, width / height)
            gl.clippingPlanes = []
            if (view.type === 'storey-plan') {
              const storey = project.buildings.flatMap(building => building.storeys).find(item => item.ref === view.storeyRef)!
              gl.clippingPlanes = [new Plane(new Vector3(0, -1, 0), storey.elevationM + storey.clearHeightM + 0.08)]
            }
            if (view.type === 'section') {
              const center = selectedBounds(project, view.buildingRefs).getCenter(new Vector3())
              gl.clippingPlanes = [new Plane(view.axis === 'longitudinal' ? new Vector3(0, 0, -1) : new Vector3(-1, 0, 0), (view.axis === 'longitudinal' ? center.z : center.x) + (view.offsetM ?? 0))]
            }
            restoreSun = view.type === 'sun-study' ? overrideSunForStudy(scene, project, view) : null
            gl.localClippingEnabled = true
            gl.setRenderTarget(target); gl.clear(); gl.render(scene, camera)
            readback = gl.readRenderTargetPixelsAsync(target, 0, 0, width, height, pixels)
          } finally {
            // Restore before yielding: camera navigation must never render the temporary report scene.
            restoreSun?.()
            visibility.forEach((visible, object) => { object.visible = visible })
            materials.forEach((state, material) => { material.transparent = state.transparent; material.opacity = state.opacity })
            gl.setRenderTarget(previousTarget); gl.clippingPlanes = previousClipping; gl.localClippingEnabled = previousLocal
            invalidate()
          }
          await readback
          checkCancelled()
          const names = view.buildingRefs.map(ref => project.buildings.find(building => building.ref === ref)!.name)
          const blob = await pixelsToBlob(pixels, width, height, view.title, project, names, includeAnnotations, view.type === 'site-plan' || view.type === 'storey-plan' || view.type === 'sun-study')
          checkCancelled()
          results.push({ type: view.type, title: view.title, buildingRefs: view.buildingRefs, ...(view.type === 'storey-plan' ? { storeyRef: view.storeyRef } : {}), presentation: 'visible-in-page', imageUrl: URL.createObjectURL(blob) })
        }
        return results
      } catch (error) {
        results.forEach(view => URL.revokeObjectURL(view.imageUrl))
        throw error
      } finally { target.dispose() }
    })
    return () => { mounted = false; unregister() }
  }, [gl, scene, invalidate])
  return null
}

function SceneBackground() {
  const project = useStudioStore(state => state.project)
  const sunTime = useStudioStore(state => state.sunTime)
  const sunAltitude = sunStateFor(project, sunTime).altitudeDeg
  const sky = sunAltitude > 12 ? '#aebdb1' : sunAltitude > 0 ? `#${new Color('#aebdb1').lerp(new Color('#c9a98c'), 1 - sunAltitude / 12).getHexString()}` : '#4b5461'
  return <><color attach="background" args={[sky]} /><fog attach="fog" args={[sky, 450, 1100]} /></>
}

/** Full model and surroundings, with no editing, cutaways, transparency or orbit controller. */
export const SunStudyScene = memo(function SunStudyScene({ focus, fullBrightness = false, studyBuildingRef, onGeometry, alternative, showAlternative }: { focus: [number, number, number]; fullBrightness?: boolean; studyBuildingRef: string; alternative?: { id: string; alternative: BuildingModel }; showAlternative: boolean; onGeometry: (root: Group, building: BuildingModel) => void }) {
  const project = useStudioStore(state => state.project)
  return <>
    <SceneBackground /><SunLight observationFocus={focus} fullBrightness={fullBrightness} /><StudyEnvironment fullBrightness={fullBrightness} /><TexturePreloader />
    <NeighborBuildings /><TerrainAndSite project={project} observation /><Landscape project={project} /><GardenFixtures project={project} />
    {project.buildings.map(building => <group key={building.ref} visible={building.ref !== studyBuildingRef || !showAlternative}>
      <Building project={project} building={building} observation onGeometry={building.ref === studyBuildingRef ? onGeometry : undefined} />
    </group>)}
    {alternative && <group visible={showAlternative}>
      <Building key={alternative.id} project={project} building={alternative.alternative} observation onGeometry={onGeometry} />
    </group>}
  </>
})

export const StudioScene = memo(function StudioScene() {
  const treesVisible = useStudioStore((state) => state.treesVisible)
  const invalidate = useThree((state) => state.invalidate)
  // Removing the final tree mesh must also repaint the demand-driven canvas and its shadows.
  useEffect(() => { invalidate() }, [treesVisible, invalidate])
  const project = useStudioStore((state) => state.project); const confirmation = useStudioStore((state) => state.confirmationVariantRef)
  const ghost = useStudioStore((state) => state.variants.find((variant) => variant.ref === confirmation)?.project); const setSelectedRef = useStudioStore((state) => state.setSelectedRef)
  const changedGhostFixtures = ghost?.landscape.fixtures.filter((fixture) => {
    const committed = project.landscape.fixtures.find((item) => item.ref === fixture.ref)
    return !committed || committed.catalogId !== fixture.catalogId || committed.position.x !== fixture.position.x || committed.position.z !== fixture.position.z || committed.rotationDegrees !== fixture.rotationDegrees
  }) ?? []
  const changedGhostPlants = ghost?.landscape.plants.filter((plant) => {
    const committed = project.landscape.plants.find((item) => item.ref === plant.ref)
    return !committed || committed.position.x !== plant.position.x || committed.position.z !== plant.position.z || committed.matureHeightM !== plant.matureHeightM
  }) ?? []
  return <>
    <SceneBackground />
    <ObjectTransparency />
    <ThatOpenBridge /><InteractiveMeasurements /><StructureCaptureController /><SunLight /><SunPath /><CompassRose /><SunHoursOverlay /><TexturePreloader /><group userData={{ captureContext: true }}><NeighborBuildings /></group>
    <group onPointerMissed={() => setSelectedRef(null)}><TerrainAndSite project={project} /><group userData={{ captureContext: true }}><RealisticGrass project={project} /><Landscape project={project} /><GardenFixtures project={project} /></group>
      {project.buildings.map((building) => <Building key={`${project.ref}/${building.ref}`} project={project} building={building} />)}
      {ghost?.buildings.map((building) => <Building key={`ghost-${building.ref}`} project={ghost} building={building} ghost />)}
      {ghost && <group userData={{ captureContext: true }}><GardenFixtures project={ghost} fixtures={changedGhostFixtures} ghost />
        {changedGhostPlants.map((plant) => <Plant key={`ghost-${plant.ref}`} plant={plant} project={ghost} selected={false} onSelect={() => undefined} ghost />)}</group>}
    </group>
  </>
})
