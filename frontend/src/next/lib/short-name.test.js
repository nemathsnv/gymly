import { describe, it, expect } from 'vitest'
import { shortName } from './short-name.js'

describe('an exercise name on a small tab', () => {
  it('keeps the movement and drops the equipment', () => {
    expect(shortName('Barbell Incline Bench Press')).toBe('Incline Bench Press')
    expect(shortName('Cable Triceps Pushdown (V-Bar)')).toBe('Triceps Pushdown')
  })
  it('keeps the full name when one word would be left', () => {
    expect(shortName('Cable Row')).toBe('Cable Row')
    expect(shortName('Run')).toBe('Run')
    expect(shortName('')).toBe('')
  })
})
