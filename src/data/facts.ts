// Fitness and health facts, shown on the splash while the app opens, on Home ("Did you know?") and during real
// waits. Each one is a conservative, well-established finding with its source. Observational findings are worded
// as "linked with", not as cause. No medical advice. Keep each under 150 characters, metric units, plain words.
// The splash gets this list at build time (vite.config.ts, factsSplash plugin), so this file is the only copy.

export type FactTopic = 'strength' | 'cardio' | 'recovery' | 'nutrition' | 'mobility' | 'myths' | 'everyday'

export const FACT_TOPICS: readonly FactTopic[] = ['strength', 'cardio', 'recovery', 'nutrition', 'mobility', 'myths', 'everyday']

export interface Fact {
  id: string
  text: string
  topic: FactTopic
  /** Short citation, e.g. "WHO guidelines, 2020". */
  source: string
  url?: string
}

const WHO_2020 = 'WHO physical activity guidelines, 2020'
const WHO_2020_URL = 'https://www.who.int/publications/i/item/9789240015128'
const ISSN_PROTEIN = 'ISSN position stand on protein, 2017'
const ISSN_PROTEIN_URL = 'https://pubmed.ncbi.nlm.nih.gov/28642676/'
const ACSM_2011 = 'ACSM position stand, Garber et al., 2011'
const ACSM_2011_URL = 'https://pubmed.ncbi.nlm.nih.gov/21694556/'
const USDA = 'USDA FoodData Central'
const USDA_URL = 'https://fdc.nal.usda.gov/'
const WHO_DIET_URL = 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet'

