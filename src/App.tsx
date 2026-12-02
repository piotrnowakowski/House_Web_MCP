import './scene/sun/sun-study.css'
import { FloorToggle, TreePreferences, TreeToggle } from './PlotViewControls'
import { staticAssetUrl } from './services/staticAssets'
import { randomId } from './domain/randomId'
import { RenderingControls } from './scene/RenderingControls'
import { HouseStudyControl } from './HouseStudyControl'
import { TransparencyControls } from './TransparencyControls'
import { PrecisionEditor } from './editor/PrecisionEditor'
import { ExactMeasureTools } from './editor/ExactMeasureTools'
import { NeighborControls, NeighborPreferences, NeighborSettings, NeighborToggle } from './NeighborControls'
import { AdaptiveSheet, useCompactLayout } from './interior/AdaptiveSheet'
import { PrecisionControls, PrecisionField } from './interior/InteriorPanels'
import { Box, Eye, EyeOff, Focus, MoreHorizontal, Plus, Ruler, Settings2, Move, Check, Heart } from 'lucide-react'
import './interior/plot-mobile.css'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { dayParts } from './domain/climate'
import { calculateMetrics, validateProject } from './domain/commands'
import { gardenFixtureCatalog, nextFixturePosition, starterGardenCommands } from './domain/gardenFixtures'
import { polygonArea, polygonCentroid, wallLength } from './domain/geometry'
import { isModernBarnPreset } from './domain/presets'
import { isExteriorWall } from './domain/zielonkiInterior'
import { REFERENCE_HOUSE_REF } from './domain/referenceHouse'
import { TerrainInputSchema, defaultTerrainInput, type TerrainInput } from './domain/terrain'
import { gableWallsForBuilding } from './domain/roofWings'
import type { BuildingModel, ClimateDayPart, GardenFixtureCatalogId, HeightMeasureKind, LandscapeZone, PlantingGuideCategory, Polygon2, ProjectCommand, ProposalStatus, WallMaterial, WallModel } from './domain/types'
import { inferWallOpeningLayout, wallOpeningLayoutCommands, wallOpeningLayoutPresets, type WallOpeningLayoutPreset } from './domain/wallOpeningLayouts'
import { resolveGableWallFinish, resolveWallFinish, wallFinishCatalog, wallFinishCommands, type WallFinishScope } from './domain/wallFinishes'
import { FLAT_TEXTURE, defaultGroundTexture, defaultWallTexture, resolveWallTexture, texturePreviewFor, texturesFor, textureById, type TextureId, type TextureSurface } from './scene/materialCatalog'
import { CLEAR_MEASUREMENT_EVENT } from './scene/events'
import { sunHoursColor } from './scene/sun/SunHoursOverlay'
import { solarPosition, sunriseSunset } from './domain/solar'
import { formatSunMoment } from './domain/sunlight'
import { deleteWorkspace } from './services/persistence'
import { flushAutosave } from './services/autosave'
import { runWorkspaceActivity } from './services/workspaceLock'
import { groupWorkspaces, workspaceVersionKind } from './services/workspaceGroups'
import { ARCHITEKT_REF } from './services/publishedArchitekt'
import { ARCHITEKT_711_REF, ARCHITEKT_711_FLUSH_REF, ARCHITEKT_711_ENTRY_REF } from './services/publishedArchitekt711'
import { ARCHITEKT_711_V2_REF } from './services/publishedArchitekt711V2'
import { ARCHITEKT_711_STAIRS_REF } from './services/publishedArchitekt711Stairs'
import { NOWE_MPZP_REF } from './services/publishedNoweMpzp'
import { NOWE_MPZP_V2_REF } from './services/publishedNoweMpzpV2'
import { showStructureViews } from './services/structureViews'
import { registerWebMcpTools, resolveVariantConfirmation } from './services/webmcp'
import type { WebMcpManifest } from './services/webmcpDefinitions'
import { useStudioStore } from './state/store'
import { buildingCrossesAgriculturalZone, landUseAreas } from './domain/zoning'

const PlotCanvas = lazy(() => import('./scene/PlotCanvas'))
const SunStudy = lazy(() => import('./scene/sun/SunStudy'))
const SitePlan = lazy(() => import('./scene/SitePlan'))
const InteriorEditor = lazy(() => import('./interior/InteriorEditor').then(module => ({ default: module.InteriorEditor })))

const modes = [
  ['edit', "Edytuj"], ['measure-length', 'Length'], ['measure-area', 'Area'], ['measure-height', 'Height'],
] as const

const modeTitles = {
  edit: 'Select and move semantic objects',
  'measure-length': 'Click near objects or boundaries to measure the distance; drag points to adjust',
  'measure-area': 'Drag a rectangle across the ground to measure its area',
  'measure-height': 'Select a semantic object or Shift-click two points to measure vertically',
} as const

function ClimateMenu({ onOpenClimate, onOpenPlanting }: { onOpenClimate: () => void; onOpenPlanting: () => void }) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => { if (!menu.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])
  return <div className="climate-menu" ref={menu} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }} onKeyDown={(event) => { if (event.key === 'Escape' && open) { event.stopPropagation(); setOpen(false); trigger.current?.focus() } }}>
    <button ref={trigger} className={open ? 'active' : ''} aria-expanded={open} aria-controls="climate-options" onClick={() => setOpen(!open)}>Climate <span aria-hidden="true">▾</span></button>
    {open && <div id="climate-options" className="climate-options" role="group" aria-label="Climate options">
      <button onClick={() => { setOpen(false); onOpenClimate() }}>Temperature</button>
      <button onClick={() => { setOpen(false); onOpenPlanting() }}>Planting</button>
    </div>}
  </div>
}

function Toolbar({ onOpenSitePlan, onOpenInterior, onOpenClimate, onOpenPlanting, onOpenFixtures, fixturesOpen, onOpenMcpTools, onOpenProposals, onOpenProjects }: { onOpenSitePlan: () => void; onOpenInterior: () => void; onOpenClimate: () => void; onOpenPlanting: () => void; onOpenFixtures: () => void; fixturesOpen: boolean; onOpenMcpTools: () => void; onOpenProposals: () => void; onOpenProjects: () => void }) {
  const project = useStudioStore((state) => state.project); const viewerMode = useStudioStore((state) => state.viewerMode); const setViewerMode = useStudioStore((state) => state.setViewerMode)
  const explode = useStudioStore((state) => state.explodeStoreys); const setExplode = useStudioStore((state) => state.setExplodeStoreys)
  const compact = useCompactLayout()
  const setToast = useStudioStore((state) => state.setToast)
  const [busy, setBusy] = useState(false)
  const reportController = useRef<AbortController | null>(null)
  useEffect(() => () => reportController.current?.abort(), [])
  const generateReport = async () => {
    if (reportController.current) return
    const controller = new AbortController()
    reportController.current = controller
    setBusy(true)
    try { await showStructureViews({ mode: 'architectural-set' }, controller.signal) }
    catch (error) { setToast(error instanceof Error ? error.message : 'Report generation failed.') }
    finally { reportController.current = null; setBusy(false) }
  }
  return <header className="topbar">
    <div className="project-heading">{!compact && <HouseStudyControl onOpen={onOpenProjects} />}<ProjectTitle key={project.ref} projectRef={project.ref} name={project.name} /></div>
    <nav aria-label="Viewer tools">{modes.map(([value, label]) => <button key={value} className={viewerMode === value ? 'active' : ''} aria-pressed={viewerMode === value} onClick={() => setViewerMode(viewerMode === value ? 'edit' : value)} title={modeTitles[value]}>{label}</button>)}</nav>
    {!compact && <TransparencyControls />}
    <div className="top-actions">
      <button onClick={onOpenSitePlan}>2D · wymiary</button>
      <RenderingControls />
      <button onClick={onOpenInterior} disabled={!project.buildings.length} title="Edit rooms, furniture and house levels">Wnętrze domu</button>
      <button className={explode ? 'active' : ''} aria-pressed={explode} title="Separate every room, storey and the roof" onClick={() => {
        const next = !explode; setViewerMode('edit'); setExplode(next)
        const rooms = project.buildings.reduce((sum, building) => sum + building.spaces.length, 0)
        setToast(next ? `Exploded ${rooms} rooms across every level.` : 'Room explosion collapsed.')
      }}>Explode</button>
      <button className={`fixtures-button${fixturesOpen ? ' active' : ''}`} onClick={onOpenFixtures} aria-label="Open garden fixtures" aria-expanded={fixturesOpen}><span>Garden fixtures</span><small>{project.landscape.fixtures.length} placed</small></button>
      <ClimateMenu onOpenClimate={onOpenClimate} onOpenPlanting={onOpenPlanting} />
      <button onClick={onOpenProposals}>Propozycje</button>
      <button onClick={onOpenMcpTools}>MCP Tools</button>
      <button disabled={busy} onClick={generateReport}>{busy ? 'Rendering…' : 'Architectural set'}</button>
      {busy && <button onClick={() => reportController.current?.abort()}>Cancel report</button>}
    </div>
  </header>
}

function ProjectTitle({ projectRef, name }: { projectRef: string; name: string }) {
  const renameWorkspace = useStudioStore((state) => state.renameWorkspace)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const titleButton = useRef<HTMLButtonElement>(null)
  const finish = () => { setEditing(false); setError(''); window.setTimeout(() => titleButton.current?.focus(), 0) }
  const begin = () => { setDraft(name); setError(''); setEditing(true) }
  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    try { await renameWorkspace(projectRef, draft); finish() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save the project name.') }
    finally { setSaving(false) }
  }
  return <div className="brand project-title">
    {editing ? <form onSubmit={(event) => void save(event)} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Escape' && !saving) { event.preventDefault(); finish() } }}>
      <input aria-label="Project name" aria-invalid={Boolean(error)} aria-describedby={error ? 'project-title-error' : undefined} value={draft} maxLength={120} autoFocus autoComplete="off" disabled={saving} onFocus={(event) => event.currentTarget.select()} onChange={(event) => { setDraft(event.target.value); setError('') }} />
      <button type="submit" aria-label="Save project name" title="Save name (Enter)" disabled={saving || !draft.trim()}><Check size={16} /></button>
      <button type="button" aria-label="Cancel renaming" title="Cancel (Escape)" disabled={saving} onClick={finish}>×</button>
      {error && <span id="project-title-error" className="project-title-error" role="alert">{error}</span>}
    </form> : <button ref={titleButton} className="project-title-button" aria-label={`Rename project: ${name}`} title={`${name} — double-click to rename`} onDoubleClick={begin} onKeyDown={(event) => { if (['Enter', ' ', 'F2'].includes(event.key)) { event.preventDefault(); begin() } }}>{name}</button>}
  </div>
}

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const dayPartColors: Record<ClimateDayPart, string> = { night: '#7d91c9', morning: '#e6bb68', day: '#e98245', evening: '#b58ac8' }

