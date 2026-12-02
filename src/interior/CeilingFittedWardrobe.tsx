import { useEffect, useMemo } from 'react'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { fittedWardrobeSurface, type CabinetPoint } from '../domain/fittedWardrobe'
import type { BuildingModel, InteriorItem } from '../domain/types'

export function fittedCabinetVolume(cells: CabinetPoint[][], bottom: number, cap = Infinity) {
  const vertices: number[] = []
  const tri = (a: CabinetPoint, b: CabinetPoint, c: CabinetPoint) => vertices.push(...a, ...b, ...c)
  for (const raw of cells) {
    const p = raw.map(v => [v[0], Math.min(cap, v[1]), v[2]] as CabinetPoint)
    const base = p.map(v => [v[0], bottom, v[2]] as CabinetPoint)
    for (let i = 1; i < p.length - 1; i++) { tri(p[0], p[i + 1], p[i]); tri(base[0], base[i], base[i + 1]) }
    p.forEach((v, i) => { const j = (i + 1) % p.length; tri(base[i], p[j], v); tri(base[i], base[j], p[j]) })
  }
  const result = new BufferGeometry()
  result.setAttribute('position', new Float32BufferAttribute(vertices, 3)); result.computeVertexNormals()
  return result
}

export function CeilingFittedWardrobe({ item, building }: { item: InteriorItem; building: BuildingModel }) {
  const geometries = useMemo(() => {
    const storey = building.storeys.find(s => s.ref === item.storeyRef)!
    const w = item.widthM, d = item.depthM, columns = Math.max(1, Math.round(w / .6)), cw = w / columns
    const surfaces = [fittedWardrobeSurface(building, storey, item, [-w / 2 + .006, w / 2 - .006, -d / 2 + .01, d / 2 - .026]), ...Array.from({ length: columns }, (_, i) => fittedWardrobeSurface(building, storey, item, [-w / 2 + i * cw + .002, -w / 2 + (i + 1) * cw - .002, d / 2 - .022, d / 2]))]
    return surfaces.map((surface, i) => surface && fittedCabinetVolume(surface.cells, i ? item.ceilingFit!.doorHeightM + .003 : .09, item.heightM))
  }, [building, item])
  useEffect(() => () => geometries.forEach(g => g?.dispose()), [geometries])
  const w = item.widthM, d = item.depthM, columns = Math.max(1, Math.round(w / .6)), cw = w / columns, doorTop = item.ceilingFit!.doorHeightM
  return <group name={`ceiling-fitted-wardrobe/${item.ref}`}>
    {geometries.map((geometry, i) => geometry && <mesh key={i} geometry={geometry} castShadow receiveShadow><meshStandardMaterial color={item.color} roughness={.62} /></mesh>)}
    <mesh position={[0, .045, -.02]}><boxGeometry args={[w - .04, .09, d - .08]} /><meshStandardMaterial color='#262724' /></mesh>
    {Array.from({ length: columns }, (_, i) => <group key={i}>
      <mesh position={[-w / 2 + (i + .5) * cw, (.09 + doorTop) / 2, d / 2 - .011]} castShadow><boxGeometry args={[cw - .004, doorTop - .094, .022]} /><meshStandardMaterial color={item.color} roughness={.62} /></mesh>
      <mesh position={[-w / 2 + (i + .5) * cw + (i % 2 ? -.20 : .20), 1.15, d / 2 + .012]}><boxGeometry args={[.012, .20, .025]} /><meshStandardMaterial color='#444740' metalness={.4} roughness={.45} /></mesh>
    </group>)}
  </group>
}
