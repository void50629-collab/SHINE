// What is in the client: themes, skies, filters and all 47 modules, with the names and settings they have in the game.

/** name, description, two accents, surface. The last part is how the island looks in that light. */
export const THEMES = [
  ['Shine', 'Glowing orange and gold', '#ff9526', '#ffc24d', '#0a0705', '#3b2257', '#ff8f45', [.3, 0, 0, .34], 'Fireflies'],
  ['Ice', 'Cold blue on near black', '#3fd0ff', '#4f8dff', '#05070b', '#081a3d', '#4f9fd4', [.9, 1, 0, .16], 'Snow'],
  ['Blossom', 'Soft pink on dark berry', '#ff8fb8', '#e25bd0', '#0b060a', '#7b6fd6', '#ffb4cf', [.1, 0, 0, .62], 'Petals'],
  ['Nebula', 'Violet haze', '#b08cff', '#6c5bff', '#08060e', '#0c0628', '#5b34a8', [1, 0, 1, .1], 'Stardust'],
  ['Fern', 'Calm forest green', '#7fe08a', '#2fb58a', '#050a07', '#1c5a58', '#a6d9a0', [0, 0, 0, .42], 'Fireflies'],
  ['Garnet', 'Deep red', '#ff5566', '#d42a6a', '#0b0506', '#25040f', '#a81f38', [.5, 0, .35, .16], 'Embers'],
  ['Reef', 'Teal water', '#35e0c2', '#2aa0d8', '#04090a', '#0d6a98', '#7fe6d2', [0, 0, 0, .6], 'Stardust'],
  ['Ember', 'Red hot coals', '#ff6a45', '#ff3d55', '#0b0605', '#1b0a0d', '#d4431d', [.2, 0, 0, .2], 'Embers'],
  ['Citrus', 'Bright lime', '#c6f04e', '#5fd35a', '#080a04', '#2f86a0', '#e2ec95', [0, 0, 0, .8], 'Petals'],
  ['Harbor', 'Navy and steel', '#6f9bff', '#3a62d8', '#05070d', '#091338', '#3f68b8', [.8, .25, 0, .14], 'Rain'],
  ['Sand', 'Dusty beige', '#e6c7a0', '#c08f62', '#0a0806', '#86748c', '#efcb9b', [0, 0, 0, .66], 'Stardust'],
  ['Mono', 'Plain silver', '#e4e8ee', '#9aa3b2', '#060607', '#22262f', '#8c95a4', [.25, 0, 0, .26], 'Snow'],
].map(([name, text, a, b, base, top, hor, sky, air]) => ({ name, text, a, b, base, top, hor, sky, air }));

/** The Sky Colors module. */
export const SKIES = {
  Dusk: ['#4b3a9e', '#ff9c63', [.3, 0, 0, .45]], Blossom: ['#8c86f0', '#ffb8d6', [.1, 0, 0, .66]], Galaxy: ['#130a3d', '#7a3bb8', [1, .35, 1, .12]],
  Lagoon: ['#0c5c8c', '#6be8c4', [.1, 0, 0, .5]], Crimson: ['#33060f', '#c2303a', [.4, 0, .4, .18]],
};

const N = [0, 0, 0];
/** The Color Filter module: saturation, contrast, brightness, soft light, dark corners, shadow tint, light tint. */
export const FILTERS = {
  Vivid: [1.35, 1.08, 1.02, 0, 0, N, N], Golden: [1.12, 1.05, 1.02, .12, .2, [.03, .005, -.03], [.08, .025, -.09]], Frost: [.85, 1.06, 1.03, .08, .15, [-.02, .01, .06], [-.07, .01, .07]],
  Dream: [1.1, .95, 1, .55, .2, [.05, .01, .07], [.03, -.01, .02]], Neon: [1.5, 1.15, 1, .22, .35, [.04, -.02, .12], [.06, -.03, .05]], Retro: [.72, .92, 1.02, 0, .4, [.06, .04, .05], [.04, 0, -.12]],
  Noir: [0, 1.25, 1, .1, .5, N, N], None: [1, 1, 1, 0, 0, N, N],
};

const pick = (name, value, ...options) => ({ name, value, options }), slide = (name, value, min, max, step = 1, unit = '') => ({ name, value, min, max, step, unit }), flip = (name, value) => ({ name, value });