function ClimatePanel({ onClose }: { onClose: () => void }) {
  const project = useStudioStore((state) => state.project); const month = useStudioStore((state) => state.month); const setMonth = useStudioStore((state) => state.setMonth)
  const months = project.climateProfile.months; const selected = months.find((item) => item.month === month) ?? months[0]
  const temperatures = months.flatMap((item) => Object.values(item.temperatureByDayPartC))
  const minTemperature = Math.floor(Math.min(...temperatures) / 5) * 5; const maxTemperature = Math.ceil(Math.max(...temperatures) / 5) * 5
  const chart = { left: 48, right: 748, top: 16, bottom: 204 }; const range = Math.max(5, maxTemperature - minTemperature)
  const x = (index: number) => chart.left + index * ((chart.right - chart.left) / 11)
  const y = (temperature: number) => chart.bottom - ((temperature - minTemperature) / range) * (chart.bottom - chart.top)
  const ticks = Array.from({ length: Math.floor(range / 5) + 1 }, (_, index) => minTemperature + index * 5)
  return <section className="climate-panel" aria-label="Monthly temperature by part of day">
    <header><div><p className="eyebrow">CLIMATE / LOCAL TIME</p><h2>Temperature through the day</h2><small>Representative monthly averages · °C</small></div><button className="close" onClick={onClose} aria-label="Close climate panel">×</button></header>
    <div className="climate-body">
      <div className="climate-overview">
        <div className="climate-legend">{dayParts.map((part) => <span key={part.key}><i style={{ background: dayPartColors[part.key] }} />{part.label}<small>{part.hours}</small></span>)}</div>
        <svg className="climate-chart" viewBox="0 0 780 238" role="img" aria-label="Twelve-month line chart of night, morning, day and evening average temperatures">
          {ticks.map((tick) => <g key={tick}><line x1={chart.left} x2={chart.right} y1={y(tick)} y2={y(tick)} /><text x={chart.left - 9} y={y(tick) + 4}>{tick}°</text></g>)}
          {minTemperature <= 0 && maxTemperature >= 0 && <line className="zero-line" x1={chart.left} x2={chart.right} y1={y(0)} y2={y(0)} />}
          <rect className="month-focus" x={x(month - 1) - 22} y={chart.top} width="44" height={chart.bottom - chart.top} />
          {dayParts.map((part) => <polyline key={part.key} points={months.map((item, index) => `${x(index)},${y(item.temperatureByDayPartC[part.key])}`).join(' ')} fill="none" stroke={dayPartColors[part.key]} />)}
          {months.map((item, index) => <text key={item.month} className={item.month === month ? 'active' : ''} x={x(index)} y="228">{monthNames[index]}</text>)}
        </svg>
        <p className="climate-note">Day-part values are planning estimates derived from this profile’s monthly mean minimum and maximum temperatures. They are not hourly station observations.</p>
      </div>
      <aside className="climate-detail">
        <p className="eyebrow">{monthNames[selected.month - 1].toUpperCase()} / MONTH {selected.month}</p><h3>{project.climateProfile.name}</h3>
        <div className="daypart-readout">{dayParts.map((part) => <div key={part.key}><span><i style={{ background: dayPartColors[part.key] }} />{part.label}<small>{part.hours}</small></span><strong>{selected.temperatureByDayPartC[part.key].toFixed(1)}°</strong></div>)}</div>
        <dl className="climate-secondary"><div><dt>Mean range</dt><dd>{selected.meanMinC.toFixed(1)}° to {selected.meanMaxC.toFixed(1)}°</dd></div><div><dt>Rain</dt><dd>{selected.precipitationMm} mm</dd></div><div><dt>Sunshine</dt><dd>{selected.sunshineHours} h</dd></div><div><dt>Wind</dt><dd>{selected.windKph} km/h</dd></div></dl>
      </aside>
      <div className="climate-table-wrap"><table className="climate-table"><thead><tr><th>Month</th>{dayParts.map((part) => <th key={part.key}>{part.label}<small>{part.hours}</small></th>)}</tr></thead><tbody>{months.map((item, index) => <tr key={item.month} className={item.month === month ? 'active' : ''}><td><button onClick={() => setMonth(item.month)} aria-label={`Show ${monthNames[index]} climate in the scene`}>{monthNames[index]}</button></td>{dayParts.map((part) => <td key={part.key}>{item.temperatureByDayPartC[part.key].toFixed(1)}°</td>)}</tr>)}</tbody></table></div>
    </div>
  </section>
}

type PlantingFilter = 'productive' | 'landscape' | 'all'
const categoryLabels: Record<PlantingGuideCategory, string> = { structure: 'Structure', ornamental: 'Ornamental', vegetable: 'Vegetable', 'fruit-shrub': 'Fruit shrub', 'fruit-tree': 'Fruit tree' }
const categoryOrder: Record<PlantingGuideCategory, number> = { 'fruit-shrub': 0, vegetable: 1, 'fruit-tree': 2, structure: 0, ornamental: 1 }

function PlantingGuidePanel({ onClose }: { onClose: () => void }) {
  const guide = useStudioStore((state) => state.project.site.knowledgeBase.planting); const [filter, setFilter] = useState<PlantingFilter>('productive')
  const recommendations = guide.recommendations.filter((plant) => filter === 'all' || (filter === 'productive' ? ['vegetable', 'fruit-shrub', 'fruit-tree'].includes(plant.category) : plant.category === 'structure' || plant.category === 'ornamental')).sort((a, b) => Number(a.priority !== 'best-fit') - Number(b.priority !== 'best-fit') || categoryOrder[a.category] - categoryOrder[b.category])
  return <section className="planting-panel" aria-label="Planting guide and soil analysis">
    <header><div><p className="eyebrow">SITE / PLANTING GUIDE</p><h2>Planting and soil</h2><small>{guide.recommendations.length} recommendations · evidence-linked planning guidance</small></div><button className="close" onClick={onClose} aria-label="Close planting guide">×</button></header>
    <div className="planting-body">
      <aside className="soil-analysis">
        <p className="eyebrow">SOIL ANALYSIS</p><h3>Known ground conditions</h3><p className="soil-summary">{guide.soilAnalysis.summary}</p>
        <div className="soil-findings">{guide.soilAnalysis.findings.map((finding) => <section key={finding.ref}><header><strong>{finding.label}</strong><span className={finding.confidence}>{finding.confidence}</span></header><p>{finding.observed}</p><small>{finding.plantingImplication}</small></section>)}</div>
        <div className="soil-actions"><h4>Tests before planting</h4><ol>{guide.soilAnalysis.testsNeeded.map((item) => <li key={item.test}><strong>{item.test}</strong><span>{item.reason}</span></li>)}</ol><h4>Preparation principles</h4><ul>{guide.soilAnalysis.preparation.map((item) => <li key={item}>{item}</li>)}</ul></div>
      </aside>
      <div className="planting-catalog">
        <div className="catalog-controls"><div><p className="eyebrow">PLANT CATALOG</p><h3>{filter === 'productive' ? 'Food crops and orchard' : filter === 'landscape' ? 'Landscape planting' : 'All recommendations'}</h3></div><div className="guide-tabs" role="group" aria-label="Planting guide filter"><button className={filter === 'productive' ? 'active' : ''} onClick={() => setFilter('productive')}>Productive</button><button className={filter === 'landscape' ? 'active' : ''} onClick={() => setFilter('landscape')}>Landscape</button><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All</button></div></div>
        <div className="plant-list">{!recommendations.length && <p className="plant-list-empty">No planting recommendations for this plot yet. Run the soil tests listed on the left and add findings to the knowledge bank; WebMCP agents read the same evidence through get_site_knowledge.</p>}{recommendations.map((plant) => <article key={plant.ref}>
          <div className="plant-title"><span className="plant-index">{categoryLabels[plant.category]}</span><div><h4>{plant.commonName}</h4><em>{plant.botanicalName}</em></div><span className={`fit ${plant.priority}`}>{plant.priority === 'best-fit' ? 'Best fit' : 'Conditional'}</span></div>
          <p>{plant.siteFit}</p><p className="plant-placement"><strong>Placement</strong>{plant.placement}</p>
          <dl><div><dt>Light</dt><dd>{plant.sunNeed}</dd></div><div><dt>Moisture</dt><dd>{plant.preferredMoisture}</dd></div><div><dt>Hardiness</dt><dd>{plant.minHardinessC}°C</dd></div>{plant.plantingWindow && <div><dt>Plant</dt><dd>{plant.plantingWindow}</dd></div>}{plant.harvestWindow && <div><dt>Harvest</dt><dd>{plant.harvestWindow}</dd></div>}</dl>
          <small className="plant-caution">{plant.caution}</small>
        </article>)}</div>
      </div>
    </div>
  </section>
}

type ToolDetailTab = 'prompt' | 'input' | 'example' | 'result'
const prettyJson = (value: unknown) => JSON.stringify(value, null, 2)
const promptText = (prompt: WebMcpManifest['tools'][number]['prompt']) => [
  `<role>\n${prompt.role}\n</role>`,
  `<task>\n${prompt.task}\n</task>`,
  `<input>\n${prompt.input}\n</input>`,
  `<tools>\n${prompt.tools}\n</tools>`,
  `<output>\n${prompt.output}\n</output>`,
  `<example_output>\n${prompt.exampleOutput}\n</example_output>`,
].join('\n\n')

