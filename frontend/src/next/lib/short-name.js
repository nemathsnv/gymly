// "Barbell Incline Bench Press" on a small tab reads "Barbell Incl…", the same as its neighbour.
// What tells two exercises of one workout apart is the movement, so the tab leaves out the
// equipment in front and any "(v-bar)" behind. The full name is on the exercise itself.
const GEAR = /^(barbell|dumbbell|cable|lever|smith|ez[- ]bar(bell)?|ez|band|kettlebell|trap bar|machine|assisted|weighted|body ?weight|sled)\s+/i

export function shortName(name) {
  const full = String(name || '').trim()
  const cut = full.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+v\. ?\d+$/i, '').trim().replace(GEAR, '')
  // One word left over ("Row", "Curl") says less than the name did.
  return cut.includes(' ') ? cut : full.replace(/\s*\([^)]*\)\s*$/, '')
}
