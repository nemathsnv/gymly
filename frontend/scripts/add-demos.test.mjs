import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBatch } from './add-demos.mjs'

const avif = brand => { const b = Buffer.alloc(64); b.writeUInt32BE(24, 0); b.write('ftyp' + brand + '\0\0\0\0' + brand + 'mif1', 4, 'latin1'); return b }
const webp = Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1'), Buffer.alloc(32)])
const known = new Set(['0001', '0002', '0003', '0004'])
let demos, dir
const demo = (d, id, clip = avif('avis')) => { for (const p of ['man', 'woman']) { writeFileSync(join(d, `${id}-${p}.avif`), clip); writeFileSync(join(d, `${id}-${p}-still.webp`), webp) } }
const ids = (d, map) => writeFileSync(join(d, 'ids.json'), JSON.stringify(map))
const add = () => addBatch(dir, demos, known)

beforeEach(() => {
  demos = mkdtempSync(join(tmpdir(), 'demos-')); dir = mkdtempSync(join(tmpdir(), 'batch-'))
  for (const p of ['man', 'woman']) { writeFileSync(join(demos, `0001-${p}.webp`), webp); writeFileSync(join(demos, `0001-${p}-still.webp`), webp) }
  ids(demos, { '0002': '0001', '0003': '0001' })
})

describe('adding a batch of demos', () => {
  it('replaces the old format, and an exercise with its own demo stops borrowing', () => {
    demo(dir, '0001'); demo(dir, '0002'); ids(dir, { '0002': '0001', '0004': '0002' })
    expect(add()).toMatchObject({ problems: [], ids: ['0001', '0002'], borrow: { '0004': '0002' }, lost: ['0003'] })
    expect(readdirSync(demos).filter(f => f.startsWith('0001'))).toEqual(['0001-man-still.webp', '0001-man.avif', '0001-woman-still.webp', '0001-woman.avif'])
    expect(JSON.parse(readFileSync(join(demos, 'ids.json'), 'utf8'))).toEqual({ '0004': '0002' })
  })
  it('keeps what borrows when the batch has no list', () => {
    demo(dir, '0002')
    expect(add().borrow).toEqual({ '0003': '0001' })
  })
  it('changes nothing when anything is wrong', () => {
    demo(dir, '0002', avif('avif')); demo(dir, '0009'); writeFileSync(join(dir, '0004-man.avif'), avif('avis')); ids(dir, { '0003': '0004', '0001': '0002' })
    const before = readdirSync(demos)
    const { problems } = add()
    expect(problems).toContain('0002-man.avif: not a moving AVIF')
    expect(problems).toContain('0009: no such exercise')
    expect(problems).toContain('0004-woman.avif: missing')
    expect(readdirSync(demos)).toEqual(before)
  })
})
