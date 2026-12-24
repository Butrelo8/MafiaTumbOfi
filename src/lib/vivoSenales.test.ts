import { expect, test } from 'bun:test'
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { lejosDe } from './vivoSenales'

const cam = new PerspectiveCamera(60, 390 / 844, 0.03, 500)
cam.position.set(0, 1.8, 0)
cam.lookAt(-10, 1.8, -10) // a sideways look, as at stop 2
cam.updateMatrixWorld()
const boton = [{ left: 200, right: 378, top: 12, bottom: 56 }]
/** A gantry's top beam at depth z. */
const viga = (z: number) => new Box3(new Vector3(-7, 6, z - 0.5), new Vector3(9, 9, z))
const lejos = (z: number) => lejosDe(viga(z), cam, boton, 390, 844)

test('lejosDe: 0 when a sign covers a header button, Infinity behind the camera', () => {
  const frente = new PerspectiveCamera(60, 390 / 844, 0.03, 500)
  frente.updateMatrixWorld()
  expect(lejosDe(new Box3(new Vector3(-20, -20, -11), new Vector3(20, 20, -10)), frente, boton, 390, 844)).toBe(0)
  expect(lejosDe(new Box3(new Vector3(-1, -1, 10), new Vector3(1, 1, 11)), frente, boton, 390, 844)).toBe(Infinity)
})

test('lejosDe: the fade does not jump while a sign drives past the camera', () => {
  let antes = Math.min(1, lejos(-80) / 60), salto = 0, escondida = false
  for (let z = -80; z < 20; z += 0.05) {
    const alfa = Math.min(1, lejos(z) / 60)
    // behind the camera the sign is out of view: coming back to 1 there is not a jump anyone sees
    if (lejos(z) !== Infinity) salto = Math.max(salto, Math.abs(alfa - antes))
    escondida ||= alfa === 0
    antes = alfa
  }
  expect(escondida).toBe(true)
  expect(salto).toBeLessThan(0.3)
})