/** name, description, on at the start, shown on this page, settings */
export const CATEGORIES = {
  Visuals: [
    ['Crosshair', 'Design your own crosshair', 0, 1, pick('Shape', 'Cross', 'Cross', 'Ring', 'Sparkle', 'Dot'), slide('Size', 7, 2, 24), slide('Thickness', 2, 1, 6), slide('Gap', 4, 0, 14), flip('Center dot', false)],
    ['Zoom', 'Hold the key to look closer', 0, 1, slide('Zoom', 4, 1.5, 12, .5, 'x')],
    ['Fullbright', 'Lights up caves and nights', 0, 1],
    ['Color Filter', 'Changes the colors of the whole world', 0, 1, pick('Style', 'Vivid', ...Object.keys(FILTERS)), slide('Strength', 100, 10, 100, 5, '%'), slide('Saturation', 100, 0, 200, 5, '%'), slide('Contrast', 100, 60, 150, 5, '%'), slide('Brightness', 100, 60, 150, 5, '%'), slide('Dark corners', 0, 0, 100, 5, '%')],
    ['Motion Blur', 'Smooth trails when you look around', 0, 1, slide('Strength', 50, 10, 90, 5, '%')],
    ['Sky Colors', 'Paints the sky and the horizon', 1, 1, pick('Sky', 'Theme', 'Dusk', 'Blossom', 'Galaxy', 'Lagoon', 'Crimson', 'Theme'), slide('Stars', 30, 0, 100, 5, '%')],
    ['Ambience', 'Fireflies, petals, snow or stars around you', 1, 1, pick('Style', 'Fireflies', 'Fireflies', 'Petals', 'Snow', 'Stardust', 'Embers'), slide('Amount', 160, 20, 400, 10), slide('Size', 100, 50, 250, 10, '%')],
    ['Hit Effects', 'A burst of light when you hit something', 1, 1, pick('Style', 'Stars', 'Stars', 'Sparks', 'Hearts', 'Nova'), slide('Amount', 14, 4, 40), slide('Size', 100, 50, 200, 10, '%')],
    ['Hit Color', 'Recolors the red flash on damage', 1, 1],
    ['Jump Rings', 'Waves of light when you jump and land', 1, 1, pick('Style', 'Ring', 'Ring', 'Ripple', 'Star'), pick('When', 'Jump and land', 'Jump', 'Land', 'Jump and land'), slide('Size', 1.5, .5, 4, .25), slide('Duration', .8, .3, 2, .1, 's')],
    ['Swing', 'New animations for swinging items', 1, 1, pick('Style', 'Smooth', 'Normal', 'Smooth', 'Slash', 'Spin', 'Push', 'None'), slide('Speed', 70, 25, 200, 5, '%'), slide('Strength', 100, 30, 160, 5, '%')],
    ['Block Outline', 'Colors the edges of the block you look at', 0, 0], ['View Model', 'Moves and resizes what you hold', 0, 0],
    ['Third Person', 'Camera distance and a smooth F5', 0, 1, slide('Distance', 6, 3, 14, .5)],
    ['Stretched Screen', 'A wider look, like 4:3 on a wide screen', 0, 1, slide('Stretch', 133, 100, 180, 1, '%')],
    ['Low Health Glow', 'The screen edge glows when you are low', 0, 1, slide('Strength', 70, 20, 100, 5, '%')],
    ['Low Fire', 'Keeps flames out of your view while you burn', 0, 0], ['No Hurt Shake', 'Your view stays still when you take damage', 0, 0],
  ],
  HUD: [
    ['Watermark', 'The SHINE logo in a corner of your screen', 1, 1], ['Module List', 'The names of everything that is switched on', 1, 1], ['FPS', 'Frames per second', 1, 1], ['CPS', 'Clicks per second', 1, 1],
    ['Ping', 'Your connection to the server', 0, 0], ['Speed', 'How fast you are moving', 0, 1], ['Clock', 'The time where you are', 1, 1], ['Coordinates', 'Where you are in the world', 1, 1], ['Compass', 'Directions at the top of your screen', 1, 1],
    ['Keystrokes', 'Shows the keys you press', 1, 1], ['Supplies', 'Counts totems, pearls, arrows and more', 0, 0], ['Armor', 'Your armor and how much is left of it', 0, 0], ['Potion Effects', 'Active effects and how long they last', 0, 0], ['Notifications', 'Cards that tell you what just happened', 1, 1],
  ],
  Cosmetics: [
    ['Cape', 'A SHINE cape that only you can see', 0, 1, pick('Design', 'Sunrise', 'Sunrise', 'Star', 'Stripes')],
    ['Wings', 'Moving wings on your back that only you see', 1, 1, pick('Style', 'Feather', 'Feather', 'Fairy', 'Dragon'), slide('Size', 100, 50, 160, 5, '%'), slide('Beat', 100, 0, 250, 10, '%'), flip('Glow', true)],
    ['Halo', 'A glowing ring above your head that only you see', 0, 1, slide('Size', 100, 60, 180, 5, '%')],
    ['Orbit', 'Lights circling around you that only you see', 0, 1, pick('Style', 'Sparkles', 'Sparkles', 'Rings', 'Spiral'), slide('Amount', 3, 1, 6), slide('Distance', 100, 60, 160, 5, '%'), slide('Speed', 100, 10, 300, 10, '%')],
    ['Trail', 'Leaves particles behind you, only on your screen', 1, 1, pick('Style', 'Shine', 'Shine', 'Stars', 'Flames', 'Hearts', 'Notes', 'Snow'), slide('Amount', 2, 1, 6)],
  ],
  Spearmace: [['Smash Meter', 'Fall height and bonus damage of your mace', 0, 0], ['Cooldowns', 'When charges, pearls and shields are ready', 0, 0]],
  Utility: [['Auto Reconnect', 'Rejoins a server when the connection drops', 0, 0], ['Better Chat', 'Longer history, stacked repeats and name alerts', 0, 0], ['Chat Timestamps', 'Shows when each chat message came in', 0, 0], ['Death Point', 'Remembers where you died and points you back', 0, 0], ['Gear Warning', 'Warns you before your armor or tool breaks', 0, 0], ['Copy Coordinates', 'Click or press its key to copy where you are', 0, 0]],
  Misc: [['Time Changer', 'Changes the time of day, only on your screen', 0, 1, pick('Time', 'Sunset', 'Sunrise', 'Noon', 'Sunset', 'Midnight')], ['Weather Changer', 'Changes the weather, only on your screen', 0, 1, pick('Weather', 'Rain', 'Clear', 'Rain', 'Snow')]],
};
/** Every module by name, with its settings as {name: value}. */
export const MODS = {};
for (const [category, list] of Object.entries(CATEGORIES)) CATEGORIES[category] = list.map(([name, text, on, here, ...settings]) => MODS[name] = {
  name, text, category, on: !!on, here: !!here, settings, start: { on: !!on, set: Object.fromEntries(settings.map(s => [s.name, s.value])) }, set: Object.fromEntries(settings.map(s => [s.name, s.value])),
});
