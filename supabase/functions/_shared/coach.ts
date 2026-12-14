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
  /** Findings the app worked out from the full log (trends, balance, rest times…). Correct; build on them. */
  findings?: string[]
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
  const findings = Array.isArray(summary.findings) ? summary.findings.slice(0, 6).map((f) => String(f).slice(0, 300)) : []
  const week = { ...summary, findings: undefined }
  return `Here is my training week as JSON. Give me a short review.

${JSON.stringify(week)}${
    findings.length
      ? `

The app has already worked these out from my whole log; they are correct. Build the review on them, don't contradict them, and don't use numbers that aren't in this message:
${findings.map((f) => `- ${f}`).join('\n')}`
      : ''
  }`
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

// ---------- Meal photos ----------

export interface MealItem {
  name: string
  /** "about 150 g", "1 cup" */
  portion: string
  protein_g: number
  calories: number
}

export interface MealEstimate {
  /** "Butter chicken with rice" */
  name: string
  items: MealItem[]
  protein_g: number
  calories: number
  confidence: 'low' | 'medium' | 'high'
  /** One short sentence: what was assumed, or why there's nothing to count. */
  note: string
}

export const MEAL_RULES = `You estimate protein and calories from a photo of a meal, for someone tracking protein for strength training.
- List the main foods and drinks you can see. Judge each portion from visual cues: plate or tray size, cutlery, typical servings.
- Give protein in grams and calories in kcal for each item and in total. Use typical nutrition values. Round protein to whole grams and calories to the nearest 10.
- Be realistic rather than generous. When unsure, assume a typical portion and say what you assumed in the note.
- Plain water, black coffee and tea count as zero; leave them out unless they're the only thing.
- If the food is covered or not visible but a label names it, estimate from the label and say so in the note, with low confidence.
- If the photo isn't food, return no items, zero totals, low confidence, and say so in the note.
- name: a short plain name for the meal, like "Chicken fried rice" or "Protein shake and banana".`

export const MEAL_SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING' },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          portion: { type: 'STRING' },
          protein_g: { type: 'NUMBER' },
          calories: { type: 'NUMBER' },
        },
        required: ['name', 'portion', 'protein_g', 'calories'],
      },
    },
    protein_g: { type: 'NUMBER' },
    calories: { type: 'NUMBER' },
    confidence: { type: 'STRING', enum: ['low', 'medium', 'high'] },
    note: { type: 'STRING' },
  },
  required: ['name', 'items', 'protein_g', 'calories', 'confidence', 'note'],
}

export function mealPrompt(hint?: string): string {
  const extra = hint?.trim() ? ` The person adds: "${hint.trim().slice(0, 160)}".` : ''
  return `Estimate the protein and calories in this meal.${extra}`
}

/** Like geminiRequest, with a photo (base64, no data: prefix) before the prompt. */
export function geminiImageRequest(system: string, prompt: string, schema: object, image: { mimeType: string; data: string }) {
  const req = geminiRequest(system, prompt, schema)
  req.contents = [{ role: 'user', parts: [{ inlineData: { mimeType: image.mimeType, data: image.data } }, { text: prompt }] as never }]
  return req
}

/** Keeps the model's numbers sane: no negatives, no absurd totals, totals at least the items' sum. */
export function cleanMeal(raw: MealEstimate): MealEstimate {
  const clamp = (n: unknown, max: number) => Math.min(max, Math.max(0, Math.round(Number(n) || 0)))
  const items = (Array.isArray(raw.items) ? raw.items : []).slice(0, 12).map((i) => ({
    name: String(i.name ?? '').slice(0, 60),
    portion: String(i.portion ?? '').slice(0, 40),
    protein_g: clamp(i.protein_g, 300),
    calories: clamp(i.calories, 5000),
  }))
  const sumP = items.reduce((n, i) => n + i.protein_g, 0)
  const sumC = items.reduce((n, i) => n + i.calories, 0)
  return {
    name: String(raw.name ?? '').slice(0, 80) || 'Meal',
    items,
    protein_g: items.length ? sumP : clamp(raw.protein_g, 300),
    calories: items.length ? sumC : clamp(raw.calories, 5000),
    confidence: raw.confidence === 'high' || raw.confidence === 'medium' ? raw.confidence : 'low',
    note: String(raw.note ?? '').slice(0, 200),
  }
}
