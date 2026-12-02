import { expect, it } from 'vitest'
import before from '../../project-data/architekt-7-11/project.json'
import current from '../../project-data/architekt-7-11-wneka-wejsciowa/project.json'
import { parseProject } from './schema'
import { validateProject } from './commands'

it('lines the 60 cm entrance recess continuously between the two existing corner returns', () => {
  const project = parseProject(current)
  const house = project.buildings[0]
  const wall = (ref: string) => house.walls.find(w => w.ref === ref)!
  const doorWall = house.walls.find(w => w.openings.some(o => o.ref === 'opening/reference-entrance'))!
  const fascia = wall('wall/architekt-711/entry-eave/fascia')
  const soffit = wall('wall/architekt-711/entry-eave/soffit')
  const front = (w: typeof fascia) => w.start.x - w.thicknessM / 2
  const back = (w: typeof fascia) => w.start.x + w.thicknessM / 2
  expect(front(doorWall) - front(fascia)).toBeCloseTo(0.60, 6)
  expect(back(fascia)).toBeCloseTo(front(soffit), 6)
  expect(back(soffit)).toBeCloseTo(front(doorWall), 6)
  const first = wall('wall/architekt-711/eaves/1/3')
  const last = wall('wall/architekt-711/eaves/5/1')
  for (const board of [fascia, soffit]) {
    expect(board.end.x).toBe(board.start.x)
    expect(board.start.z).toBeCloseTo(first.start.z + first.thicknessM / 2, 6)
    expect(board.end.z).toBeCloseTo(last.start.z - last.thicknessM / 2, 6)
    expect(board.baseElevationM).toBeGreaterThan(doorWall.baseElevationM + doorWall.heightM)
  }
  expect(house.roof).toEqual(parseProject(before).buildings[0].roof)
  expect(validateProject(project).filter(issue => issue.severity === 'error')).toEqual([])
})
