// Common protein foods for adding by hand. Typical values per serving (they vary by brand and recipe;
// the app lets you remember your own, e.g. your whey's exact scoop).

export interface Food {
  id: string
  name: string
  /** What one serving is. */
  serving: string
  protein: number
  calories: number
  /** Servings change by this much: whole eggs, half portions of chicken… */
  step: number
}

const food = (id: string, name: string, serving: string, protein: number, calories: number, step = 0.5): Food => ({
  id,
  name,
  serving,
  protein,
  calories,
  step,
})

export const COMMON_FOODS: Food[] = [
  food('whey', 'Whey protein', '1 scoop (30 g)', 24, 120),
  food('egg', 'Egg', '1 large', 6, 72, 1),
  food('egg-white', 'Egg white', '1 large', 3.6, 17, 1),
  food('chicken', 'Chicken breast', '100 g cooked', 31, 165),
  food('paneer', 'Paneer', '100 g', 18, 265),
  food('curd', 'Curd (dahi)', '1 cup (200 g)', 7, 120),
  food('greek-yogurt', 'Greek yogurt', '170 g pot', 17, 100, 1),
  food('milk', 'Milk', '1 glass (250 ml)', 8, 150),
  food('soya', 'Soya chunks', '50 g dry', 26, 173),
  food('dal', 'Dal', '1 katori (150 g)', 9, 180),
  food('chana', 'Chana (chickpeas)', '1 cup cooked', 15, 270),
  food('rajma', 'Rajma', '1 cup cooked', 15, 225),
  food('tofu', 'Tofu (firm)', '100 g', 15, 145),
  food('fish', 'Fish', '100 g cooked', 22, 130),
  food('mutton', 'Mutton', '100 g cooked', 25, 250),
  food('peanut-butter', 'Peanut butter', '2 tbsp (32 g)', 8, 190),
  food('almonds', 'Almonds', '30 g handful', 6, 170),
  food('protein-bar', 'Protein bar', '1 bar', 20, 200, 1),
  food('oats', 'Oats', '40 g dry', 5, 150),
]
