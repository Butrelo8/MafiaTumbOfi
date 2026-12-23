// The sculpts' packed atlases (JPEG data named .png) as PNG, one per rider.
import { createRequire } from 'node:module'
const sharp = createRequire('/home/black/projects/scratch-blender-skills/node_modules/x.js')('sharp')
const A = '/mnt/e/tmp/mto-atlas/v5_Color_'
for (const [q, f] of [['alejandro', '06f9ab9f-8dc7-4e92-b80e-0b351fb9bd36'], ['diego', '0bb1d129-5e88-4145-8e6e-75e4747a4d9a'], ['manager', '581aaecb-723c-43aa-a1be-b03efe1c1cbc'], ['hector', '9f49df00-dd03-445e-92bb-c432642f1875']]) await sharp(`${A}${f}-jpeg.png`).removeAlpha().png().toFile(`atlas/${q}.png`)
await sharp('/mnt/e/Cursor Projects/MTO/blender/assets/reparto-v5/hector/gorra_d/base_gorra.png').removeAlpha().png().toFile('atlas/hector.png')
// each live 512 atlas against its 2048 source, shrunk
for (const q of ['alejandro', 'diego', 'hector', 'manager']) {
  const a = await sharp(`atlas/${q}.png`).resize(512, 512).raw().toBuffer(), b = await sharp(`sculpt/${q}-live512.png`).removeAlpha().raw().toBuffer()
  let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i])
  console.log(q, 'mean diff live vs 2048 source', (s / a.length).toFixed(2))
}
