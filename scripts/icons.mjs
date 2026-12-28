// Makes the app icons from design/icon.svg. Run with: npm run icons
import { copyFile, mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const source = 'design/icon.svg'
const out = 'public/icons'

await mkdir(out, { recursive: true })
await copyFile(source, `${out}/icon.svg`)

// The plate already fits inside the maskable safe area (a circle 80% wide),
// and the background is solid, so the maskable icon uses the same picture.
const icons = { 'icon-180': 180, 'icon-192': 192, 'icon-512': 512, 'icon-maskable-512': 512 }
for (const [name, size] of Object.entries(icons)) {
  await sharp(source, { density: 144 }).resize(size, size).flatten({ background: '#000000' }).png().toFile(`${out}/${name}.png`)
}
