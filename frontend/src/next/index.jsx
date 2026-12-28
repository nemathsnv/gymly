// The redesign, built with VITE_NEXT=1 (vite.config.js points `#next` here instead of at off.js).
// It draws new screens over the same store, sheets and training logic, so what a workout saves is
// what today's app saves. Every screen it does not name is still today's.
import './skin.css'
import './next.css'
import Home from './Home.jsx'
import TabBar from './TabBar.jsx'
import Workout from './Workout.jsx'
import Exercise from './Exercise.jsx'
import { BodyMap } from './Body.jsx'
import { demoOf } from './media.js'
import Plan, { PlanWeek, RoutinePic } from './Plan.jsx'
import { RoutineRow, routineLine } from './Routine.jsx'
import Progress, { ProgressPart, WorkoutPic } from './Progress.jsx'
import { CoachLead, CoachStart, coachWindow } from './Coach.jsx'
import { ACCENTS, ACCENT_NAMES } from '../lib/format.js'
import { classicOn, workoutMenu } from './prefs.js'

document.documentElement.classList.add('nx')
// The accent nobody picked was green and is now the plain one (next.css), so its swatch and name say so.
ACCENTS.lime = '#F4F6F8'
ACCENT_NAMES.lime = 'Plain'

export const next = {
  Home, TabBar, Workout, Exercise, BodyMap, demoOf, Plan, PlanWeek, RoutinePic, RoutineRow, routineLine, Progress, ProgressPart, WorkoutPic, CoachLead, CoachStart, coachWindow, workoutMenu,
  // The new workout screen is for the session you are in. Correcting a saved workout, or logging
  // one from another day, is a form to fill in rather than a set to do now: today's screen has it.
  draws: A => !classicOn() && !!A && !A.editingWorkoutId && !A.backfill,
}
