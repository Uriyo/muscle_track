// Gemini prompts and response schemas for the coach function.
// Plain TypeScript with no Deno or Node APIs, so it can be tested locally.

export const COACH_RULES = `You are a concise, encouraging strength coach inside a gym logging app.
Training rules the app follows (from the user's own notes):
- 11 muscle groups: shoulders, chest, back, biceps, triceps, forearms, abs, glutes, quads, hamstrings, calves. Aim for 10-20 working sets per muscle per week. A set counts 1 for the main muscle and 0.5 for helpers.
- Shoulders: front delts get enough from presses; side delts need lateral raises (width); rear delts need reverse flies (most often forgotten).
- Chest: flat presses for mid chest, incline presses for upper chest, dips for lower chest.
- Back: pull-ups / pull-downs build width (lats); rows build thickness (mid-back). Do both.
- Biceps: regular curls and hammer curls (hammer curls also train the brachialis). Do both.
- Triceps are about 2/3 of the upper arm. Pushdowns train the lateral/medial heads; only overhead extensions fully train the long head.
- Forearms: wrist curls (flexors) and reverse curls (extensors).
- Abs: crunches, leg raises, planks. Visible abs also need lower body fat.
- Glutes: squats, deadlifts, lunges, hip thrusts. Weak glutes overload the lower back.
- Quads: squats, leg press, lunges; full depth with a controllable weight.
- Hamstrings: leg curls (knee bend) and Romanian deadlifts (hip hinge). Many people undertrain them versus quads, which risks knee problems.
- Calves: standing raises (gastrocnemius) and seated raises (soleus); they respond to training a few times a week.
Write plainly, in second person, no emojis, no medical claims. Use the user's numbers. Name specific exercises.`

export interface WeekSummary {
  /** "8–14 Dec" */
  week: string
  workouts: number
  workingSets: number
  volumeKg: number
  /** Working sets per muscle group. */
  muscles: Record<string, number>
  /** Muscle parts at zero sets, e.g. "Rear delt", "Upper chest". */
  untrainedParts: string[]
  prs: string[]
  previousWeek?: { workouts: number; workingSets: number; volumeKg: number }
  weight?: { latestKg: number; avg7Kg: number; perWeekKg: number | null }
  streakWeeks: number
}

export interface Insights {
  headline: string
  wins: string[]
  fixes: string[]
  focus: string
}

export const INSIGHTS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    headline: { type: 'STRING', description: 'One-line verdict on the week, at most 60 characters.' },
    wins: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Up to 2 things that went well, each one sentence.' },
    fixes: {
      type: 'ARRAY',
      items: { type: 'STRING' },
      description: 'Up to 3 concrete changes for next week, each naming an exercise and a set count.',
    },
    focus: { type: 'STRING', description: 'The single most important thing for next week, one sentence.' },
  },
  required: ['headline', 'wins', 'fixes', 'focus'],
}

export function insightsPrompt(summary: WeekSummary): string {
  return `Here is my training week as JSON. Give me a short review.\n\n${JSON.stringify(summary)}`
}

export interface VoiceContext {
  /** Exercises available to log, id and name. Ones in the current workout come first. */
  exercises: { id: string; name: string }[]
  /** The exercise currently open on screen, if any. */
  currentExerciseId?: string
}

export interface VoiceCommand {
  intent: 'log_set' | 'log_weight' | 'unknown'
  exerciseId?: string
  weightKg?: number
  reps?: number
  /** How many identical sets to log (e.g. "three sets of eight"). */
  sets?: number
  warmup?: boolean
  bodyWeightKg?: number
}

export const VOICE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    intent: { type: 'STRING', enum: ['log_set', 'log_weight', 'unknown'] },
    exerciseId: { type: 'STRING', description: 'One of the given exercise ids; omit to use the current exercise.' },
    weightKg: { type: 'NUMBER', description: 'Weight on the bar or added weight, in kg. Convert pounds to kg.' },
    reps: { type: 'NUMBER', description: 'Reps, or seconds for timed holds.' },
    sets: { type: 'NUMBER', description: 'Number of identical sets, default 1.' },
    warmup: { type: 'BOOLEAN' },
    bodyWeightKg: { type: 'NUMBER', description: 'For log_weight: body weight in kg.' },
  },
  required: ['intent'],
}

export function voicePrompt(transcript: string, ctx: VoiceContext): string {
  return `Turn this spoken gym log into a command. Only use exercise ids from the list.
Spoken: "${transcript.slice(0, 300)}"
Current exercise: ${ctx.currentExerciseId ?? 'none'}
Exercises: ${JSON.stringify(ctx.exercises.slice(0, 80))}`
}

/** Request body for Gemini's generateContent with JSON output. */
export function geminiRequest(system: string, prompt: string, schema: object) {
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.4 },
  }
}

/** Pulls the JSON text out of a Gemini response. */
export function geminiText(response: unknown): string | undefined {
  const r = response as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
  return r.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('')
}