function McpToolsPanel({ onClose }: { onClose: () => void }) {
  const [manifest, setManifest] = useState<WebMcpManifest | null>(null); const [error, setError] = useState<string | null>(null); const [query, setQuery] = useState(''); const [selectedName, setSelectedName] = useState<string | null>(null); const [tab, setTab] = useState<ToolDetailTab>('prompt')
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}webmcp-tools.json`, { signal: controller.signal }).then((response) => {
      if (!response.ok) throw new Error(`Manifest request failed with ${response.status}.`)
      return response.json() as Promise<WebMcpManifest>
    }).then((value) => { setManifest(value); setSelectedName(value.tools[0]?.name ?? null) }).catch((reason: unknown) => { if (!(reason instanceof DOMException && reason.name === 'AbortError')) setError(reason instanceof Error ? reason.message : 'Manifest could not be loaded.') })
    return () => controller.abort()
  }, [])
  const normalized = query.trim().toLowerCase()
  const tools = manifest?.tools.filter((tool) => !normalized || `${tool.name} ${tool.title} ${tool.description} ${promptText(tool.prompt)}`.toLowerCase().includes(normalized)) ?? []
  const selected = tools.find((tool) => tool.name === selectedName) ?? tools[0] ?? null
  const choose = (name: string) => { setSelectedName(name); setTab('prompt') }
  return <section className="mcp-tools-panel" aria-label="WebMCP tool catalog">
    <header><div><p className="eyebrow">GENERATED MANIFEST / WEBMCP</p><h2>MCP Tools</h2><small>{manifest ? `${manifest.toolCount} registered tools · ${manifest.operations.length} operation types · ${(manifest.budget.chars / 1000).toFixed(1)}k chars, about ${manifest.budget.estimatedTokens} of ${manifest.budget.tokenLimit} tokens ChatGPT allows` : 'Loading generated manifest…'}</small></div><div className="mcp-header-actions"><a href={`${import.meta.env.BASE_URL}webmcp-tools.json`} target="_blank" rel="noreferrer">Open JSON</a><button className="close" onClick={onClose} aria-label="Close MCP tools">×</button></div></header>
    {error ? <div className="manifest-error"><strong>Manifest unavailable</strong><p>{error}</p></div> : <div className="mcp-tools-body">
      <aside className="tool-browser"><label htmlFor="tool-search">Search tools</label><input id="tool-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, title or prompt text" autoFocus /><div className="tool-count">{tools.length} of {manifest?.toolCount ?? 0}</div><nav aria-label="WebMCP tools">{tools.map((tool) => <button key={tool.name} className={selected?.name === tool.name ? 'active' : ''} onClick={() => choose(tool.name)}><span>{tool.title}</span><code>{tool.name}</code><small className={tool.readOnly ? 'read-only' : 'mutating'}>{tool.readOnly ? 'Read only' : 'Creates or changes state'}</small></button>)}</nav></aside>
      <article className="tool-detail">{selected ? <>
        <header><div><span className={selected.readOnly ? 'read-only' : 'mutating'}>{selected.readOnly ? 'READ ONLY' : 'STATEFUL'}</span><h3>{selected.title}</h3><code>{selected.name}</code></div><nav aria-label="Tool detail sections">{(['prompt', 'input', 'example', 'result'] as const).map((value) => <button key={value} className={tab === value ? 'active' : ''} onClick={() => setTab(value)}>{value === 'input' ? 'Input schema' : value === 'result' ? 'Result shape' : value}</button>)}</nav></header>
        <div className="tool-document">{tab === 'prompt' ? <><p className="tool-intro">Complete structured role, task, input, tools, output and example-output contract. Runtime registration uses its concise task block as the tool description.</p><pre>{promptText(selected.prompt)}</pre></> : <><p className="tool-intro">{tab === 'input' ? 'Draft-7 JSON Schema generated from the exact Zod schema used during tool execution.' : tab === 'example' ? 'Valid example arguments extracted from the prompt definition.' : 'Documented JSON result contract for successful execution.'}</p><pre>{prettyJson(tab === 'input' ? selected.inputSchema : tab === 'example' ? selected.exampleInput : selected.resultShape)}</pre></>}</div>
      </> : <div className="no-tools"><strong>No matching tools</strong><p>Try a broader name or prompt term.</p></div>}</article>
    </div>}
  </section>
}

function GardenFixturesPanel({ onClose }: { onClose: () => void }) {
  const project = useStudioStore((state) => state.project); const commitCommand = useStudioStore((state) => state.commitCommand); const commitCommands = useStudioStore((state) => state.commitCommands); const setSelectedRef = useStudioStore((state) => state.setSelectedRef); const setToast = useStudioStore((state) => state.setToast); const focusGardenFixtures = useStudioStore((state) => state.focusGardenFixtures)
  const placeOne = (catalogId: GardenFixtureCatalogId) => {
    const fixtureRef = `fixture/${catalogId}-${randomId()}`
    try {
      commitCommand({ type: 'garden-fixture.update', action: 'add', fixtureRef, catalogId, position: nextFixturePosition(project) })
      setSelectedRef(fixtureRef)
      window.setTimeout(focusGardenFixtures, 0)
    } catch (error) { setToast(error instanceof Error ? error.message : 'Fixture could not be placed.') }
  }
  const placeStarter = () => {
    const setNumber = project.landscape.fixtures.filter((fixture) => fixture.ref.startsWith('fixture-set/starter-')).reduce((max, fixture) => Math.max(max, Number(fixture.ref.match(/starter-(\d+)/)?.[1] ?? 0)), 0) + 1
    const setRef = `fixture-set/starter-${setNumber}`; const origin = { x: 8.4, z: 5.5 + (setNumber - 1) * 2.65 }
    try {
      const commands = starterGardenCommands(setRef, origin)
      commitCommands(commands, 'Starter kitchen garden placed.')
      setSelectedRef(commands[0]?.fixtureRef ?? null)
      window.setTimeout(focusGardenFixtures, 0)
    } catch (error) { setToast(error instanceof Error ? error.message : 'Starter garden could not be placed.') }
  }
  const furniture = gardenFixtureCatalog.filter((item) => item.category === 'furniture'); const structures = gardenFixtureCatalog.filter((item) => item.category === 'structure'); const crops = gardenFixtureCatalog.filter((item) => item.category === 'crop')
  const viewPlaced = () => { onClose(); window.setTimeout(focusGardenFixtures, 0) }
  const fixtureRows = (items: typeof gardenFixtureCatalog) => items.map((item) => <article className="fixture-row" key={item.id}>
    <span className={`fixture-thumb ${item.id}`} aria-hidden="true"><i /><i /><i /><i /></span>
    <div><h3>{item.name}</h3><p>{item.description}</p><small>{item.widthM.toFixed(1)} × {item.depthM.toFixed(1)} m · {project.landscape.fixtures.filter((fixture) => fixture.catalogId === item.id).length} placed</small></div>
    <button onClick={() => placeOne(item.id)}>Dodaj</button>
  </article>)
  return <section className="garden-fixtures-panel" aria-label="Garden fixture library">
    <header><div><p className="eyebrow">SEMANTIC GARDEN / FIXTURES</p><h2>Garden fixtures</h2><small>{project.landscape.fixtures.length} placed · shared by editor and WebMCP</small></div><button className="close" onClick={onClose} aria-label="Close garden fixtures">×</button></header>
    <div className="fixture-starter"><div><span>READY SET</span><h3>Starter kitchen garden</h3><p>Three raised beds with tomatoes, potatoes and a cucumber trellis.</p></div><div className="fixture-starter-actions"><button onClick={viewPlaced}>View placed</button><button onClick={placeStarter}>Place another set</button></div></div>
    <div className="fixture-library"><section><h2>Outdoor furniture</h2>{fixtureRows(furniture)}</section><section><h2>Garden structures</h2>{fixtureRows(structures)}</section><section><h2>Standard crops</h2>{fixtureRows(crops)}</section></div>
    <footer><span>WebMCP</span><code>list_catalog garden-fixtures</code><code>propose_change garden-fixture.preset</code></footer>
  </section>
}

const wallLabel = (wall: Pick<WallModel, 'ref'>) => wall.ref.split('/').at(-1)?.replaceAll('-', ' ') ?? 'wall'

const nextOpeningSlot = (wall: WallModel) => {
  const length = wallLength(wall); const edge = 0.3
  const intervals = wall.openings.map((opening) => ({ start: opening.offsetM - opening.widthM / 2, end: opening.offsetM + opening.widthM / 2 })).sort((a, b) => a.start - b.start)
  const gaps = [{ start: edge, end: intervals[0]?.start ?? length - edge }, ...intervals.map((interval, index) => ({ start: interval.end, end: intervals[index + 1]?.start ?? length - edge }))]
  const gap = gaps.sort((a, b) => (b.end - b.start) - (a.end - a.start))[0]
  const available = Math.max(0, gap.end - gap.start); const widthM = Math.min(1.8, available - 0.3)
  if (widthM < 0.6) throw new Error('This wall has no clear space for another window.')
  return { offsetM: (gap.start + gap.end) / 2, widthM }
}

/** Thumbnail picker over the CC0 scan library for one surface; the default entry follows the material or zone kind, "Flat colour" stores `none`. */
function TexturePicker({ surface, label, value, defaultId, disabled, onChange }: { surface: TextureSurface; label: string; value: string | undefined; defaultId: TextureId | undefined; disabled?: boolean; onChange: (next: string) => void }) {
  const effective = value ?? defaultId ?? FLAT_TEXTURE
  return <div className="texture-picker" role="group" aria-label={label}>
    {texturesFor(surface).map((item) => <button key={item.id} type="button" disabled={disabled} className={effective === item.id ? 'active' : ''} aria-pressed={effective === item.id} onClick={() => onChange(item.id)} title={`${item.description} · ${item.tileM} m tile · CC0 by ${item.author}`}>
      <i style={{ backgroundImage: `url(${staticAssetUrl(texturePreviewFor(item.id))})` }} /><span>{item.name}{item.id === defaultId ? ' · default' : ''}</span>
    </button>)}
    <button type="button" disabled={disabled} className={effective === FLAT_TEXTURE ? 'active' : ''} aria-pressed={effective === FLAT_TEXTURE} onClick={() => onChange(FLAT_TEXTURE)} title="Plain colour without a scan"><i className="flat" /><span>Flat colour{defaultId ? '' : ' · default'}</span></button>
  </div>
}

function ZoneSurfaceEditor({ zone }: { zone: LandscapeZone }) {
  const commitCommand = useStudioStore((state) => state.commitCommand); const setToast = useStudioStore((state) => state.setToast)
  const choose = (textureId: string) => {
    try {
      commitCommand({ type: 'landscape.update', action: 'set-surface', zoneRef: zone.ref, textureId })
      setToast(`${zone.name} now wears ${textureId === FLAT_TEXTURE ? 'a flat colour' : textureById(textureId as TextureId).name}. Ctrl+Z to undo.`)
    } catch (error) { setToast(error instanceof Error ? error.message : 'Surface could not be changed.') }
  }
  return <section className="zone-surface-editor" aria-label={`Surface for ${zone.name}`}>
    <header><div><h3>Ground scan</h3><small>{zone.kind} zone · {zone.locked ? 'locked, surface fixed' : 'applies at once · agents use landscape set-surface'}</small></div></header>
    <TexturePicker surface="ground" label={`Ground scan for ${zone.name}`} value={zone.textureId} defaultId={defaultGroundTexture(zone.kind)} disabled={zone.locked} onChange={choose} />
  </section>
}

function WallFinishEditor({ building, wall }: { building: BuildingModel; wall: Pick<WallModel, 'ref' | 'finish'> }) {
  const project = useStudioStore((state) => state.project); const commitCommands = useStudioStore((state) => state.commitCommands); const setSelectedRef = useStudioStore((state) => state.setSelectedRef); const setToast = useStudioStore((state) => state.setToast)
  const current = resolveWallFinish(wall, building.architecturalStyle); const [material, setMaterial] = useState<WallMaterial>(current.material); const [colorHex, setColorHex] = useState(current.colorHex); const [textureId, setTextureId] = useState<string | undefined>(current.textureId)
  useEffect(() => { const next = resolveWallFinish(wall, building.architecturalStyle); setMaterial(next.material); setColorHex(next.colorHex); setTextureId(next.textureId) }, [building.architecturalStyle, wall.finish, wall.ref])
  const chooseMaterial = (next: WallMaterial) => { const definition = wallFinishCatalog.find((item) => item.id === next)!; setMaterial(next); setColorHex(definition.defaultColor); setTextureId(undefined) }
  const applyFinish = (scope: WallFinishScope) => {
    try {
      const commands = wallFinishCommands(project, { buildingRef: building.ref, scope, wallRef: wall.ref, material, colorHex, ...(textureId !== undefined ? { textureId } : {}) })
      commitCommands(commands, `${wallFinishCatalog.find((item) => item.id === material)?.label ?? 'Wall finish'} applied to ${scope === 'wall' ? 'selected wall' : 'all exterior walls'}. Ctrl+Z to undo.`)
      setSelectedRef(wall.ref)
    } catch (error) { setToast(error instanceof Error ? error.message : 'Wall finish could not be applied.') }
  }
  const validColor = /^#[0-9a-fA-F]{6}$/.test(colorHex); const textured = Boolean(resolveWallTexture({ material, colorHex, textureId }))
  return <section className="wall-finish-editor" aria-label={`Wall finish for ${wallLabel(wall)}`}>
    <header><div><h3>Wall finish</h3><small>{textured ? 'Scanned material · colour applied as a light tint' : 'Opaque material · selected or all exterior walls'}</small></div><span className="finish-current" style={{ backgroundColor: validColor ? colorHex : current.colorHex }} /></header>
    <div className="finish-materials" role="group" aria-label="Wall material">{wallFinishCatalog.map((item) => <button key={item.id} className={material === item.id ? 'active' : ''} aria-pressed={material === item.id} onClick={() => chooseMaterial(item.id)}><i style={{ backgroundColor: item.defaultColor }} /><span><strong>{item.label}</strong><small>{item.description}</small></span></button>)}</div>
    <TexturePicker surface="wall" label="Wall scan" value={textureId} defaultId={defaultWallTexture(material)} onChange={setTextureId} />
    <div className="finish-color"><label><span>{textured ? 'Tint over texture' : 'Custom color'}</span><input type="color" value={validColor ? colorHex : current.colorHex} onChange={(event) => setColorHex(event.target.value.toUpperCase())} aria-label="Wall color picker" /></label><input type="text" value={colorHex} onChange={(event) => setColorHex(event.target.value)} pattern="#[0-9a-fA-F]{6}" aria-label="Wall color hex" /></div>
    <div className="finish-actions"><button className="save-finish" disabled={!validColor} onClick={() => applyFinish('wall')}>Apply to this wall</button><button disabled={!validColor} onClick={() => applyFinish('all-exterior')}>Apply to all exterior</button></div>
  </section>
}

function OpeningEditor({ building, wall, selectedRef }: { building: BuildingModel; wall: WallModel; selectedRef: string | null }) {
  const project = useStudioStore((state) => state.project); const commitCommand = useStudioStore((state) => state.commitCommand); const commitCommands = useStudioStore((state) => state.commitCommands); const setSelectedRef = useStudioStore((state) => state.setSelectedRef); const setToast = useStudioStore((state) => state.setToast)
  const activeLayout = inferWallOpeningLayout(wall)
  const applyLayout = (preset: WallOpeningLayoutPreset) => {
    if (activeLayout === preset) { setToast(`This wall already uses ${wallOpeningLayoutPresets.find((item) => item.id === preset)?.label.toLowerCase()}.`); return }
    try {
      commitCommands(wallOpeningLayoutCommands(project, building.ref, wall.ref, preset), `${wallOpeningLayoutPresets.find((item) => item.id === preset)?.label ?? 'Façade'} applied. Ctrl+Z to undo.`)
      setSelectedRef(wall.ref)
    } catch (error) { setToast(error instanceof Error ? error.message : 'Façade layout could not be applied.') }
  }
  const saveOpening = (event: React.FormEvent<HTMLFormElement>, openingRef: string) => {
    event.preventDefault(); const values = new FormData(event.currentTarget); const number = (name: string) => Number(values.get(name))
    try {
      commitCommand({ type: 'opening.update', action: 'resize', buildingRef: building.ref, wallRef: wall.ref, openingRef, offsetM: number('offsetM'), widthM: number('widthM'), heightM: number('heightM'), sillM: number('sillM') })
      setSelectedRef(openingRef); setToast('Opening dimensions updated. Ctrl+Z to undo.')
    } catch (error) { setToast(error instanceof Error ? error.message : 'Opening could not be updated.') }
  }
  const removeOpening = (openingRef: string) => {
    try {
      commitCommand({ type: 'opening.update', action: 'remove', buildingRef: building.ref, wallRef: wall.ref, openingRef })
      setSelectedRef(wall.ref); setToast('Opening removed and wall closed. Ctrl+Z to undo.')
    } catch (error) { setToast(error instanceof Error ? error.message : 'Opening could not be removed.') }
  }
  const addWindow = () => {
    try {
      const slot = nextOpeningSlot(wall); const sequence = building.walls.flatMap((item) => item.openings).filter((opening) => opening.ref.startsWith(`opening/${wall.ref.replace('wall/', '').replaceAll('/', '-')}-window-`)).length + 1
      const openingRef = `opening/${wall.ref.replace('wall/', '').replaceAll('/', '-')}-window-${sequence}`
      commitCommand({ type: 'opening.update', action: 'add', buildingRef: building.ref, wallRef: wall.ref, openingRef, kind: 'window', ...slot, heightM: 1.5, sillM: 0.8 })
      setSelectedRef(openingRef); setToast('Window added. Edit its dimensions below or press Ctrl+Z to undo.')
    } catch (error) { setToast(error instanceof Error ? error.message : 'Window could not be added.') }
  }
  return <section className="opening-editor" aria-label={`Openings on ${wallLabel(wall)}`} data-wall-ref={wall.ref}>
    <WallFinishEditor building={building} wall={wall} />
    <header><div><h3>Façade layout</h3><small>{wallLength(wall).toFixed(2)} m wall · {activeLayout === 'custom' ? 'custom openings' : wallOpeningLayoutPresets.find((item) => item.id === activeLayout)?.label}</small></div></header>
    <div className="facade-layouts" role="group" aria-label={`Façade layout for ${wallLabel(wall)}`}>{wallOpeningLayoutPresets.map((preset) => <button key={preset.id} className={activeLayout === preset.id ? 'active' : ''} aria-pressed={activeLayout === preset.id} onClick={() => applyLayout(preset.id)}>
      <span className={`facade-diagram ${preset.id}`} aria-hidden="true"><i /><i /></span><strong>{preset.label}</strong><small>{preset.description}</small>
    </button>)}</div>
    <div className="opening-detail-head"><div><h3>Fine controls</h3><small>{wall.openings.length} opening{wall.openings.length === 1 ? '' : 's'}</small></div><button className="add-opening" onClick={addWindow}>+ Window</button></div>
    {!wall.openings.length && <p className="empty-openings">This wall is solid. Add a window when needed.</p>}
    <div className="opening-list">{wall.openings.map((opening) => <form key={`${opening.ref}-${project.revision}`} className={selectedRef === opening.ref ? 'opening-row active' : 'opening-row'} onSubmit={(event) => saveOpening(event, opening.ref)} aria-label={`Edit opening ${opening.ref}`}>
      <button type="button" className="opening-name" onClick={() => setSelectedRef(opening.ref)}><span>{opening.kind}</span><strong>{opening.ref.split('/').at(-1)?.replaceAll('-', ' ')}</strong></button>
      <div className="opening-fields">
        <label><span>Position</span><input name="offsetM" type="number" min="0" max={wallLength(wall)} step="0.05" defaultValue={opening.offsetM} /></label>
        <label><span>Width</span><input name="widthM" type="number" min="0.2" step="0.05" defaultValue={opening.widthM} /></label>
        <label><span>Height</span><input name="heightM" type="number" min="0.2" step="0.05" defaultValue={opening.heightM} /></label>
        <label><span>Sill</span><input name="sillM" type="number" min="0" step="0.05" defaultValue={opening.sillM} /></label>
      </div>
      <div className="opening-actions"><button type="submit" className="save-opening">Save</button><button type="button" className="remove-opening" onClick={() => removeOpening(opening.ref)} aria-label={`Remove opening ${opening.ref}`}>Remove</button></div>
    </form>)}</div>
    <p className="opening-note"><span>Position</span> is measured from the wall’s start point. WebMCP uses these same opening references and metre values.</p>
  </section>
}

function AddHouseCard() {
  const project = useStudioStore((state) => state.project); const commitCommand = useStudioStore((state) => state.commitCommand); const setSelectedRef = useStudioStore((state) => state.setSelectedRef); const setToast = useStudioStore((state) => state.setToast); const refocusCamera = useStudioStore((state) => state.refocusCamera)
  const addHouse = () => {
    try {
      commitCommand({ type: 'building.update', action: 'add', buildingRef: 'house/main', name: `${project.name} house`, kind: 'house', position: { x: 0, z: 0 } })
      setSelectedRef('house/main'); refocusCamera(); setToast('House added at the plot centre with four walls. Apply the modern barn preset or edit the walls. Ctrl+Z to undo.')
    } catch (error) { setToast(error instanceof Error ? error.message : 'House could not be added.') }
  }
  return <section className="house-presets add-house" aria-label="Add a house"><h3>Empty plot</h3><p>Start with a single-storey house at the plot centre; the modern barn preset and every WebMCP proposal work from there.</p><button onClick={addHouse}><span>Add a house</span><small>8 × 8 m · classic gable</small><b>ADD</b></button></section>
}

const plotOutlinePoints = (boundary: Polygon2) => {
  const xs = boundary.map((point) => point.x); const zs = boundary.map((point) => point.z)
  const minX = Math.min(...xs); const minZ = Math.min(...zs); const scale = 56 / Math.max(Math.max(...xs) - minX, Math.max(...zs) - minZ, 1)
  const width = (Math.max(...xs) - minX) * scale; const depth = (Math.max(...zs) - minZ) * scale
  return boundary.map((point) => `${(4 + (64 - width) / 2 - 4 + (point.x - minX) * scale).toFixed(1)},${(4 + (56 - depth) / 2 - 4 + (point.z - minZ) * scale).toFixed(1)}`).join(' ')
}
function PlotOutline({ boundary }: { boundary: Polygon2 }) {
  return <svg className="plot-outline" viewBox="0 0 64 56" aria-hidden="true"><polygon points={plotOutlinePoints(boundary)} /></svg>
}

type TerrainFormValues = Record<keyof TerrainInput, string>
const terrainFormDefaults = (): TerrainFormValues => ({ name: defaultTerrainInput.name, widthM: String(defaultTerrainInput.widthM), depthM: String(defaultTerrainInput.depthM), northDegrees: String(defaultTerrainInput.northDegrees), latitude: String(defaultTerrainInput.latitude), longitude: String(defaultTerrainInput.longitude), timezone: defaultTerrainInput.timezone })
const timezoneOptions = (() => { try { const values = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ?? []; return values.length ? values : ['Europe/Warsaw', 'UTC'] } catch { return ['Europe/Warsaw', 'UTC'] } })()

/** The start screen: continue a saved project, reset to the bundled Zielonki study, or describe a new plot. */
function StartScreen() {
  const open = useStudioStore((state) => state.launcherOpen); const saved = useStudioStore((state) => state.savedWorkspaces); const hydrated = useStudioStore((state) => state.hydrated); const project = useStudioStore((state) => state.project)
  const [favoriteRef, setFavoriteRef] = useState<string | null>(() => { try { return localStorage.getItem('house.favoriteProject') } catch { return null } })
  useEffect(() => {
    const update = (event: StorageEvent) => { if (event.key === 'house.favoriteProject' || event.key === null) { try { setFavoriteRef(localStorage.getItem('house.favoriteProject')) } catch { /* Keep the current preference if storage is unavailable. */ } } }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [])
  const toggleFavorite = (ref: string) => {
    try {
      const next = favoriteRef === ref ? null : ref
      if (next) localStorage.setItem('house.favoriteProject', next)
      else localStorage.removeItem('house.favoriteProject')
      setFavoriteRef(next)
    } catch { useStudioStore.getState().setToast('Nie udało się zapisać ulubionego projektu. Spróbuj ponownie.') }
  }
  const [showOtherVersions, setShowOtherVersions] = useState(false)
  const projectGroups = groupWorkspaces(saved, favoriteRef).filter((item) => item.ref !== REFERENCE_HOUSE_REF)
  const featuredRefs = [ARCHITEKT_REF, ARCHITEKT_711_REF, ARCHITEKT_711_FLUSH_REF, ARCHITEKT_711_ENTRY_REF, ARCHITEKT_711_V2_REF, ARCHITEKT_711_STAIRS_REF, NOWE_MPZP_REF, NOWE_MPZP_V2_REF]
  const hasMainProject = projectGroups.some((item) => featuredRefs.includes(item.ref))
  const showHistory = showOtherVersions || !hasMainProject
  const visibleProjects = showHistory
    ? projectGroups
    : projectGroups.filter((item) => featuredRefs.includes(item.ref)).sort((a, b) =>
      Number(b.ref === favoriteRef) - Number(a.ref === favoriteRef) || featuredRefs.indexOf(a.ref) - featuredRefs.indexOf(b.ref))
  const [expandedProjects, setExpandedProjects] = useState<string[]>([])
  const syncConflicts = useStudioStore((state) => state.projectSyncConflicts)
  const loading = useStudioStore((state) => state.loadingWorkspaces)
  const renameWorkspace = useStudioStore((state) => state.renameWorkspace)
  const [renameRef, setRenameRef] = useState<string | null>(null)
  const [versionName, setVersionName] = useState('')
  const [renameError, setRenameError] = useState('')
  const [savingName, setSavingName] = useState(false)
  const renameTrigger = useRef<HTMLButtonElement | null>(null)
  const closeLauncher = useStudioStore((state) => state.closeLauncher); const openLauncher = useStudioStore((state) => state.openLauncher); const startTerrain = useStudioStore((state) => state.startTerrain); const openWorkspace = useStudioStore((state) => state.openWorkspace); const setToast = useStudioStore((state) => state.setToast)
  const [mode, setMode] = useState<'choose' | 'terrain'>('choose'); const [values, setValues] = useState<TerrainFormValues>(terrainFormDefaults); const [errors, setErrors] = useState<Partial<TerrainFormValues>>({}); const [removeRef, setRemoveRef] = useState<string | null>(null)
  const dialog = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!open) return
    const trigger = document.activeElement
    setMode('choose'); setRemoveRef(null); setRenameRef(null); setShowOtherVersions(false); setExpandedProjects([])
    const timer = window.setTimeout(() => dialog.current?.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled])')?.focus(), 0)
    return () => {
      window.clearTimeout(timer)
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    }
  }, [open])
  useEffect(() => { if (mode === 'terrain') window.setTimeout(() => dialog.current?.querySelector<HTMLElement>('input')?.focus(), 0) }, [mode])
  if (!open) return null
  const focusable = () => Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), summary') ?? []).filter((item) => item.getClientRects().length > 0)
  const cancelRename = () => { setRenameRef(null); setRenameError(''); window.setTimeout(() => renameTrigger.current?.focus(), 0) }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.stopPropagation(); if (savingName) return; if (renameRef) cancelRename(); else if (mode === 'terrain') setMode('choose'); else if (hydrated) closeLauncher(); return }
    if (event.key !== 'Tab') return
    const items = focusable(); if (!items.length) return
    const index = items.indexOf(document.activeElement as HTMLElement)
    if (event.shiftKey && index <= 0) { event.preventDefault(); items[items.length - 1].focus() }
    else if (!event.shiftKey && index === items.length - 1) { event.preventDefault(); items[0].focus() }
  }
  const field = (key: keyof TerrainInput, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className={key === 'name' ? 'full' : ''}><span>{label}</span><input name={key} value={values[key]} aria-invalid={Boolean(errors[key])} onChange={(event) => setValues({ ...values, [key]: event.target.value })} {...props} />{errors[key] && <em className="field-error" role="alert">{errors[key]}</em>}</label>
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const numeric = (value: string) => value.trim() === '' ? Number.NaN : Number(value)
    const candidate = { name: values.name, widthM: numeric(values.widthM), depthM: numeric(values.depthM), northDegrees: numeric(values.northDegrees), latitude: numeric(values.latitude), longitude: numeric(values.longitude), timezone: values.timezone }
    const parsed = TerrainInputSchema.safeParse(candidate)
    if (!parsed.success) { const next: Partial<TerrainFormValues> = {}; for (const issue of parsed.error.issues) { const key = issue.path[0] as keyof TerrainInput; if (key && !next[key]) next[key] = issue.message.startsWith('Invalid input') || issue.message.startsWith('Expected') ? 'Enter a number.' : issue.message }; setErrors(next); return }
    setErrors({})
    try { startTerrain(parsed.data) } catch (error) { setToast(error instanceof Error ? error.message : 'Terrain could not be created.') }
  }
  const remove = async (ref: string) => { try { await runWorkspaceActivity(async () => { await flushAutosave(); await deleteWorkspace(ref); if (useStudioStore.getState().project.ref === ref) useStudioStore.getState().setHydrated(false); setRemoveRef(null); await openLauncher() }) } catch (error) { setToast(error instanceof Error ? error.message : 'Project could not be removed.') } }
  const saveName = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!renameRef || savingName) return
    setSavingName(true)
    setRenameError('')
    try { await renameWorkspace(renameRef, versionName); cancelRename() }
    catch (error) { setRenameError(error instanceof Error ? error.message : 'Nie udało się zapisać nazwy.') }
    finally { setSavingName(false) }
  }
  return <div className="start-screen-scrim"><section className="start-screen" role="dialog" aria-modal="true" aria-labelledby="start-screen-title" ref={dialog} onKeyDown={onKeyDown}>
    <p className="eyebrow">PROJEKTY</p>
    <h2 id="start-screen-title">Który projekt chcesz otworzyć?</h2>
    {mode === 'choose' ? <>
      {loading && <p role="status">Wczytywanie zapisanych i opublikowanych projektów…</p>}
      {syncConflicts.length > 0 && (showHistory || visibleProjects.some(group => group.hasConflict)) && <div role="alert"><p>Opublikowana wersja i Twój zapis mają sprzeczne zmiany. Oba zapisy są zachowane. Otwórz archiwum, a potem rozwiń „Wersje” przy projekcie, aby otworzyć wersję oznaczoną jako konflikt.</p><details><summary>Pokaż konflikty ({syncConflicts.length})</summary><ul>{syncConflicts.map((path) => <li key={path}>{path}</li>)}</ul></details></div>}
      {visibleProjects.length > 0 && <div className="start-saved"><h3>Twoje projekty</h3>{visibleProjects.map((group, index) => {
        const current = group.current
        const versions = current ? [current, ...group.versions] : group.versions
        const expanded = expandedProjects.includes(group.ref)
        const renameItem = versions.find((item) => item.ref === renameRef)
        const removeItem = versions.find((item) => item.ref === removeRef)
        const beginRename = (event: React.MouseEvent<HTMLButtonElement>, item: typeof versions[number]) => {
          renameTrigger.current = event.currentTarget; setRenameRef(item.ref); setVersionName(item.name); setRenameError(''); setRemoveRef(null)
        }
        return <article className="project-group" key={group.ref} aria-label={`Projekt: ${group.name}`}>
          <div className="project-card">
            <PlotOutline boundary={(current ?? group.versions[0]).boundary} />
            <div><strong>{group.name}</strong><small>{group.ref === NOWE_MPZP_REF ? 'Podprojekt architekt · wyłożenie MPZP 19.10.2026' : current ? 'Bieżący projekt' : 'Zachowana historia · brak bieżącego zapisu'}</small>{group.hasConflict && <span className="project-conflict">Wersja z konfliktem do sprawdzenia</span>}</div>
            <div className="project-card-actions">
              <button className="project-favorite" aria-label={`${favoriteRef === group.ref ? 'Usuń z ulubionych' : 'Oznacz jako ulubiony'}: ${group.name}`} title={favoriteRef === group.ref ? 'Ulubiony projekt' : 'Oznacz jako ulubiony'} aria-pressed={favoriteRef === group.ref} onClick={() => toggleFavorite(group.ref)}><Heart size={20} fill={favoriteRef === group.ref ? 'currentColor' : 'none'} aria-hidden="true" /></button>
              {current && <><button disabled={savingName} aria-label={`Otwórz projekt: ${group.name}`} className={index === 0 ? 'primary' : ''} onClick={() => void openWorkspace(current.ref)}>Otwórz projekt</button><button disabled={savingName} aria-label={`Zmień nazwę: ${group.name}`} aria-expanded={renameRef === current.ref} onClick={(event) => beginRename(event, current)}>Zmień nazwę</button></>}
              {showHistory && <button disabled={savingName} className="project-versions-toggle" aria-expanded={expanded} aria-controls={`versions-${group.ref}`} onClick={() => { setExpandedProjects((refs) => expanded ? refs.filter((ref) => ref !== group.ref) : [...refs, group.ref]); setRenameRef(null); setRemoveRef(null) }}><span aria-hidden="true">{expanded ? '▾' : '▸'}</span> Wersje ({versions.length})</button>}
            </div>
          </div>
          {expanded && <div className="project-versions" id={`versions-${group.ref}`} role="region" aria-label={`Wersje projektu: ${group.name}`}>
            {versions.map((item) => <div className="project-version" key={item.ref}>
              <div><strong>r{item.revision} <span>{item.ref === current?.ref ? 'Bieżąca wersja' : workspaceVersionKind(item.ref)}</span></strong><small>{new Date(item.updatedAt).toLocaleString()} · {item.proposalCount} propozycji</small>{item.ref !== current?.ref && <small className="project-version-name">{item.name}</small>}</div>
              <div className="project-card-actions"><button disabled={savingName} aria-label={`Otwórz wersję r${item.revision}: ${item.name}`} onClick={() => void openWorkspace(item.ref)}>Otwórz</button>{item.ref !== current?.ref && <button disabled={savingName} aria-label={`Zmień nazwę wersji r${item.revision}: ${item.name}`} onClick={(event) => beginRename(event, item)}>Nazwij wersję</button>}<button disabled={savingName} aria-label={`Remove ${item.name}`} onClick={() => { cancelRename(); setRemoveRef(removeRef === item.ref ? null : item.ref) }}>Usuń zapis</button></div>
            </div>)}
          </div>}
          {renameItem && <form className="project-name-form" aria-label={`Nazwa ${renameItem.ref === current?.ref ? 'projektu' : 'wersji'}: ${renameItem.name}`} onSubmit={(event) => void saveName(event)}>
            <label htmlFor="version-name">{renameItem.ref === current?.ref ? 'Nazwa projektu' : 'Nazwa wersji'}</label>
            <input id="version-name" value={versionName} maxLength={120} autoComplete="off" autoFocus onFocus={(event) => event.currentTarget.select()} disabled={savingName} aria-invalid={Boolean(renameError)} aria-describedby={renameError ? 'version-name-error' : undefined} onChange={(event) => { setVersionName(event.target.value); setRenameError('') }} />
            <div className="project-name-suggestions" role="group" aria-label="Propozycje nazw"><span>Propozycje:</span>{['Bez garażu', 'Z garażem', 'Z wiatą z przodu', 'Z wiatą od ogrodu', 'Z osobnym budynkiem gospodarczym'].map((name) => <button type="button" key={name} disabled={savingName} onClick={() => { setVersionName(name); setRenameError('') }}>{name}</button>)}</div>
            {renameError && <p id="version-name-error" className="field-error" role="alert">{renameError}</p>}
            <div className="project-card-actions"><button type="submit" className="primary" disabled={savingName || !versionName.trim()}>{savingName ? 'Zapisywanie…' : 'Zapisz nazwę'}</button><button type="button" disabled={savingName} onClick={cancelRename}>Anuluj</button></div>
          </form>}
          {removeItem && <div className="remove-confirm"><span>Usunąć zapis r{removeItem.revision} „{removeItem.name}” i jego propozycje z tej przeglądarki? Pozostałe wersje zostaną zachowane.</span><button onClick={() => setRemoveRef(null)}>Zachowaj</button><button className="confirm-delete" onClick={() => void remove(removeItem.ref)}>Usuń zapis</button></div>}
        </article>
      })}</div>}
      {hasMainProject && <div className="start-actions"><button type="button" aria-expanded={showOtherVersions} onClick={() => { setShowOtherVersions((value) => !value); setExpandedProjects([]); cancelRename(); setRemoveRef(null) }}>{showOtherVersions ? 'Zamknij archiwum' : 'Archiwum i pozostałe projekty'}</button></div>}
      {showHistory && <div className="start-options">
        <button className="start-card" disabled={savingName} onClick={() => { cancelRename(); setMode('terrain') }}><strong>Nowa działka</strong><span>Pusta prostokątna działka z własnymi wymiarami, kierunkiem północy i współrzędnymi, gotowa na dom.</span></button>
      </div>}
      {hydrated && <div className="start-actions"><button disabled={savingName} onClick={closeLauncher}>Keep working on {project.name}</button></div>}
    </> : <form className="terrain-form" aria-label="Nowa działka" onSubmit={submit} noValidate>
      {field('name', 'Plot name', { type: 'text', maxLength: 60, autoComplete: 'off' })}
      {field('widthM', "Szerokość (m)", { type: 'number', min: 5, max: 500, step: 0.5, inputMode: 'decimal' })}
      {field('depthM', "Głębokość (m)", { type: 'number', min: 5, max: 500, step: 0.5, inputMode: 'decimal' })}
      {field('northDegrees', 'North (°)', { type: 'number', min: -180, max: 180, step: 0.1, inputMode: 'decimal' })}
      <label><span>Timezone</span><select name="timezone" value={values.timezone} onChange={(event) => setValues({ ...values, timezone: event.target.value })}>{timezoneOptions.map((zone) => <option key={zone} value={zone}>{zone}</option>)}</select>{errors.timezone && <em className="field-error" role="alert">{errors.timezone}</em>}</label>
      {field('latitude', 'Latitude', { type: 'number', min: -90, max: 90, step: 0.0001, inputMode: 'decimal' })}
      {field('longitude', 'Longitude', { type: 'number', min: -180, max: 180, step: 0.0001, inputMode: 'decimal' })}
      <p className="full terrain-note">North is the rotation of true north from the plot's +z axis. Monthly temperatures and rain copy the bundled Zielonki normal; the coordinates and timezone drive the sun.</p>
      <div className="full start-actions"><button type="button" onClick={() => setMode('choose')}>Back</button><button type="submit" className="primary">Create terrain</button></div>
    </form>}
  </section></div>
}

function Inspector() {
  const confirmationVariantRef = useStudioStore((state) => state.confirmationVariantRef)
  const project = useStudioStore((state) => state.project); const selectedRef = useStudioStore((state) => state.selectedRef); const issues = useStudioStore((state) => state.variants)
  const useModernBarnPreset = useStudioStore((state) => state.useModernBarnPreset)
  const beginReposition = useStudioStore((state) => state.beginReposition); const createVariant = useStudioStore((state) => state.createVariant); const reopenProposal = useStudioStore((state) => state.reopenProposal); const commitCommand = useStudioStore((state) => state.commitCommand); const setToast = useStudioStore((state) => state.setToast)
  const [deleteRef, setDeleteRef] = useState<string | null>(null)
  const metrics = calculateMetrics(project); const building = project.buildings.find((item) => item.ref === selectedRef); const fixture = project.landscape.fixtures.find((item) => item.ref === selectedRef)
  const plant = project.landscape.plants.find((item) => item.ref === selectedRef); const zone = project.landscape.zones.find((item) => item.ref === selectedRef)
  const selectedRoofSegment = project.buildings.flatMap((item) => item.roof.segments).find((item) => item.ref === selectedRef)
  const gableEntries = project.buildings.flatMap((item) => gableWallsForBuilding(item).map((gable) => ({ building: item, gable })))
  const selectedGableEntry = gableEntries.find(({ gable }) => gable.ref === selectedRef)
  const selectedGableWall = selectedGableEntry?.gable; const selectedGableBuilding = selectedGableEntry?.building
  const selectedGableFinish = selectedGableWall && selectedGableBuilding ? resolveGableWallFinish(selectedGableBuilding, selectedGableWall) : undefined
  const openingBuilding = project.buildings.find((item) => item.walls.some((wall) => wall.ref === selectedRef || wall.openings.some((opening) => opening.ref === selectedRef)))
  const selectedWall = openingBuilding?.walls.find((wall) => wall.ref === selectedRef || wall.openings.some((opening) => opening.ref === selectedRef))
  const selectedOpening = selectedWall?.openings.find((opening) => opening.ref === selectedRef)
  const exteriorWalls = project.buildings.flatMap((item) => item.walls.filter((wall) => item.interiorSource ? isExteriorWall(item, wall) : item.spaces.filter((space) => space.boundary.some((boundary) => boundary.wallRef === wall.ref)).length <= 1))
  const selectedTitle = building?.name ?? fixture?.name ?? plant?.name ?? zone?.name ?? (selectedGableWall ? 'Gable wall' : selectedRoofSegment ? 'Roof segment' : selectedOpening ? `${selectedOpening.kind === 'window' ? "Okno" : "Drzwi"} opening` : selectedWall ? wallLabel(selectedWall) : selectedRef ? selectedRef.split('/').at(-1) : 'Project overview')
  const modernBarnActive = isModernBarnPreset(project)
  const actionObject = building ?? fixture ?? plant ?? zone; const movable = Boolean(building || fixture || plant || zone); const locked = actionObject && 'locked' in actionObject ? actionObject.locked : false
  const zoneCenter = zone ? polygonCentroid(zone.footprint) : null
  useEffect(() => setDeleteRef(null), [selectedRef])
  const unlockPlant = () => {
    if (!plant?.locked) return
    try {
      commitCommand({ type: 'plant.update', action: 'unlock', plantRef: plant.ref })
      setToast(`${plant.name} unlocked. You can now move or delete it. Ctrl+Z to undo.`)
    } catch (error) { setToast(error instanceof Error ? error.message : 'Plant could not be unlocked.') }
  }
  const proposeDelete = () => {
    if (!selectedRef || !actionObject || locked) return
    const command: ProjectCommand = building ? { type: 'building.update', action: 'remove', buildingRef: building.ref }
      : fixture ? { type: 'garden-fixture.update', action: 'remove', fixtureRef: fixture.ref }
        : plant ? { type: 'plant.update', action: 'remove', plantRef: plant.ref }
          : { type: 'landscape.update', action: 'remove', zoneRef: zone!.ref }
    const proposal = createVariant(`Delete ${selectedTitle}`, [command]); setDeleteRef(null); reopenProposal(proposal.ref)
  }
  if (confirmationVariantRef) return <aside className="inspector" key={confirmationVariantRef}><VariantApproval /></aside>
  return <aside className="inspector" key="selection">
    <PrecisionEditor />
    <p className="eyebrow">PROJECTV2 / SEMANTIC MODEL</p>
    <h2>{selectedTitle}</h2>
    <p className="muted">{selectedRef ?? 'Select a wall, shared slab, space, roof, landscape zone or plant.'}</p>
    {actionObject && <section className="object-actions" aria-label={`Actions for ${selectedTitle}`}>
      {plant && locked ? <div className="object-lock"><div><strong>Retained site feature</strong><span>Unlock this plant to move or delete it.</span></div><button className="unlock-object" onClick={unlockPlant}>Unlock</button></div> : <>
        {movable && <button disabled={locked} onClick={() => selectedRef && beginReposition(selectedRef)}>Move</button>}
        <button className="delete-object" disabled={locked} onClick={() => setDeleteRef(selectedRef)}>Delete</button>
      </>}
      {deleteRef === selectedRef && <div className="delete-confirm"><strong>Delete {selectedTitle}?</strong><span>This creates a reviewable proposal. Nothing changes until approval.</span><div><button onClick={() => setDeleteRef(null)}>Anuluj</button><button className="confirm-delete" onClick={proposeDelete}>Create delete proposal</button></div></div>}
    </section>}
    {building && <dl className="readout"><div><dt>Position</dt><dd>{building.position.x.toFixed(2)}, {building.position.z.toFixed(2)} m</dd></div><div><dt>Rotation</dt><dd>{building.rotationDegrees.toFixed(1)}°</dd></div><div><dt>Storeys</dt><dd>{building.storeys.length}</dd></div></dl>}
    {fixture && <dl className="readout"><div><dt>Fixture</dt><dd>{fixture.catalogId}</dd></div><div><dt>Position</dt><dd>{fixture.position.x.toFixed(2)}, {fixture.position.z.toFixed(2)} m</dd></div><div><dt>Rotation</dt><dd>{fixture.rotationDegrees.toFixed(1)}°</dd></div></dl>}
    {plant && <dl className="readout"><div><dt>Species</dt><dd>{plant.species}</dd></div><div><dt>Height</dt><dd>{plant.matureHeightM.toFixed(1)} m</dd></div><div><dt>Position</dt><dd>{plant.position.x.toFixed(2)}, {plant.position.z.toFixed(2)} m</dd></div><div><dt>Status</dt><dd>{plant.locked ? 'Retained' : 'Editable'}</dd></div></dl>}
    {zone && zoneCenter && <dl className="readout"><div><dt>Type</dt><dd>{zone.kind}</dd></div><div><dt>Center</dt><dd>{zoneCenter.x.toFixed(2)}, {zoneCenter.z.toFixed(2)} m</dd></div><div><dt>Status</dt><dd>{zone.locked ? 'Locked' : 'Editable'}</dd></div></dl>}
    {zone && <ZoneSurfaceEditor zone={zone} />}
    {selectedRoofSegment && <dl className="readout"><div><dt>Eaves</dt><dd>{selectedRoofSegment.baseElevationM.toFixed(2)} m</dd></div><div><dt>Pitch</dt><dd>{selectedRoofSegment.pitchDegrees.toFixed(1)}°</dd></div><div><dt>Finish</dt><dd>{selectedRoofSegment.finish.material}</dd></div></dl>}
    {selectedGableWall && <dl className="readout"><div><dt>Wall type</dt><dd>Triangular gable</dd></div><div><dt>Roof segment</dt><dd>{selectedGableWall.segmentRef.split('/').at(-1)?.replaceAll('-', ' ')}</dd></div><div><dt>Finish</dt><dd>{selectedGableFinish?.material}</dd></div></dl>}
    {selectedWall && openingBuilding ? <details><summary>Façade layout presets</summary><OpeningEditor building={openingBuilding} wall={selectedWall} selectedRef={selectedRef} /></details> : selectedGableWall && selectedGableBuilding && selectedGableFinish ? <WallFinishEditor building={selectedGableBuilding} wall={{ ref: selectedGableWall.ref, finish: selectedGableFinish }} /> : <>
      {project.buildings.length ? <section className="house-presets"><h3>House preset</h3><button className={modernBarnActive ? 'active' : ''} onClick={() => useModernBarnPreset()}><span>Modern barn</span><small>2 levels · 45° gable</small><b>{modernBarnActive ? 'ACTIVE' : 'USE'}</b></button></section> : <AddHouseCard />}
      <div className="metric-grid"><div><span>Floor area</span><strong>{metrics.homeAreaM2.toFixed(1)} m²</strong></div><div><span>Green</span><strong>{metrics.greenAreaM2.toFixed(0)} m²</strong></div><div><span>Plants</span><strong>{metrics.plantCount}</strong></div><div><span>Fixtures</span><strong>{metrics.fixtureCount}</strong></div></div>
    </>}
    <section className="model-tree"><h3>Buildings</h3>{!project.buildings.length && <p className="tree-empty">No buildings yet</p>}{project.buildings.map((item) => <button key={item.ref} onClick={() => useStudioStore.getState().setSelectedRef(item.ref)}><span>{item.name}</span><small>{item.storeys.length} storey</small></button>)}</section>
    <section className="model-tree wall-tree"><h3>Exterior walls</h3>{!exteriorWalls.length && <p className="tree-empty">No walls yet</p>}{exteriorWalls.map((wall) => <button key={wall.ref} className={selectedWall?.ref === wall.ref ? 'active' : ''} onClick={() => useStudioStore.getState().setSelectedRef(wall.ref)} aria-label={`Edit openings on ${wallLabel(wall)}`}><span>{wallLabel(wall)}</span><small>{wall.openings.length ? `${wall.openings.length} opening${wall.openings.length === 1 ? '' : 's'}` : 'solid'}</small></button>)}</section>
    <section className="model-tree wall-tree"><h3>Gable walls</h3>{gableEntries.map(({ gable }) => <button key={gable.ref} className={selectedGableWall?.ref === gable.ref ? 'active' : ''} onClick={() => useStudioStore.getState().setSelectedRef(gable.ref)}><span>{gable.segmentRef.split('/').at(-1)?.replaceAll('-', ' ')}</span><small>{gable.side} end</small></button>)}</section>
    <section className="model-tree plant-tree"><h3>Plants</h3>{!project.landscape.plants.length && <p className="tree-empty">No plants yet</p>}{project.landscape.plants.map((item) => <button key={item.ref} className={plant?.ref === item.ref ? 'active' : ''} onClick={() => useStudioStore.getState().setSelectedRef(item.ref)}><span>{item.name}</span><small>{item.species}{item.placementRole === 'context' ? ' · Neighbouring tree' : ''}</small></button>)}</section>
    <p className="muted footer-note">{issues.length} ghost variant{issues.length === 1 ? '' : 's'} · local metres · north {project.site.northDegrees.toFixed(1)}°</p>
  </aside>
}

const proposalFilters: Array<{ value: ProposalStatus | 'draft'; label: string }> = [
  { value: 'pending', label: 'Pending' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }, { value: 'stale', label: 'Stale' }, { value: 'draft', label: 'Drafts' },
]

function ProposalsPanel({ onClose }: { onClose: () => void }) {
  const proposals = useStudioStore((state) => state.proposals); const drafts = useStudioStore((state) => state.draftChangeSets)
  const reopenProposal = useStudioStore((state) => state.reopenProposal); const recreateProposal = useStudioStore((state) => state.recreateProposal)
  const [filter, setFilter] = useState<ProposalStatus | 'draft'>('pending'); const [selectedRef, setSelectedRef] = useState<string | null>(null)
  const counts = Object.fromEntries(proposalFilters.map(({ value }) => [value, value === 'draft' ? drafts.filter((draft) => draft.status === 'draft').length : proposals.filter((proposal) => proposal.status === value).length])) as Record<ProposalStatus | 'draft', number>
  const records = filter === 'draft' ? drafts : proposals.filter((proposal) => proposal.status === filter)
  const selected = records.find((record) => record.ref === selectedRef) ?? records[0]
  useEffect(() => { if (selected && selected.ref !== selectedRef) setSelectedRef(selected.ref) }, [selected, selectedRef])
  const isProposal = selected && 'metrics' in selected
  const review = () => { if (!selected || !isProposal) return; reopenProposal(selected.ref); onClose() }
  const recreate = () => { if (!selected || !isProposal) return; recreateProposal(selected.ref); onClose() }
  return <section className="proposals-panel" aria-label="Proposal review and history">
    <header><div><p className="eyebrow">PERSISTENT REVIEW / PROJECT r{useStudioStore.getState().project.revision}</p><h2>Propozycje</h2><small>Drafts, ghost variants and decisions are kept separately from undo history.</small></div><button className="close" onClick={onClose} aria-label="Close proposals">×</button></header>
    <nav className="proposal-filters" aria-label="Proposal status filters">{proposalFilters.map((item) => <button key={item.value} className={filter === item.value ? 'active' : ''} onClick={() => { setFilter(item.value); setSelectedRef(null) }}><span>{item.label}</span><b>{counts[item.value]}</b></button>)}</nav>
    <div className="proposals-body">
      <div className="proposal-list">{records.length ? records.map((record) => <button key={record.ref} className={selected?.ref === record.ref ? 'active' : ''} onClick={() => setSelectedRef(record.ref)}><span>{record.label}</span><small>{record.ref}</small><em>r{record.baseRevision} · {new Date(record.createdAt).toLocaleString()}</em></button>) : <p>No {filter} proposals.</p>}</div>
      <article className="proposal-detail">{selected ? <>
        <div className="proposal-detail-head"><div><span className={`proposal-status ${'status' in selected ? selected.status : 'draft'}`}>{'status' in selected ? selected.status : 'draft'}</span><h3>{selected.label}</h3><code>{selected.ref}</code></div>{isProposal && selected.status === 'pending' && <button onClick={review}>Review in scene</button>}{isProposal && selected.status === 'stale' && <button onClick={recreate}>Recreate from current revision</button>}</div>
        <dl><div><dt>Base revision</dt><dd>r{selected.baseRevision}</dd></div><div><dt>Operations</dt><dd>{selected.commands.length}</dd></div>{isProposal && <><div><dt>Floor area</dt><dd>{selected.metrics.homeAreaM2.toFixed(1)} m²</dd></div><div><dt>Validation</dt><dd>{selected.issues.filter((issue) => issue.severity === 'error').length ? `${selected.issues.filter((issue) => issue.severity === 'error').length} blocking` : 'Ready'}</dd></div></>}</dl>
        <h4>Operation audit</h4><ol>{selected.commands.map((command, index) => <li key={index}><span>{index + 1}</span><code>{command.type} · {Object.entries(command).filter(([key, value]) => key.endsWith('Ref') && typeof value === 'string').map(([, value]) => value).join(' · ')}</code></li>)}</ol>
        {isProposal && selected.issues.length > 0 && <><h4>Validation and warnings</h4><ul className="proposal-issues">{selected.issues.map((issue, index) => <li key={`${issue.code}-${index}`} className={issue.severity}>{issue.severity}: {issue.message}</li>)}</ul></>}
        {isProposal && selected.decisionAt && <p className="proposal-decision">Decision {new Date(selected.decisionAt).toLocaleString()}{selected.resultingRevision ? ` · project r${selected.resultingRevision}` : ''}{selected.rejectionReason ? ` · ${selected.rejectionReason}` : ''}</p>}
      </> : <div className="proposal-empty"><strong>Nothing here yet</strong><span>New records appear when WebMCP or the inspector creates a proposal.</span></div>}</article>
    </div>
  </section>
}

function ReportPanel() {
  const report = useStudioStore((state) => state.structureReport); const setReport = useStudioStore((state) => state.setStructureReport); const [selected, setSelected] = useState(0)
  useEffect(() => setSelected(0), [report?.ref])
  if (!report) return null
  const view = report.views[selected] ?? report.views[0]
  return <section className="report-panel" aria-label="Architectural structure report">
    <header><div><p className="eyebrow">VISIBLE-IN-PAGE REPORT</p><h2>Architectural set</h2><small>{report.projectName} · {report.views.length} drawings · project r{report.projectRevision}</small></div><button className="close" onClick={() => setReport(null)} aria-label="Close report">×</button></header>
    <div className="report-body">
      <div className="thumbs">{report.views.map((item, index) => <button key={`${item.type}-${index}`} className={selected === index ? 'active' : ''} onClick={() => setSelected(index)}><img src={item.imageUrl} alt={item.title} /><span>{item.title}</span></button>)}</div>
      <div className="drawing"><img src={view.imageUrl} alt={view.title} /><div><strong>{view.title}</strong><span>960 × 640 · ephemeral view</span></div></div>
      <div className="placement"><h3>Building placement</h3><table><thead><tr><th>Budynek</th><th>X / Z</th><th>Rotation</th><th>W × D × H</th><th>Base</th></tr></thead><tbody>{report.buildings.map((item) => <tr key={item.ref}><td>{item.name}<small>{item.ref}</small></td><td>{item.positionM.x.toFixed(2)} / {item.positionM.z.toFixed(2)} m</td><td>{item.rotationDegrees.toFixed(1)}°</td><td>{item.widthM.toFixed(2)} × {item.depthM.toFixed(2)} × {item.heightM.toFixed(2)} m</td><td>{item.baseElevationM.toFixed(2)} m</td></tr>)}</tbody></table></div>
    </div>
  </section>
}

const commandAudit = (command: ProjectCommand) => {
  const refs = Object.entries(command).filter(([key, value]) => (key.endsWith('Ref') || key === 'plantingRef') && typeof value === 'string').map(([, value]) => value)
  if (command.type === 'planting-area.update') refs.push(command.metadata.plantingRef, `${command.plants.length} plants`)
  return `${command.type}${refs.length ? ` · ${refs.join(' · ')}` : ''}`
}

function VariantApproval() {
  const project = useStudioStore((state) => state.project)
  const ref = useStudioStore((state) => state.confirmationVariantRef); const variant = useStudioStore((state) => state.variants.find((item) => item.ref === ref)); if (!ref || !variant) return null
  const blocking = variant.issues.filter((issue) => issue.severity === 'error')
  const issueKey = (issue: typeof variant.issues[number]) => JSON.stringify([issue.severity, issue.code, issue.subjectRef, issue.message])
  const existing = new Set(validateProject(project).filter(issue => issue.severity === 'warning').map(issueKey))
  const priorWarnings = variant.issues.filter(issue => issue.severity === 'warning' && existing.has(issueKey(issue)))
  const newIssues = variant.issues.filter(issue => issue.severity === 'error' || !existing.has(issueKey(issue)))
  return <div className="approval"><p className="eyebrow">GHOST VARIANT / {variant.commands.length} OPERATION{variant.commands.length === 1 ? '' : 'S'}</p><h2>{variant.label}</h2><p>Review the translucent proposal and its combined impact before one atomic approval.</p>
    <dl><div><dt>Floor area</dt><dd>{variant.metrics.homeAreaM2.toFixed(1)} m²</dd></div><div><dt>Plants</dt><dd>{variant.metrics.plantCount}</dd></div><div><dt>Fixtures</dt><dd>{variant.metrics.fixtureCount}</dd></div><div><dt>Validation</dt><dd>{blocking.length ? `${blocking.length} blocking` : 'Ready'}</dd></div></dl>
    <ol aria-label="Variant operation audit">{variant.commands.map((command, index) => <li key={index}><span>{index + 1}</span><code>{commandAudit(command)}</code></li>)}</ol>
    <div className="approval-actions"><button className="report-button" disabled={blocking.length > 0} onClick={() => resolveVariantConfirmation(true)}>Apply complete variant</button><button onClick={() => resolveVariantConfirmation(false)}>Reject all</button></div>
    {newIssues.length > 0 && <ul className="approval-issues">{newIssues.map((issue, index) => <li key={`${issue.code}-${index}`} className={issue.severity}>{issue.severity}: {issue.message}</li>)}</ul>}
    {priorWarnings.length > 0 && <details className="approval-existing-warnings"><summary>Istniejące uwagi do projektu ({priorWarnings.length})</summary><ul className="approval-issues">{priorWarnings.map((issue, index) => <li key={`${issue.code}-${index}`}>{issue.message}</li>)}</ul></details>}
    </div>
}

const monthDays = (month: number, year = 2026) => new Date(Date.UTC(year, month, 0)).getUTCDate()
const clockLabel = (hour: number) => { const minutes = Math.round(hour * 60); return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}` }

