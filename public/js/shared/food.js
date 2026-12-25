// Real food and drink, and real things for a kitchen (blocks.js REAL_FOODS and
// KITCHEN_TOOLS), made to look as the real things do (render/food): fruits and
// vegetables, dishes and drinks, pots and pans. They stand on a table, a
// kitchen counter or a stove, or anywhere. The food is eaten a piece at a time,
// and the drinks drunk a sip at a time, just as the real sweets are, with the
// same rules (sweets.js); the kitchen things are there to look at.
import { BLOCKS, KITCHEN_TOOLS, REAL_DISHES, REAL_DRINKS, REAL_FRUITS, REAL_VEGETABLES } from './blocks.js';

const kindsOf = (ids) => ids.map((id) => BLOCKS[id].real);

// Each kind, by its block's `real`: how many pieces or sips there are of it (as
// many as it is made of: render/sweets/recipes.js), its icon, what having one
// is called, and the colours of its crumbs or drops.
export const FOOD_INFO = {
  apples: { pieces: 6, icon: '🍎', have: 'Have an apple', crumbs: ['#f6eecb', '#c4202c', '#e2d590'] },
  bananas: { pieces: 6, icon: '🍌', have: 'Have a banana', crumbs: ['#fbf0c4', '#f2c833'] },
  oranges: { pieces: 5, icon: '🍊', have: 'Have an orange', crumbs: ['#f59a2a', '#ffd08a', '#e87a12'] },
  grapes: { pieces: 6, icon: '🍇', have: 'Have some grapes', crumbs: ['#6b3f86', '#a8c860', '#c9b3dc'] },
  strawberries: { pieces: 8, icon: '🍓', have: 'Have a strawberry', crumbs: ['#e0313d', '#ffb0a8', '#5f9a3a'] },
  'watermelon-slices': { pieces: 6, icon: '🍉', have: 'Have a slice of watermelon', crumbs: ['#ee4a55', '#ff9aa0', '#2f2320'] },
  pineapple: { pieces: 5, icon: '🍍', have: 'Have some pineapple', crumbs: ['#f6d44f', '#fbe99a', '#c98f2c'] },
  peaches: { pieces: 5, icon: '🍑', have: 'Have a peach', crumbs: ['#f7b77a', '#e8705a', '#fbdc9a'] },
  cherries: { pieces: 7, icon: '🍒', have: 'Have some cherries', crumbs: ['#a3132b', '#d84a5a'] },
  lemons: { pieces: 6, icon: '🍋', have: 'Have a lemon', crumbs: ['#f6e04a', '#fdf6b8'] },
  kiwis: { pieces: 5, icon: '🥝', have: 'Have a kiwi', crumbs: ['#8fc23c', '#f1f3cf', '#2a2a1c'] },
  blueberries: { pieces: 6, icon: '🫐', have: 'Have some blueberries', crumbs: ['#44538f', '#7a3f7c'] },
  mangoes: { pieces: 4, icon: '🥭', have: 'Have some mango', crumbs: ['#f7a92c', '#fccf6a'] },
  'dragon-fruit': { pieces: 3, icon: '🐲', have: 'Have some dragon fruit', crumbs: ['#f6f3ee', '#d6337a', '#2a2526'] },

  carrots: { pieces: 6, icon: '🥕', have: 'Have a carrot', crumbs: ['#f0802c', '#ffb06a'] },
  tomatoes: { pieces: 7, icon: '🍅', have: 'Have a tomato', crumbs: ['#dd382a', '#f58a6a', '#f3dc9a'] },
  broccoli: { pieces: 6, icon: '🥦', have: 'Have some broccoli', crumbs: ['#4d7f35', '#a3c072'] },
  'corn-cobs': { pieces: 3, icon: '🌽', have: 'Have a corn cob', crumbs: ['#f3c93c', '#fbe58e'] },
  potatoes: { pieces: 8, icon: '🥔', have: 'Have a potato', crumbs: ['#b98f55', '#f0dc9c'] },
  onions: { pieces: 6, icon: '🧅', have: 'Have an onion', crumbs: ['#c98a3f', '#f3ecda', '#9a4a78'] },
  cucumbers: { pieces: 6, icon: '🥒', have: 'Have some cucumber', crumbs: ['#5b9640', '#dcebb4'] },
  eggplants: { pieces: 3, icon: '🍆', have: 'Have an eggplant', crumbs: ['#46294f', '#e8dcb8'] },
  'bell-peppers': { pieces: 3, icon: '🫑', have: 'Have a bell pepper', crumbs: ['#dc3a2c', '#f2c12e', '#4f9a36'] },
  cabbage: { pieces: 4, icon: '🥬', have: 'Have some cabbage', crumbs: ['#a5c76b', '#e8f0c4'] },
  mushrooms: { pieces: 8, icon: '🍄', have: 'Have a mushroom', crumbs: ['#e4d6bc', '#a9805a'] },
  'pea-pods': { pieces: 8, icon: '🫛', have: 'Have some peas', crumbs: ['#74ab3e', '#a9d06c'] },
  radishes: { pieces: 7, icon: '🌱', have: 'Have a radish', crumbs: ['#c22a55', '#f7eef0'] },

  pizza: { pieces: 8, icon: '🍕', have: 'Have a slice of pizza', crumbs: ['#e8b45c', '#c43a22', '#f6dfa0'] },
  burger: { pieces: 7, icon: '🍔', have: 'Have some burger and fries', crumbs: ['#c9853c', '#6fa53a', '#f2b632'] },
  steak: { pieces: 8, icon: '🥩', have: 'Have some steak', crumbs: ['#6a3a22', '#b0554a'] },
  'fried-chicken': { pieces: 7, icon: '🍗', have: 'Have a piece of fried chicken', crumbs: ['#c98336', '#8f5420', '#f1dcb4'] },
  breakfast: { pieces: 8, icon: '🍳', have: 'Have some breakfast', crumbs: ['#f7f3e8', '#f5b52c', '#b0503a'] },
  salad: { pieces: 6, icon: '🥗', have: 'Have some salad', crumbs: ['#7fb544', '#dc3a2c', '#f0ece0'] },
  sandwiches: { pieces: 4, icon: '🥪', have: 'Have a sandwich', crumbs: ['#e6c78e', '#7fb544', '#f3b84a'] },
  tacos: { pieces: 4, icon: '🌮', have: 'Have a taco', crumbs: ['#e2ab4c', '#7fb544', '#c43a22'] },
  sushi: { pieces: 12, icon: '🍣', have: 'Have a piece of sushi', crumbs: ['#f4f1e8', '#ee8458', '#22301f'] },
  bibimbap: { pieces: 6, icon: '🍚', have: 'Have a spoonful of bibimbap', crumbs: ['#f4f1e8', '#e2762c', '#4d7f35'] },
  gimbap: { pieces: 10, icon: '🍙', have: 'Have a piece of gimbap', crumbs: ['#f4f1e8', '#22301f', '#f0b52c'] },
  tteokbokki: { pieces: 7, icon: '🌶️', have: 'Have some tteokbokki', crumbs: ['#d2371c', '#f6e6d2'] },
  ramen: { pieces: 7, icon: '🍜', have: 'Have some ramen', crumbs: ['#e8c26a', '#c98336', '#6fa53a'] },
  'curry-rice': { pieces: 6, icon: '🍛', have: 'Have a spoonful of curry and rice', crumbs: ['#b06a22', '#f4f1e8', '#e8842c'] },
  dumplings: { pieces: 7, icon: '🥟', have: 'Have a dumpling', crumbs: ['#f0e6cf', '#c9b48c'] },
  spaghetti: { pieces: 6, icon: '🍝', have: 'Have some spaghetti', crumbs: ['#e8c46c', '#c33a1e', '#5f9a3a'] },

  'orange-juice': { pieces: 6, icon: '🧃', verb: 'Drink', have: 'Have some orange juice', crumbs: ['#f6a02c', '#ffc766'] },
  lemonade: { pieces: 6, icon: '🍋', verb: 'Drink', have: 'Have some lemonade', crumbs: ['#f6ec9c', '#fdf9d4'] },
  cola: { pieces: 6, icon: '🥤', verb: 'Drink', have: 'Have some cola', crumbs: ['#5a2c18', '#c08a62'] },
  milk: { pieces: 6, icon: '🥛', verb: 'Drink', have: 'Have some milk', crumbs: ['#fbf8f0', '#ece6d8'] },
  smoothies: { pieces: 6, icon: '🥤', verb: 'Drink', have: 'Have some smoothie', crumbs: ['#e8627e', '#f7b23c', '#8fc04a'] },
  'bubble-tea': { pieces: 6, icon: '🧋', verb: 'Drink', have: 'Have some bubble tea', crumbs: ['#c79b6e', '#b79ccb', '#3a1c10'] },
  'hot-chocolate': { pieces: 5, icon: '☕', verb: 'Drink', have: 'Have some hot chocolate', crumbs: ['#6d4128', '#fbf6ee'] },
  'tea-set': { pieces: 4, icon: '🫖', verb: 'Drink', have: 'Have some tea', crumbs: ['#a8561c', '#d89a4a'] },
  'fruit-punch': { pieces: 6, icon: '🍓', verb: 'Drink', have: 'Have some fruit punch', crumbs: ['#dd3b4a', '#f78a94'] },
  'coconut-drink': { pieces: 4, icon: '🥥', verb: 'Drink', have: 'Have some coconut water', crumbs: ['#f0efe6', '#d9dccb'] },
};

// Its kinds a group at a time, what they are called when somebody counts the
// ones they have tasted, and the sticker for tasting them all (stickers.js).
export const FOOD_GROUPS = [
  { key: 'fruits', kinds: kindsOf(REAL_FRUITS), of: 'kinds of fruit' },
  { key: 'vegetables', kinds: kindsOf(REAL_VEGETABLES), of: 'kinds of vegetables' },
  { key: 'dishes', kinds: kindsOf(REAL_DISHES), of: 'dishes' },
  { key: 'drinks', kinds: kindsOf(REAL_DRINKS), of: 'drinks' },
];
export const FOOD_KINDS = FOOD_GROUPS.flatMap((g) => g.kinds);
export const foodGroup = (kind) => FOOD_GROUPS.find((g) => g.kinds.includes(kind)) ?? null;

// The things for a kitchen, with nothing on them to eat.
export const TOOL_KINDS = kindsOf(KITCHEN_TOOLS);