export const FACTS: Fact[] = [
  // ---------- Strength ----------
  {
    id: 'str-who-twice',
    topic: 'strength',
    text: 'WHO recommends muscle-strengthening activity that works all major muscle groups on 2 or more days a week.',
    source: WHO_2020,
    url: WHO_2020_URL,
  },
  {
    id: 'str-30-60-min',
    topic: 'strength',
    text: 'Just 30–60 minutes of strength training a week was linked with a 10–20% lower risk of early death.',
    source: 'Momma et al., Br J Sports Med, 2022',
    url: 'https://pubmed.ncbi.nlm.nih.gov/35228201/',
  },
  {
    id: 'str-grip',
    topic: 'strength',
    text: 'In a study of 140,000 people in 17 countries, every 5 kg less grip strength was linked with a 16% higher risk of death.',
    source: 'Leong et al., Lancet, 2015',
    url: 'https://pubmed.ncbi.nlm.nih.gov/25982160/',
  },
  {
    id: 'str-volume',
    topic: 'strength',
    text: 'Muscle growth rises with the number of hard sets you do for a muscle each week: more sets, more growth.',
    source: 'Schoenfeld et al., J Sports Sci, 2017',
  },
  {
    id: 'str-heavy-strength',
    topic: 'strength',
    text: 'Light and heavy weights build similar muscle, but heavy loads build more maximal strength.',
    source: 'Schoenfeld et al., J Strength Cond Res, 2017',
  },
  {
    id: 'str-rest-3min',
    topic: 'strength',
    text: 'In trained men, resting 3 minutes between sets built more strength and muscle than resting 1 minute.',
    source: 'Schoenfeld et al., J Strength Cond Res, 2016',
  },
  {
    id: 'str-frequency',
    topic: 'strength',
    text: 'With the same weekly sets, training a muscle once or several times a week builds about the same muscle.',
    source: 'Schoenfeld et al., J Sports Sci, 2019',
  },
  {
    id: 'str-neural',
    topic: 'strength',
    text: 'In your first weeks of lifting, much of your strength gain comes from your nervous system learning the movement.',
    source: 'Moritani & deVries, Am J Phys Med, 1979',
  },
  {
    id: 'str-age-loss',
    topic: 'strength',
    text: 'From about age 30, adults lose roughly 3–8% of their muscle per decade, faster after 60. Strength training helps keep it.',
    source: 'Volpi et al., 2004',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2804956/',
  },
  {
    id: 'str-bones',
    topic: 'strength',
    text: 'Weight-bearing and muscle-strengthening exercise help keep your bones strong.',
    source: 'NHS, osteoporosis prevention',
    url: 'https://www.nhs.uk/conditions/osteoporosis/prevention/',
  },
  {
    id: 'str-overload',
    topic: 'strength',
    text: 'To keep getting stronger, slowly add weight, reps or sets over time. That’s progressive overload.',
    source: 'ACSM position stand on progression, 2009',
    url: 'https://pubmed.ncbi.nlm.nih.gov/19204579/',
  },
  {
    id: 'str-acsm-days',
    topic: 'strength',
    text: 'Train each major muscle group 2–3 days a week, with at least 48 hours before working the same muscles again.',
    source: ACSM_2011,
    url: ACSM_2011_URL,
  },
  {
    id: 'str-acsm-reps',
    topic: 'strength',
    text: '8–12 reps per set improves strength for most adults; 10–15 suits people over 50 who are just starting out.',
    source: ACSM_2011,
    url: ACSM_2011_URL,
  },
  {
    id: 'str-grip-bp',
    topic: 'strength',
    text: 'In the same 17-country study, grip strength predicted death better than blood pressure did.',
    source: 'Leong et al., Lancet, 2015',
    url: 'https://pubmed.ncbi.nlm.nih.gov/25982160/',
  },
  {
    id: 'str-mps-window',
    topic: 'strength',
    text: 'After a hard lifting session, your muscles keep building protein faster than usual for about a day and a half.',
    source: 'MacDougall et al., Can J Appl Physiol, 1995',
  },
  {
    id: 'str-older-balance',
    topic: 'strength',
    text: 'For adults 65+, WHO advises balance and strength work on 3 or more days a week to help prevent falls.',
    source: WHO_2020,
    url: WHO_2020_URL,
  },

  // ---------- Cardio ----------
  {
    id: 'car-who-minutes',
    topic: 'cardio',
    text: 'Adults should aim for 150–300 minutes of moderate or 75–150 minutes of vigorous aerobic activity a week.',
    source: WHO_2020,
    url: WHO_2020_URL,
  },
  {
    id: 'car-vigorous-double',
    topic: 'cardio',
    text: 'A minute of vigorous activity counts about the same as two minutes of moderate activity.',
    source: WHO_2020,
    url: WHO_2020_URL,
  },
  {
    id: 'car-more-than-300',
    topic: 'cardio',
    text: 'Going beyond 300 minutes of moderate activity a week brings extra health benefits.',
    source: WHO_2020,
    url: WHO_2020_URL,
  },
  {
    id: 'car-talk-test',
    topic: 'cardio',
    text: 'Talk test: at moderate effort you can talk but not sing. At vigorous effort you can only say a few words per breath.',
    source: 'CDC',
    url: 'https://www.cdc.gov/physical-activity-basics/measuring/index.html',
  },
  {
    id: 'car-examples',
    topic: 'cardio',
    text: 'Brisk walking and gardening are moderate activity. Running, swimming laps and fast cycling are vigorous.',
    source: 'CDC',
    url: 'https://www.cdc.gov/physical-activity-basics/measuring/index.html',
  },
  {
    id: 'car-running',
    topic: 'cardio',
    text: 'Runners had a 27% lower risk of early death than non-runners, and even small amounts of running counted.',
    source: 'Pedisic et al., Br J Sports Med, 2020',
    url: 'https://bjsm.bmj.com/content/54/15/898',
  },
  {
    id: 'car-fitness-no-limit',
    topic: 'cardio',
    text: 'In 122,007 people, higher fitness was linked with lower risk of death at every level, with no upper limit seen.',
    source: 'Mandsager et al., JAMA Netw Open, 2018',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6324439/',
  },
  {
    id: 'car-racket',
    topic: 'cardio',
    text: 'Racket sports like badminton were linked with a 47% lower risk of death in a study of 80,000 adults.',
    source: 'Oja et al., Br J Sports Med, 2017',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6537459/',
  },
  {
    id: 'car-cycle-commute',
    topic: 'cardio',
    text: 'Cycling to work was linked with a 41% lower risk of early death than commuting by car or public transport.',
    source: 'Celis-Morales et al., BMJ, 2017',
    url: 'https://pubmed.ncbi.nlm.nih.gov/28424154/',
  },
  {
    id: 'car-max-hr',
    topic: 'cardio',
    text: '“220 minus age” is only a rough max heart rate guess. 208 minus 0.7 × age fits adults better.',
    source: 'Tanaka et al., J Am Coll Cardiol, 2001',
  },
  {
    id: 'car-intervals',
    topic: 'cardio',
    text: 'Steady cardio and interval training both raise aerobic fitness a lot. Intervals gave slightly bigger gains.',
    source: 'Milanović et al., Sports Med, 2015',
  },
  {
    id: 'car-low-fitness',
    topic: 'cardio',
    text: 'In a study of 122,007 adults, low aerobic fitness was linked with a higher risk of death than smoking or diabetes.',
    source: 'Mandsager et al., JAMA Netw Open, 2018',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6324439/',
  },
  {
    id: 'car-older-same',
    topic: 'cardio',
    text: 'Adults over 65 have the same aerobic target as younger adults: 150–300 minutes of moderate activity a week.',
    source: WHO_2020,
    url: WHO_2020_URL,
  },
  {
    id: 'car-kids',
    topic: 'cardio',
    text: 'Children and teens need an average of 60 minutes of moderate-to-vigorous activity a day.',
    source: WHO_2020,
    url: WHO_2020_URL,
  },
  {
    id: 'car-music',
    topic: 'cardio',
    text: 'Music while exercising lifts your mood, makes effort feel a little easier and slightly improves performance.',
    source: 'Terry et al., Psychol Bull, 2020',
  },

  // ---------- Recovery and sleep ----------
  {
    id: 'rec-sleep-7',
    topic: 'recovery',
    text: 'Adults should sleep 7 hours or more a night on a regular basis.',
    source: 'AASM & Sleep Research Society, 2015',
    url: 'https://aasm.org/resources/pdf/pressroom/adult-sleep-duration-consensus.pdf',
  },
  {
    id: 'rec-sleep-teens',
    topic: 'recovery',
    text: 'Teenagers aged 13–18 need 8–10 hours of sleep a night.',
    source: 'AASM consensus, 2016',
  },
  {
    id: 'rec-sleep-9',
    topic: 'recovery',
    text: 'Sleeping more than 9 hours can be right for young adults, people catching up on lost sleep, or when you’re ill.',
    source: 'AASM & Sleep Research Society, 2015',
  },
  {
    id: 'rec-basketball',
    topic: 'recovery',
    text: 'Basketball players who aimed for 10 hours in bed sprinted faster and made 9 more free throws in every 100.',
    source: 'Mah et al., Sleep, 2011',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3119836/',
  },
  {
    id: 'rec-teen-injury',
    topic: 'recovery',
    text: 'Young athletes who slept under 8 hours a night were 1.7 times as likely to have been injured.',
    source: 'Milewski et al., J Pediatr Orthop, 2014',
    url: 'https://pubmed.ncbi.nlm.nih.gov/25028798/',
  },
  {
    id: 'rec-caffeine-6h',
    topic: 'recovery',
    text: 'A strong caffeine dose 6 hours before bed cut sleep by over an hour, and people didn’t notice the loss.',
    source: 'Drake et al., J Clin Sleep Med, 2013',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3805807/',
  },
  {
    id: 'rec-caffeine-half-life',
    topic: 'recovery',
    text: 'Caffeine’s half-life is about 5 hours on average, so half of an afternoon coffee can still be with you at night.',
    source: 'Institute of Medicine, 2001',
    url: 'https://www.ncbi.nlm.nih.gov/books/NBK223808/',
  },
  {
    id: 'rec-exercise-sleep',
    topic: 'recovery',
    text: 'Regular exercise improves sleep quality and helps you fall asleep faster, a review of 66 studies found.',
    source: 'Kredlow et al., J Behav Med, 2015',
    url: 'https://pubmed.ncbi.nlm.nih.gov/25596964/',
  },
  {
    id: 'rec-doms-timing',
    topic: 'recovery',
    text: 'Muscle soreness after new or harder exercise usually peaks 24–72 hours later, then fades.',
    source: 'ACSM, delayed onset muscle soreness',
  },
  {
    id: 'rec-ice-baths',
    topic: 'recovery',
    text: 'In one 12-week study, ice baths straight after lifting reduced gains in muscle and strength.',
    source: 'Roberts et al., J Physiol, 2015',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4594298/',
  },
  {
    id: 'rec-alcohol',
    topic: 'recovery',
    text: 'Alcohol after a hard workout cut muscle protein building by about a quarter, even when taken with protein.',
    source: 'Parr et al., PLoS One, 2014',
    url: 'https://pubmed.ncbi.nlm.nih.gov/24533082/',
  },
  {
    id: 'rec-sweat-2pc',
    topic: 'recovery',
    text: 'Losing more than about 2% of your body weight in sweat can hurt endurance performance.',
    source: 'ACSM fluid replacement position stand, 2007',
    url: 'https://pubmed.ncbi.nlm.nih.gov/17277604/',
  },
  {
    id: 'rec-drink-before',
    topic: 'recovery',
    text: 'For a long or hot session, drinking about 5–7 ml per kg of body weight 4 hours before helps you start hydrated.',
    source: 'ACSM fluid replacement position stand, 2007',
    url: 'https://pubmed.ncbi.nlm.nih.gov/17277604/',
  },

  // ---------- Food ----------
  {
    id: 'nut-protein-plateau',
    topic: 'nutrition',
    text: 'For building muscle, the benefit of protein levels off around 1.6 g per kg of body weight a day.',
    source: 'Morton et al., Br J Sports Med, 2018',
    url: 'https://pubmed.ncbi.nlm.nih.gov/28698222/',
  },
  {
    id: 'nut-protein-range',
    topic: 'nutrition',
    text: 'For most people who exercise, 1.4–2.0 g of protein per kg of body weight a day is enough.',
    source: ISSN_PROTEIN,
    url: ISSN_PROTEIN_URL,
  },
  {
    id: 'nut-protein-spread',
    topic: 'nutrition',
    text: 'Spreading protein over the day, about 20–40 g every 3–4 hours, suits muscle building.',
    source: ISSN_PROTEIN,
    url: ISSN_PROTEIN_URL,
  },
  {
    id: 'nut-protein-cut',
    topic: 'nutrition',
    text: 'When eating less to lose fat, more protein (2.3–3.1 g per kg a day) may help trained lifters keep muscle.',
    source: ISSN_PROTEIN,
    url: ISSN_PROTEIN_URL,
  },
  {
    id: 'nut-creatine',
    topic: 'nutrition',
    text: 'Creatine monohydrate is the most effective supplement for high-intensity training and lean mass, says the ISSN.',
    source: 'ISSN position stand on creatine, 2017',
    url: 'https://pubmed.ncbi.nlm.nih.gov/28615996/',
  },
  {
    id: 'nut-caffeine',
    topic: 'nutrition',
    text: 'In studies, 3–6 mg of caffeine per kg of body weight about an hour before exercise improved performance.',
    source: 'ISSN position stand on caffeine, 2021',
    url: 'https://pubmed.ncbi.nlm.nih.gov/33388079/',
  },
  {
    id: 'nut-fruit-veg',
    topic: 'nutrition',
    text: 'WHO recommends at least 400 g of fruit and vegetables a day, about five portions.',
    source: 'WHO healthy diet fact sheet',
    url: WHO_DIET_URL,
  },
  {
    id: 'nut-sugar',
    topic: 'nutrition',
    text: 'WHO advises keeping free sugars under 10% of your daily energy, and under 5% for extra benefit.',
    source: 'WHO healthy diet fact sheet',
    url: WHO_DIET_URL,
  },
  {
    id: 'nut-salt',
    topic: 'nutrition',
    text: 'WHO recommends less than 5 g of salt a day, about one teaspoon.',
    source: 'WHO healthy diet fact sheet',
    url: WHO_DIET_URL,
  },
  {
    id: 'nut-fibre',
    topic: 'nutrition',
    text: 'Adults should aim for about 30 g of fibre a day. Beans, lentils, oats and whole grains help.',
    source: 'NHS',
    url: 'https://www.nhs.uk/live-well/eat-well/digestive-health/how-to-get-more-fibre-into-your-diet/',
  },
  {
    id: 'nut-water',
    topic: 'nutrition',
    text: 'Adults need about 2.0 L (women) to 2.5 L (men) of water a day in total, and food provides part of it.',
    source: 'EFSA, 2010',
    url: 'https://www.efsa.europa.eu/en/press/news/nda100326',
  },
  { id: 'nut-egg', topic: 'nutrition', text: 'A large egg has about 6 g of protein.', source: USDA, url: USDA_URL },
  { id: 'nut-dal', topic: 'nutrition', text: '100 g of cooked lentils (dal) has about 9 g of protein.', source: USDA, url: USDA_URL },
  { id: 'nut-chickpeas', topic: 'nutrition', text: '100 g of cooked chickpeas has about 9 g of protein.', source: USDA, url: USDA_URL },
  { id: 'nut-rajma', topic: 'nutrition', text: '100 g of cooked kidney beans (rajma) has about 9 g of protein.', source: USDA, url: USDA_URL },
  { id: 'nut-chicken', topic: 'nutrition', text: '100 g of cooked chicken breast has about 31 g of protein.', source: USDA, url: USDA_URL },
  { id: 'nut-milk', topic: 'nutrition', text: 'A 250 ml glass of milk has about 8 g of protein.', source: USDA, url: USDA_URL },
  { id: 'nut-greek-yogurt', topic: 'nutrition', text: '100 g of plain Greek yogurt has about 10 g of protein.', source: USDA, url: USDA_URL },
  {
    id: 'nut-peanuts',
    topic: 'nutrition',
    text: '100 g of peanuts has about 26 g of protein, and about 570 kcal, so a small handful goes a long way.',
    source: USDA,
    url: USDA_URL,
  },
  {
    id: 'nut-energy',
    topic: 'nutrition',
    text: 'Protein and carbohydrate have about 4 kcal per gram, fat about 9 and alcohol about 7.',
    source: 'FAO, food energy, 2003',
  },

  // ---------- Mobility, yoga and balance ----------
  {
    id: 'mob-acsm-stretch',
    topic: 'mobility',
    text: 'Stretch each major muscle group at least 2–3 days a week, holding each stretch for 10–30 seconds.',
    source: ACSM_2011,
    url: ACSM_2011_URL,
  },
  {
    id: 'mob-60s-total',
    topic: 'mobility',
    text: 'Aim for about 60 seconds of stretching per muscle in total, for example two 30-second holds.',
    source: ACSM_2011,
    url: ACSM_2011_URL,
  },
  {
    id: 'mob-warm',
    topic: 'mobility',
    text: 'Stretching works best when your muscles are warm, for example after a few minutes of light cardio.',
    source: ACSM_2011,
    url: ACSM_2011_URL,
  },
  {
    id: 'mob-short-holds',
    topic: 'mobility',
    text: 'Stretches held under 60 seconds don’t hurt strength or power. Much longer holds can briefly reduce them.',
    source: 'Kay & Blazevich, Med Sci Sports Exerc, 2012',
    url: 'https://pubmed.ncbi.nlm.nih.gov/21659901/',
  },
  {
    id: 'mob-yoga-strength',
    topic: 'mobility',
    text: 'Yoga, pilates and tai chi count towards the muscle-strengthening part of the NHS activity guidelines.',
    source: 'NHS physical activity guidelines',
    url: 'https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/',
  },
  {
    id: 'mob-yoga-back',
    topic: 'mobility',
    text: 'For long-term low back pain, yoga helps day-to-day function about as much as other back exercises.',
    source: 'Wieland et al., Cochrane review, 2022',
    url: 'https://pubmed.ncbi.nlm.nih.gov/36398843/',
  },
  {
    id: 'mob-falls',
    topic: 'mobility',
    text: 'Exercise programmes cut the rate of falls in older adults by about 23%. Balance work matters most.',
    source: 'Sherrington et al., Cochrane review, 2019',
    url: 'https://pubmed.ncbi.nlm.nih.gov/30703272/',
  },
  {
    id: 'mob-neuromotor',
    topic: 'mobility',
    text: 'Balance, agility and coordination work on 2–3 days a week is recommended, especially for older adults.',
    source: ACSM_2011,
    url: ACSM_2011_URL,
  },
  {
    id: 'mob-nhs-older',
    topic: 'mobility',
    text: 'Adults over 65 should do activities that build strength, balance and flexibility on at least 2 days a week.',
    source: 'NHS physical activity guidelines',
    url: 'https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-older-adults/',
  },

  // ---------- Everyday activity ----------
  {
    id: 'day-every-move',
    topic: 'everyday',
    text: 'Every move counts: WHO dropped the old rule that activity only counts in 10-minute blocks.',
    source: WHO_2020,
    url: WHO_2020_URL,
  },
  {
    id: 'day-replace-sitting',
    topic: 'everyday',
    text: 'Swapping sitting for any activity, even light activity like walking around, has health benefits.',
    source: WHO_2020,
    url: WHO_2020_URL,
  },
  {
    id: 'day-who-inactive',
    topic: 'everyday',
    text: 'About 1 in 3 adults worldwide (31%) didn’t get enough physical activity in 2022.',
    source: 'WHO, 2024',
    url: 'https://www.who.int/news/item/26-06-2024-nearly-1.8-billion-adults-at-risk-of-disease-from-not-doing-enough-physical-activity',
  },
  {
    id: 'day-steps',
    topic: 'everyday',
    text: 'The benefit of daily steps levels off around 8,000–10,000 for under-60s and 6,000–8,000 for people over 60.',
    source: 'Paluch et al., Lancet Public Health, 2022',
    url: 'https://pubmed.ncbi.nlm.nih.gov/35247352/',
  },
  {
    id: 'day-sitting-offset',
    topic: 'everyday',
    text: 'About 60–75 minutes of moderate activity a day seemed to offset the extra risk of sitting for long hours.',
    source: 'Ekelund et al., Lancet, 2016',
  },
  {
    id: 'day-weekend-warrior',
    topic: 'everyday',
    text: 'Fitting all your weekly activity into 1–2 days was still linked with about 30% lower risk of early death than none.',
    source: "O'Donovan et al., JAMA Intern Med, 2017",
  },
  {
    id: 'day-vilpa',
    topic: 'everyday',
    text: 'Three 1-minute bursts of vigorous everyday activity, like fast stair climbing, were linked with up to 40% lower risk of early death.',
    source: 'Stamatakis et al., Nat Med, 2022',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9800274/',
  },
  {
    id: 'day-walk-after-meal',
    topic: 'everyday',
    text: 'A light 2–5 minute walk after a meal blunts the rise in blood sugar more than sitting or standing.',
    source: 'Buffey et al., Sports Med, 2022',
    url: 'https://pubmed.ncbi.nlm.nih.gov/35147898/',
  },
  {
    id: 'day-mood',
    topic: 'everyday',
    text: 'Physical activity eases symptoms of depression and anxiety, a review of 97 reviews and 1,039 trials found.',
    source: 'Singh et al., Br J Sports Med, 2023',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10579187/',
  },
  {
    id: 'day-mood-intensity',
    topic: 'everyday',
    text: 'For mood, harder exercise sessions showed bigger benefits than gentle ones in a large 2023 review.',
    source: 'Singh et al., Br J Sports Med, 2023',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10579187/',
  },
  {
    id: 'day-habit-66',
    topic: 'everyday',
    text: 'A new daily habit took 66 days on average to feel automatic, with big differences between people.',
    source: 'Lally et al., Eur J Soc Psychol, 2010',
  },
  {
    id: 'day-habit-miss',
    topic: 'everyday',
    text: 'Missing a single day didn’t stop a habit from forming. Being consistent over the weeks is what counted.',
    source: 'Lally et al., Eur J Soc Psychol, 2010',
  },
  {
    id: 'day-chores',
    topic: 'everyday',
    text: 'Walking, cycling, housework and gardening all count as physical activity, not just the gym.',
    source: 'WHO physical activity fact sheet',
    url: 'https://www.who.int/news-room/fact-sheets/detail/physical-activity',
  },
  {
    id: 'day-women-inactive',
    topic: 'everyday',
    text: 'Worldwide, women are less often active enough than men: 34% of women fall short, against 29% of men.',
    source: 'WHO, 2024',
    url: 'https://www.who.int/news/item/26-06-2024-nearly-1.8-billion-adults-at-risk-of-disease-from-not-doing-enough-physical-activity',
  },

  // ---------- Myths ----------
  {
    id: 'myth-spot-reduction',
    topic: 'myths',
    text: 'Myth: crunches burn belly fat. In a 6-week study, ab exercises didn’t reduce belly fat at all.',
    source: 'Vispute et al., J Strength Cond Res, 2011',
  },
  {
    id: 'myth-stretch-injury',
    topic: 'myths',
    text: 'Myth: stretching prevents injuries. A review of trials found no effect, while strength training did help.',
    source: 'Lauersen et al., Br J Sports Med, 2014',
    url: 'https://pubmed.ncbi.nlm.nih.gov/24100287/',
  },
  {
    id: 'myth-stretch-soreness',
    topic: 'myths',
    text: 'Myth: stretching stops soreness. Stretching before or after exercise makes almost no difference to it.',
    source: 'Herbert et al., Cochrane review, 2011',
    url: 'https://pubmed.ncbi.nlm.nih.gov/21735398/',
  },
  {
    id: 'myth-kids-growth',
    topic: 'myths',
    text: 'Myth: lifting stunts growth. Well-designed, supervised strength training hasn’t been shown to harm growth.',
    source: 'American Academy of Pediatrics, 2020',
    url: 'https://www.aap.org/en/patient-care/physical-activity/resistance-training-in-youth-myth-vs.-fact',
  },
  {
    id: 'myth-lactic-acid',
    topic: 'myths',
    text: 'Myth: lactic acid makes you sore the next day. Lactate clears within about an hour of exercise.',
    source: 'Cheung et al., Sports Med, 2003',
  },
  {
    id: 'myth-soreness-growth',
    topic: 'myths',
    text: 'Myth: no soreness, no gains. How sore you feel isn’t a reliable sign of how much muscle you’re building.',
    source: 'Schoenfeld & Contreras, Strength Cond J, 2013',
  },
  {
    id: 'myth-anabolic-window',
    topic: 'myths',
    text: 'Myth: you must drink a shake within 30 minutes. Total protein over the day matters far more than timing.',
    source: 'Schoenfeld et al., J Int Soc Sports Nutr, 2013',
  },
  {
    id: 'myth-fasted-cardio',
    topic: 'myths',
    text: 'Myth: fasted cardio burns more fat. Over 4 weeks, fasted and fed cardio led to the same fat loss.',
    source: 'Schoenfeld et al., J Int Soc Sports Nutr, 2014',
    url: 'https://pubmed.ncbi.nlm.nih.gov/25429252/',
  },
  {
    id: 'myth-running-knees',
    topic: 'myths',
    text: 'Myth: running ruins your knees. Recreational runners had less hip and knee arthritis (3.5%) than non-runners (10.2%).',
    source: 'Alentorn-Geli et al., J Orthop Sports Phys Ther, 2017',
  },
  {
    id: 'myth-heavy-only',
    topic: 'myths',
    text: 'Myth: only heavy weights build muscle. Light weights build similar muscle if you take sets close to failure.',
    source: 'Schoenfeld et al., J Strength Cond Res, 2017',
  },
  {
    id: 'myth-10000-steps',
    topic: 'myths',
    text: 'Myth: 10,000 steps is a magic number. There’s little evidence for it, and benefits level off sooner with age.',
    source: 'Paluch et al., Lancet Public Health, 2022',
    url: 'https://pubmed.ncbi.nlm.nih.gov/35247352/',
  },
  {
    id: 'myth-cardio-only',
    topic: 'myths',
    text: 'Myth: cardio is all you need. Guidelines also ask for muscle-strengthening on 2 or more days every week.',
    source: WHO_2020,
    url: WHO_2020_URL,
  },
]

export const FACT_BY_ID = new Map(FACTS.map((f) => [f.id, f]))