function SunWidget() {
  const project = useStudioStore((state) => state.project); const sunTime = useStudioStore((state) => state.sunTime); const setSunTime = useStudioStore((state) => state.setSunTime)
  const sunAnimation = useStudioStore((state) => state.sunAnimation); const setSunAnimation = useStudioStore((state) => state.setSunAnimation)
  const sunOverlay = useStudioStore((state) => state.sunOverlay); const setSunOverlay = useStudioStore((state) => state.setSunOverlay)
  const selectedRef = useStudioStore((state) => state.selectedRef)
  const { latitude, longitude, timezone } = project.climateProfile
  const events = sunriseSunset({ latitude, longitude, timezone }, sunTime); const sun = solarPosition({ latitude, longitude, timezone }, sunTime)
  const min = events ? Math.floor(events.sunriseHour * 4) / 4 : 0; const max = events ? Math.ceil(events.sunsetHour * 4) / 4 : 24
  useEffect(() => {
    if (sunAnimation === 'none') return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setInterval(() => {
      const state = useStudioStore.getState(); const current = state.sunTime
      if (sunAnimation === 'day') {
        const bounds = sunriseSunset({ latitude, longitude, timezone }, current); const low = bounds ? bounds.sunriseHour : 0; const high = bounds ? bounds.sunsetHour : 24
        const next = current.hour + (reduced ? 1 : 0.25); state.setSunTime({ hour: next > high ? low : next })
      } else {
        const nextDay = current.day + (reduced ? 30 : 3); const days = monthDays(current.month, current.year)
        if (nextDay > days) state.setSunTime({ month: current.month === 12 ? 1 : current.month + 1, day: nextDay - days, ...(current.year !== undefined && current.month === 12 ? { year: current.year + 1 } : {}) }); else state.setSunTime({ day: nextDay })
      }
    }, reduced ? 1000 : 120)
    return () => window.clearInterval(timer)
  }, [latitude, longitude, sunAnimation, timezone])
  const targetRef = project.landscape.zones.find((zone) => zone.ref === selectedRef)?.ref ?? 'site'
  const legendTop = sunOverlay.result ? Math.max(sunOverlay.result.sunHours.max, sunOverlay.result.daylightHours * 0.999) : 0
  return <details className="sun-control">
    <summary role="button" aria-label="Sun controls" aria-controls="sun-controls-panel" title="Show or hide sun controls">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></svg>
    </summary>
    <section id="sun-controls-panel" className="sun-widget" aria-label="Sun controls">
    <header><span className="eyebrow">SUN / LOCAL TIME</span><strong>{formatSunMoment(sunTime.month, sunTime.day, sunTime.hour)}</strong></header>
    <div className="sun-fields">
      <label><span>Month</span><select aria-label="Sun month" value={sunTime.month} onChange={(event) => setSunTime({ month: Number(event.target.value) })}>{monthNames.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}</select></label>
      <label><span>Day</span><input type="number" aria-label="Sun day" min={1} max={monthDays(sunTime.month, sunTime.year)} value={sunTime.day} onChange={(event) => setSunTime({ day: Number(event.target.value) })} /></label>
    </div>
    {window.innerWidth <= 900 ? <PrecisionField label='Local time' min={min} max={max} step={0.25} value={Math.min(max, Math.max(min, sunTime.hour))} onChange={(hour) => { if (Number.isFinite(hour)) setSunTime({ hour }) }} /> : <label className="sun-slider"><span>Local time</span><input type="range" aria-label="Local time" min={min} max={max} step={0.25} value={Math.min(max, Math.max(min, sunTime.hour))} onChange={(event) => setSunTime({ hour: Number(event.target.value) })} /><small>{events ? `${clockLabel(events.sunriseHour)} sunrise · ${clockLabel(events.sunsetHour)} sunset` : 'No sunrise or sunset on this date'}</small></label>}
    <dl className="sun-readout"><div><dt>Altitude</dt><dd>{sun.altitudeDeg.toFixed(1)}°</dd></div><div><dt>Azimuth</dt><dd>{sun.azimuthDeg.toFixed(0)}°</dd></div><div><dt>Daylight</dt><dd>{events ? `${events.daylightHours.toFixed(1)} h` : '—'}</dd></div></dl>
    <div className="sun-actions">
      <button className={sunAnimation === 'day' ? 'active' : ''} aria-pressed={sunAnimation === 'day'} onClick={() => setSunAnimation(sunAnimation === 'day' ? 'none' : 'day')}>Play day</button>
      <button className={sunAnimation === 'year' ? 'active' : ''} aria-pressed={sunAnimation === 'year'} onClick={() => setSunAnimation(sunAnimation === 'year' ? 'none' : 'year')}>Play year</button>
      <button className={sunOverlay.enabled ? 'active' : ''} aria-pressed={sunOverlay.enabled} onClick={() => setSunOverlay({ enabled: !sunOverlay.enabled, targetRef, result: null })}>Sun hours</button>
    </div>
    {sunOverlay.enabled && sunOverlay.result && <div className="sun-legend" aria-label="Sun hours legend">
      <i style={{ background: `linear-gradient(90deg, ${sunHoursColor(0)}, ${sunHoursColor(0.5)}, ${sunHoursColor(1)})` }} />
      <div><span>0 h</span><span>{legendTop.toFixed(1)} h direct sun</span></div>
      <small>{sunOverlay.targetRef ?? 'site'} · mean {sunOverlay.result.sunHours.mean.toFixed(1)} h · {sunOverlay.result.expectedSunHours.toFixed(1)} h expected after typical cloud</small>
    </div>}
    </section>
  </details>
}

