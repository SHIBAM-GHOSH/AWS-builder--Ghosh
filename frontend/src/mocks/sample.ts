import type { Recipe, Step, Ingredient } from '../services/contract'
const ingredients: Ingredient[] = [
  {
    id: 'carrot',
    name: 'Red carrots',
    quantity: 1,
    unit: 'kg',
    originalPhrase: 'Ek kilo laal gajar',
    timestamp: 1,
    confidence: 'SUPPORTED',
  },
  {
    id: 'ghee',
    name: 'Ghee',
    quantity: null,
    originalPhrase: 'Thoda sa ghee',
    timestamp: 24,
    confidence: 'UNCERTAIN',
  },
  {
    id: 'milk',
    name: 'Whole milk',
    quantity: 500,
    unit: 'ml',
    originalPhrase: 'Aadha litre doodh',
    timestamp: 37,
    confidence: 'SUPPORTED',
  },
  {
    id: 'sugar',
    name: 'Sugar',
    quantity: '½',
    unit: 'cup',
    originalPhrase: 'Aadhi katori cheeni',
    timestamp: 49,
    confidence: 'PARTIAL',
  },
  {
    id: 'cardamom',
    name: 'Ground cardamom',
    quantity: null,
    originalPhrase: 'Elaichi',
    timestamp: 60,
    confidence: 'NOT_SPECIFIED',
  },
  {
    id: 'nuts',
    name: 'Almonds, cashews & pistachios',
    quantity: null,
    originalPhrase: 'Thode se meve',
    timestamp: 66,
    confidence: 'UNCERTAIN',
  },
]
const instructions = [
  [
    'Prepare the carrots',
    'Wash and peel one kilogram of red carrots. Trim off the ends and pat the carrots dry.',
    'एक किलो लाल गाजर लो, धोकर छील लो।',
    'Look for firm carrots with a rich red-orange colour.',
  ],
  [
    'Grate into fine strands',
    'Use the medium holes on a box grater. Grate the carrots into an even pile so they cook at the same rate.',
    'Gajar ko aise kaddukas kar lo, bahut bareek nahi.',
    'The shreds should be distinct and loose, with a little bite.',
  ],
  [
    'Roast the carrots',
    'Warm a little ghee in a wide kadai over medium heat. Add the carrots and stir often until they soften and turn a deeper orange.',
    'Thoda sa ghee daalo. Ab isko thoda aur bhuno, jab tak iska rang badal nahi jaata.',
    'The carrots should look softer and glossy before you add the milk.',
  ],
  [
    'Pour in the milk',
    'Add 500 ml of whole milk. Bring it to a gentle simmer and stir, scraping the sides and bottom to prevent sticking.',
    'अब आधा लीटर दूध डाल दो। धीरे-धीरे चलाते रहो।',
    'Milk should bubble gently between the orange strands.',
  ],
  [
    'Reduce and sweeten',
    'When most of the milk has evaporated, stir in the sugar. Keep stirring as the sugar melts and the mixture thickens again.',
    'Doodh sukh jaaye toh aadhi katori cheeni daal dena.',
    'The halwa gathers around the spoon with no puddles of milk.',
  ],
  [
    'Finish with cardamom and nuts',
    'Stir in ground cardamom to taste and take the pan off the heat. Spoon into a bowl and scatter sliced nuts on top.',
    'बस, इलायची डाल दो। ऊपर से थोड़े से मेवे।',
    'The halwa holds its shape, with glossy shreds and a topping of nuts.',
  ],
]
const steps: Step[] = instructions.map(([title, instruction, originalSpeech, visualCue], i) => ({
  id: 's' + i,
  stepNumber: i + 1,
  title,
  instructions: instruction,
  originalSpeech,
  visualCue,
  startTime: i * 12,
  endTime: (i + 1) * 12,
  frameTimestamp: i * 12 + 5,
  imageUrl: '/images/step-' + (i + 1) + '.webp',
  confidence: i === 4 ? 'PARTIAL' : 'SUPPORTED',
  evidence: ['speech', 'video'],
}))
export const sample: Recipe = {
  title: 'Dadi’s Gajar Ka Halwa',
  cookName: 'Dadi',
  description:
    'A winter favourite made with red carrots, slow-simmered milk and a little ghee, finished with fragrant cardamom and nuts.',
  originalLanguages: ['hi-IN', 'en-IN'],
  steps,
  ingredients,
  transcript: steps.flatMap(({ id, startTime, endTime, originalSpeech }) => {
    const parts = originalSpeech!.match(/[^.।]+[.।]?/g)!
    return parts.map((text, i) => ({
      id: id + '-' + i,
      startTime: startTime + (i * (endTime - startTime)) / parts.length,
      endTime: startTime + ((i + 1) * (endTime - startTime)) / parts.length,
      text: text.trim(),
      language: 'hi-IN',
    }))
  }),
  unresolvedQuestions: [
    {
      id: 'q1',
      question: 'How much ghee did Dadi use?',
      reason: '“Thoda sa” means a little. There’s no exact measurement in the sample.',
    },
  ],
}