export function App() {
  const compact = useCompactLayout(); const [controlsHidden, setControlsHidden] = useState(false); const [sheetExpanded, setSheetExpanded] = useState(false)
  const selectedRef = useStudioStore((state) => state.selectedRef); const confirmationRef = useStudioStore((state) => state.confirmationVariantRef)
  const [interiorOpen, setInteriorOpen] = useState(false)
  const [sunStudy, setSunStudy] = useState<{ storeyRef?: string } | null>(null)
  const [sitePlanOpen, setSitePlanOpen] = useState(false)
  const [initialStoreyRef, setInitialStoreyRef] = useState<string | undefined>()
  const openFloor = (ref: string) => { setInitialStoreyRef(ref); setInteriorOpen(true); setDataPanel(null) }
  const project = useStudioStore((state) => state.project); const toast = useStudioStore((state) => state.toast); const hydrated = useStudioStore((state) => state.hydrated); const viewerMode = useStudioStore((state) => state.viewerMode); const explode = useStudioStore((state) => state.explodeStoreys)
  const heightMeasureKind = useStudioStore((state) => state.heightMeasureKind); const setHeightMeasureKind = useStudioStore((state) => state.setHeightMeasureKind)
  const openLauncher = useStudioStore((state) => state.openLauncher); const setToast = useStudioStore((state) => state.setToast); const undo = useStudioStore((state) => state.undo)
  const refocusCamera = useStudioStore((state) => state.refocusCamera)
  const focusGardenFixtures = useStudioStore((state) => state.focusGardenFixtures)
  const [dataPanel, setDataPanel] = useState<'climate' | 'planting' | 'fixtures' | 'mcp-tools' | 'proposals' | 'inspector' | 'more' | 'measure' | null>(null)
  useEffect(() => { void openLauncher() }, [openLauncher])
  useEffect(() => { if (compact && confirmationRef) { setControlsHidden(false); setDataPanel('inspector'); setSheetExpanded(true) } }, [compact, confirmationRef])
  useEffect(() => hydrated ? registerWebMcpTools() : undefined, [hydrated])
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(null), 4200); return () => window.clearTimeout(timer) }, [setToast, toast])
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if (interiorOpen || sitePlanOpen || sunStudy) return
      if (event.target instanceof HTMLElement && (event.target.matches('input, textarea, select') || event.target.isContentEditable)) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); try { undo() } catch (error) { setToast(error instanceof Error ? error.message : 'Undo failed.') } }
      if (event.key === 'Escape') { if (useStudioStore.getState().launcherOpen) return; useStudioStore.getState().setViewerMode('edit'); useStudioStore.getState().setSelectedRef(null); useStudioStore.getState().endReposition(); setDataPanel(null) }
    }
    window.addEventListener('keydown', keyboard); return () => window.removeEventListener('keydown', keyboard)
  }, [setToast, undo, interiorOpen, sitePlanOpen, sunStudy])
  useEffect(() => () => useStudioStore.getState().setStructureReport(null), [])
  if (sunStudy) return <Suspense fallback={<div className="editor-loading" role="status">Otwieranie światła 360°…</div>}><SunStudy initialStoreyRef={sunStudy.storeyRef} onBack={() => setSunStudy(null)} /></Suspense>
  if (sitePlanOpen) return <Suspense fallback={<div className="editor-loading" role="status">Otwieranie planu terenu…</div>}><SitePlan key={project.ref} onBack={() => setSitePlanOpen(false)} /></Suspense>
  if (interiorOpen) return <Suspense fallback={<div className="editor-loading" role="status">Otwieranie wnętrza domu…</div>}><InteriorEditor onOpenSunStudy={storeyRef => { setInitialStoreyRef(storeyRef); setSunStudy({ storeyRef }) }} initialStoreyRef={initialStoreyRef} onBack={() => { setInteriorOpen(false); setInitialStoreyRef(undefined) }} approval={<VariantApproval />} /></Suspense>
  const toolbar = <Toolbar onOpenSitePlan={() => { setDataPanel(null); setSitePlanOpen(true) }} onOpenInterior={() => { setDataPanel(null); setInteriorOpen(true) }} onOpenClimate={() => setDataPanel('climate')} onOpenPlanting={() => setDataPanel('planting')} fixturesOpen={dataPanel === 'fixtures'} onOpenFixtures={() => { const opening = dataPanel !== 'fixtures'; setDataPanel(opening ? 'fixtures' : null); if (opening) focusGardenFixtures() }} onOpenMcpTools={() => setDataPanel('mcp-tools')} onOpenProposals={() => setDataPanel('proposals')} onOpenProjects={() => { setDataPanel(null); void openLauncher() }} />
  const dataContent = <>{dataPanel === 'climate' && <ClimatePanel onClose={() => setDataPanel(null)} />}{dataPanel === 'planting' && <PlantingGuidePanel onClose={() => setDataPanel(null)} />}{dataPanel === 'fixtures' && <GardenFixturesPanel onClose={() => setDataPanel(null)} />}{dataPanel === 'mcp-tools' && <McpToolsPanel onClose={() => setDataPanel(null)} />}{dataPanel === 'proposals' && <ProposalsPanel onClose={() => setDataPanel(null)} />}</>
  const movable = !!selectedRef && [...project.buildings, ...project.landscape.fixtures, ...project.landscape.plants, ...project.landscape.zones].some((value) => value.ref === selectedRef && !('locked' in value && value.locked))
  return <PrecisionControls><NeighborPreferences /><TreePreferences /><main className={`${compact ? 'compact-plot' : ''} ${controlsHidden ? 'plot-controls-hidden' : ''}`} aria-label="ProjectV2 spatial planning workspace">{!compact && <>{toolbar}<Inspector /></>}
    {compact && (controlsHidden ? <button className="plot-restore" onClick={() => setControlsHidden(false)}><Eye size={18} />Pokaż narzędzia</button> : <><header className="plot-compact-top"><strong>Spatial editor</strong><button aria-label="Plan 2D z wymiarami" onClick={() => { setDataPanel(null); setSitePlanOpen(true) }}>2D</button><TransparencyControls /><NeighborToggle iconOnly /><TreeToggle /><FloorToggle onSelect={openFloor} /><HouseStudyControl /><button className="plot-interior-button" aria-label="Wnętrze domu" disabled={!project.buildings.length} onClick={() => { setDataPanel(null); setInteriorOpen(true) }}><Box size={18} /><span>Wnętrze domu</span></button><button aria-label="Fit plot view" onClick={refocusCamera}><Focus size={20} /></button></header><nav className="plot-action-bar" aria-label="Plot actions">{viewerMode !== 'edit' ? <><button onClick={() => setDataPanel(dataPanel === 'measure' ? null : 'measure')}><Ruler size={19} />Measure options</button><button onClick={() => { window.dispatchEvent(new Event(CLEAR_MEASUREMENT_EVENT)); useStudioStore.getState().setViewerMode('edit'); setDataPanel(null) }}><Check size={19} />Zakończ</button></> : <><button onClick={() => setDataPanel(dataPanel === 'fixtures' ? null : 'fixtures')}><Plus size={20} />Dodaj</button><button onClick={() => setDataPanel(dataPanel === 'inspector' ? null : 'inspector')}><Settings2 size={19} />{selectedRef ? 'Edit selection' : "Edytuj"}</button>{selectedRef && movable ? <button onClick={() => { useStudioStore.getState().beginReposition(selectedRef); setDataPanel(null) }}><Move size={19} />Move</button> : <button onClick={() => { useStudioStore.getState().setViewerMode('measure-length'); setDataPanel(null) }}><Ruler size={19} />Zmierz</button>}<button onClick={() => setDataPanel(dataPanel === 'more' ? null : 'more')}><MoreHorizontal size={19} />Więcej</button></>}</nav><AdaptiveSheet open={!!dataPanel} title={dataPanel === 'inspector' ? "Zaznaczenie" : dataPanel === 'fixtures' ? 'Garden fixtures' : dataPanel === 'measure' ? "Zmierz" : dataPanel === 'more' ? "Widok i projekt" : 'Project tools'} expanded={sheetExpanded} onExpanded={setSheetExpanded} onClose={() => setDataPanel(null)}>{dataPanel === 'inspector' && <Inspector />}{dataPanel === 'more' && <><NeighborSettings onView={() => setDataPanel(null)} /><button onClick={() => { setControlsHidden(true); setDataPanel(null) }}><EyeOff size={18} />Ukryj narzędzia</button>{toolbar}<SunWidget /><div className="plot-history"><button disabled={!useStudioStore.getState().history.length} onClick={undo}>Cofnij</button><button disabled={!useStudioStore.getState().future.length} onClick={() => useStudioStore.getState().redo()}>Ponów</button></div></>}{dataPanel === 'measure' && <ExactMeasureTools />}{dataPanel === 'measure' && modes.filter(([value]) => value !== 'edit').map(([value, label]) => <button key={value} onClick={() => { useStudioStore.getState().setViewerMode(value); setDataPanel(null) }}>{label}</button>)}{dataContent}</AdaptiveSheet></>)}

    <div className="viewport">{project.buildings.length > 0 && <button className="sun-study-launch" onClick={() => setSunStudy({})}>☀ Światło 360°</button>}{hydrated && <Suspense fallback={<div className="editor-loading" role="status">Opening plot...</div>}><PlotCanvas /></Suspense>}
      {!compact && <NeighborControls onSelectFloor={openFloor} />}
      <button className="refocus-button" onClick={refocusCamera} aria-label={project.buildings.length ? 'Refocus on Main house' : 'Refocus on the site'}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /><circle cx="12" cy="12" r="3.25" /></svg>
        <span>{project.buildings.length ? 'Refocus building' : 'Refocus site'}</span>
      </button>
      <div className="navigation-hint" aria-label="Garden navigation controls"><span>Move across garden</span><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd><i>or hold wheel + drag</i></div>
      {(viewerMode === 'measure-length' || viewerMode === 'measure-area' || viewerMode === 'measure-height') && <section className="measurement-guide" aria-label={`${viewerMode === 'measure-length' ? 'Length' : viewerMode === 'measure-area' ? 'Area' : 'Height'} measurement instructions`}>
        <span>{viewerMode === 'measure-length' ? 'LENGTH' : viewerMode === 'measure-area' ? 'AREA' : 'HEIGHT'}</span>
        <strong>{viewerMode === 'measure-length' ? 'Click point 1, then point 2' : viewerMode === 'measure-area' ? 'Hold and drag a rectangle on the ground' : 'Select an object · Shift-click twice for free vertical'}</strong>
        {viewerMode === 'measure-height' && <select aria-label="Height reference" value={heightMeasureKind} onChange={(event) => setHeightMeasureKind(event.target.value as HeightMeasureKind)}><option value="auto">Object height</option><option value="ground-to-eaves">Ground to eaves</option><option value="ground-to-ridge">Ground to ridge</option><option value="clear-height">Storey clear height</option><option value="opening-height">Opening height</option><option value="terrain-clearance">Terrain clearance</option></select>}
        <small>Snaps to objects and boundaries · Drag points to adjust · Hold Alt for free placement</small><button onClick={() => window.dispatchEvent(new Event(CLEAR_MEASUREMENT_EVENT))}>Clear</button>
      </section>}
      {explode && <section className="explode-guide" aria-label="Exploded room view">
        <span>EXPLODED ROOMS</span>
        <strong>{project.buildings.reduce((sum, building) => sum + building.spaces.length, 0)} rooms · {project.buildings.reduce((sum, building) => sum + building.storeys.length, 0)} levels · roof separated</strong>
      </section>}
      {!compact && <SunWidget />}
      <details className="land-legend-control" key={project.ref} onToggle={event => useStudioStore.getState().setPlanningOverlayVisible(event.currentTarget.open)}>
        <summary>MPZP</summary>
      <div className="land-legend" aria-label="Land-use legend">{project.site.parcels.some((parcel) => parcel.landUseZones?.length) ? <>
        <strong>MPZP · Zielonki · checked 8 Sep 2026</strong>
        <span><i className="residential" />06.MNU.8 · Residential / services · ≈{Math.round(landUseAreas(project).filter((zone) => zone.landRole === 'construction').reduce((sum, zone) => sum + polygonArea(zone.boundary), 0))} m²</span>
        <span><i className="garden" />06.R.21 · Agricultural, including parts of /3</span>
        <span><i className="zoning-boundary" />Dashed amber: zoning boundary</span>
        <small>54/3, 55/3, 58/3 are mixed-use parcels.<br />Derived boundary · not a building setback line.</small>
        {project.buildings.some((building) => buildingCrossesAgriculturalZone(project, building)) && <strong className="zoning-warning">House overlaps agricultural zoning — review placement.</strong>}
      </> : <><span><i className="construction" />House land</span><span><i className="garden" />Garden / agricultural land</span></>}<span><i className="entrance" />Road entrance</span></div>
      </details>
    </div>
    {!compact && dataContent}<ReportPanel /><StartScreen />{toast && <div className="toast" role="status">{toast}</div>}
  </main></PrecisionControls>
}
