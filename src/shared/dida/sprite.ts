import { DIDA_THEME } from './theme';

export type DidaAnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'hurt'
  | 'ski'
  | 'ski-left'
  | 'ski-right'
  | 'climb-up'
  | 'climb-fall'
  | 'sprint'
  | 'stumble';

export const DIDA_GRID_WIDTH = 16;
export const DIDA_GRID_HEIGHT = 20;

const PALETTE: Record<string, string> = {
  '.': '', // transparent
  O: DIDA_THEME.outline,
  T: DIDA_THEME.topiMain,
  G: DIDA_THEME.topiBand,
  R: DIDA_THEME.topiTrim,
  H: DIDA_THEME.hair,
  S: DIDA_THEME.skin,
  s: DIDA_THEME.skinShade,
  E: DIDA_THEME.eye,
  K: DIDA_THEME.kurta,
  k: DIDA_THEME.kurtaShade,
  V: DIDA_THEME.sadri,
  r: DIDA_THEME.sadriTrim,
  B: DIDA_THEME.kandi,
  b: DIDA_THEME.kandiDark,
  L: DIDA_THEME.kandiRim,
  F: DIDA_THEME.kafalRed,
  f: DIDA_THEME.kafalHighlight,
  P: DIDA_THEME.trousers,
  Z: DIDA_THEME.boots,
};

/**
 * 16x20 pixel-art frames for Dida facing right, wearing a Pahadi Topi,
 * woolen Sadri waistcoat, and a woven Kandi basket filled with Kafal berries.
 */
const FRAME_IDLE_A: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKO...',
  'OBbBOVVVVVSSO...',
  'OBBBOOVVVVOO....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPPOPPO....',
  '....OPPOOPPO....',
  '....OZZOOZZO....',
  '....OOO..OOO....',
];

const FRAME_IDLE_B: string[] = [
  '................',
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKO...',
  'OBbBOVVVVVSSO...',
  'OBBBOOVVVVOO....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPPOPPO....',
  '....OPPOOPPO....',
  '....OZZOOZZO....',
];

const FRAME_RUN_1: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVKKKVO...',
  'OBFBOOVrVVKKSO..',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '...OPPOO.OPPO...',
  '..OPPO....OPPO..',
  '..OZZO....OZZO..',
  '..OOO......OOO..',
];

const FRAME_RUN_2: string[] = [
  '................',
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKO...',
  'OBbBOVVVVVSSO...',
  'OBBBOOVVVVOO....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPPPPO.....',
  '....OPPOZZO.....',
  '....OZZOOO......',
];

const FRAME_RUN_3: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOKKVVVVVO...',
  'OBbBOKKSSVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPOOPPO....',
  '...OPPO..OPPO...',
  '...OZZO...OZZO..',
  '...OOO.....OOO..',
];

const FRAME_JUMP: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO.OO.',
  'OLBLOVVVVKKVOSSO',
  'OBFBOOVrVVKKOOK.',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '...OPPP..OPPO...',
  '...OZZO...OZZO..',
  '...OOO.....OOO..',
  '................',
];

const FRAME_FALL: string[] = [
  '....OOOOOO......',
  '...OTTTTTTO.....',
  '..OTTRRRRRO.....',
  '..OGGGGGGGGO....',
  '..OOOOOOOOOO....',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKSSO.',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPOOPPO....',
  '....OZZOOZZO....',
  '....OOO..OOO....',
  '................',
];

const FRAME_HURT: string[] = [
  '....OOOOOO......',
  '...OTTTTTTO.....',
  '..OTTRRRRRO.....',
  '..OGGGGGGGGO....',
  '..OOOOOOOOOO....',
  '..OHHSSSSSSSO...',
  '..OHSSRSERSSO...',
  '..OOHSHHHHSSO...',
  '...OSSSSsSSO....',
  'OOO.OOOOOOO.....',
  'LBLOVVVVKKVO....',
  'BFBOOVrVVKKSO...',
  'BbBOVVVVVVOO....',
  'BBBOOVVVVO......',
  'OOOBOVVVVO......',
  '...OOVVVVO......',
  '..OPPO..OPPO....',
  '..OZZO..OZZO....',
  '..OOO....OOO....',
  '................',
];

const FRAME_SKI_STRAIGHT: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '..RRRROOOOOOO...',
  '.RRLBLOVVVVKKO..',
  'R.OBFBOOVrVVKKO.',
  '..OBbBOVVVVVSSO.',
  '..OBBBOOVVVVOO..',
  '...OOOBOVVVVO...',
  '.....OOVVVVO....',
  '....OPPOOPPO....',
  '....OZZOOZZO....',
  '..BBBBBBBBBBBB..',
  '.bbbbbbbbbbbb...',
];

const FRAME_SKI_LEFT: string[] = [
  '....OOOOOO......',
  '...OTTTTTTO.....',
  '..OTTRRRRRO.....',
  '..OGGGGGGGGO....',
  '..OOOOOOOOOO....',
  '..OHHSSSSSSSO...',
  '..OHSSESESSSO...',
  '..OOHSHHHHSSO...',
  '...OSSSSsSSO....',
  '...OOOOOOORRRR..',
  '..OLBLOVVKKO.RR.',
  '..OBFBOOVrVKO...',
  '..OBbBOVVVSSO...',
  '..OBBBOOVVOO....',
  '...OOOBOVVO.....',
  '....OOVVVVO.....',
  '...OPPOOPPO.....',
  '..OZZOOZZO......',
  'BBBBBBBBBBBB....',
  'bbbbbbbbbbbb....',
];

const FRAME_SKI_RIGHT: string[] = [
  '......OOOOOO....',
  '.....OTTTTTTO...',
  '.....OTTRRRRRO..',
  '....OGGGGGGGGO..',
  '....OOOOOOOOOO..',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.RRRR.OOOOOOO...',
  'RR.OLBLOVVVKKO..',
  '...OBFBOOVrVVKO.',
  '...OBbBOVVVVSSO.',
  '...OBBBOOVVVOO..',
  '....OOOBOVVVO...',
  '.....OOVVVVO....',
  '.....OPPOOPPO...',
  '......OZZOOZZO..',
  '....BBBBBBBBBBBB',
  '....bbbbbbbbbbbb',
];

const FRAME_CLIMB_UP: string[] = [
  '.....OOOOOO.....',
  '....OTTTTTTO....',
  '...OTTRRRRRO....',
  '...OGGGGGGGGO...',
  '...OOOOOOOOOO...',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO.OO.',
  'OLBLOVVVVKKVOSSO',
  'OBFBOOVrVVKKOOK.',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.RR..',
  '.OOOBOVVVVO..RG.',
  '....OOVVVVO..R..',
  '...OPPP..OPPO...',
  '...OZZO...OZZO..',
  '...OOO.....OOO..',
  '................',
];

const FRAME_CLIMB_FALL: string[] = [
  '....OOOOOO...R..',
  '...OTTTTTTO..RG.',
  '..OTTRRRRRO.RR..',
  '..OGGGGGGGGO....',
  '..OOOOOOOOOO....',
  '...OHHSSSSSSSO..',
  '...OHSSESESSSO..',
  '...OOHSHHHHSSO..',
  '....OSSSSsSSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKSSO.',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPOOPPO....',
  '....OZZOOZZO....',
  '....OOO..OOO....',
  '................',
];

const FRAME_SPRINT_1: string[] = [
  '......OOOOOO....',
  '.....OTTTTTTO...',
  '....OTTRRRRRO...',
  '....OGGGGGGGGO..',
  '....OOOOOOOOOO..',
  '....OHHSSSSSSSO.',
  '....OHSSESESSSO.',
  '....OOHSHHHHSSO.',
  '.....OSSSSsSSO..',
  '.RRR..OOOOOOO...',
  'OLBLOVVVVKKKVO..',
  'OBFBOOVrVVKKSO..',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '..OPPOO..OPPO...',
  '.OPPO.....OPPO..',
  '.OZZO.....OZZO..',
  '.OOO.......OOO..',
];

const FRAME_SPRINT_2: string[] = [
  '................',
  '......OOOOOO....',
  '.....OTTTTTTO...',
  '....OTTRRRRRO...',
  '....OGGGGGGGGO..',
  '....OOOOOOOOOO..',
  '....OHHSSSSSSSO.',
  '....OHSSESESSSO.',
  '....OOHSHHHHSSO.',
  '.....OSSSSsSSO..',
  'RRRR..OOOOOOO...',
  'OLBLOVVVVKKVO...',
  'OBFBOOKKVVVVO...',
  'OBbBOOKKSSVVO...',
  'OBBBOOVVVVOO....',
  '.OOOBOVVVVO.....',
  '....OOVVVVO.....',
  '....OPPOOPPO....',
  '....OPPOZZO.....',
  '....OZZOOO......',
];

const FRAME_STUMBLE: string[] = [
  '................',
  '...OOOOOO.......',
  '..OTTTTTTO......',
  '.OTTRRRRRO......',
  '.OGGGGGGGGO.....',
  '.OOOOOOOOOO.....',
  '.OHHSSSSSSSO....',
  '.OHSSESESSSO....',
  '.OOHSHHHHSSO....',
  '..OSSSSsSSO.....',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKSSO.',
  'OBbBOVVVVVVOO...',
  'OBBBOOVVVVO.....',
  '.OOOBOVVVVO.....',
  '...OPPOO.OPPO...',
  '..OPPO....OZZO..',
  '..OZZO....OOO...',
  '..OOO...........',
];

const DADI_PALETTE: Record<string, string> = {
  ...PALETTE,
  T: '#1B6B4A', // Deep forest-green Pahadi dathu / headscarf
  G: '#2D8A62', // Headscarf fold highlight
  g: '#134A33', // Headscarf shadow
  R: '#F4B41A', // Gold odhni trim & ghagra border
  V: '#9E2A2B', // Crimson-maroon woolen kurti/sadri
  r: '#D97706', // Golden woven patti trim
  P: '#7A241A', // Deep ghagra shade
  D: '#A83226', // Flared Garhwali ghagra skirt
  d: '#6E1E17', // Ghagra pleat shadow
  N: '#F4B41A', // Tiny golden Pahadi nath (nose ring)
  S: '#DCA16D',
  s: '#C98359', // Subtle warm rosy cheek
  F: '#E0243C', // Crimson bindi & kafal berries
};

/**
 * Dedicated 16x20 pixel-art frames for Garhwali Dadi facing right:
 * draped green-and-gold dathu headscarf (no flat topi), silver hair,
 * red bindi, clean smiling face with tiny gold nath (no mustache),
 * woven kandi basket with kafals, and a flared pleated ghagra skirt.
 */
const DADI_IDLE_A: string[] = [
  '......OOOOO.....',
  '.....OTGGGTO....',
  '....OTTTTGRRO...',
  '...OTgTTTHHRRO..',
  '..OTgTOOHSSSSO..',
  '..OTTOHSSFSSSO..',
  '...OTOHSESESSO..',
  '...OOTSSsSSSNO..',
  '....OOSSSSsSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKO...',
  'OBbBOVVVVVSSO...',
  'OBBBOODDDDOO....',
  '.OOOBODDDDDO....',
  '...ODdDDDDdDO...',
  '...ODDDDDDDDO...',
  '...ORRRRRRRRO...',
  '....OZZOOZZO....',
  '....OOO..OOO....',
];

const DADI_IDLE_B: string[] = [
  '................',
  '......OOOOO.....',
  '.....OTGGGTO....',
  '....OTTTTGRRO...',
  '...OTgTTTHHRRO..',
  '..OTgTOOHSSSSO..',
  '..OTTOHSSFSSSO..',
  '...OTOHSESESSO..',
  '...OOTSSsSSSNO..',
  '....OOSSSSsSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKO...',
  'OBbBOVVVVVSSO...',
  'OBBBOODDDDOO....',
  '.OOOBODDDDDO....',
  '...ODdDDDDdDO...',
  '...ODDDDDDDDO...',
  '...ORRRRRRRRO...',
  '....OZZOOZZO....',
];

const DADI_RUN_1: string[] = [
  '......OOOOO.....',
  '.....OTGGGTO....',
  '....OTTTTGRRO...',
  '...OTgTTTHHRRO..',
  '..OTgTOOHSSSSO..',
  '..OTTOHSSFSSSO..',
  '...OTOHSESESSO..',
  '...OOTSSsSSSNO..',
  '....OOSSSSsSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVKKKVO...',
  'OBFBOOVrVVKKSO..',
  'OBbBOVVVVVVOO...',
  'OBBBOODDDDO.....',
  '.OOOBODDDDDO....',
  '...ODdDDDDdDO...',
  '..ODDDDDDDDDDO..',
  '..ORRRRRRRRRRO..',
  '..OZZO....OZZO..',
  '..OOO......OOO..',
];

const DADI_RUN_2: string[] = [
  '................',
  '......OOOOO.....',
  '.....OTGGGTO....',
  '....OTTTTGRRO...',
  '...OTgTTTHHRRO..',
  '..OTgTOOHSSSSO..',
  '..OTTOHSSFSSSO..',
  '...OTOHSESESSO..',
  '...OOTSSsSSSNO..',
  '....OOSSSSsSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKO...',
  'OBbBOVVVVVSSO...',
  'OBBBOODDDDOO....',
  '.OOOBODDDDDO....',
  '...ODdDDDDdDO...',
  '...ODDDDDDDDO...',
  '...ORRRRRRRRO...',
  '....OZZOOZZO....',
];

const DADI_RUN_3: string[] = [
  '......OOOOO.....',
  '.....OTGGGTO....',
  '....OTTTTGRRO...',
  '...OTgTTTHHRRO..',
  '..OTgTOOHSSSSO..',
  '..OTTOHSSFSSSO..',
  '...OTOHSESESSO..',
  '...OOTSSsSSSNO..',
  '....OOSSSSsSO...',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOKKVVVVVO...',
  'OBbBOKKSSVVOO...',
  'OBBBOODDDDO.....',
  '.OOOBODDDDDO....',
  '...ODdDDDDdDO...',
  '...ODDDDDDDDO...',
  '...ORRRRRRRRO...',
  '...OZZO...OZZO..',
  '...OOO.....OOO..',
];

const DADI_JUMP: string[] = [
  '......OOOOO.....',
  '.....OTGGGTO....',
  '....OTTTTGRRO...',
  '...OTgTTTHHRRO..',
  '..OTgTOOHSSSSO..',
  '..OTTOHSSFSSSO..',
  '...OTOHSESESSO..',
  '...OOTSSsSSSNO..',
  '....OOSSSSsSO...',
  '.OOO.OOOOOOO.OO.',
  'OLBLOVVVVKKVOSSO',
  'OBFBOOVrVVKKOOK.',
  'OBbBOVVVVVVOO...',
  'OBBBOODDDDO.....',
  '.OOOBODDDDDO....',
  '..ODdDDDDDDdO...',
  '..ORRRRRRRRRRO..',
  '...OZZO...OZZO..',
  '...OOO.....OOO..',
  '................',
];

const DADI_FALL: string[] = [
  '.....OOOOO......',
  '....OTGGGTO.....',
  '...OTTTTGRRO....',
  '..OTgTTTHHRRO...',
  '.OTgTOOHSSSSO...',
  '.OTTOHSSFSSSO...',
  '..OTOHSESESSO...',
  '..OOTSSsSSSNO...',
  '...OOSSSSsSO....',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKSSO.',
  'OBbBOVVVVVVOO...',
  'OBBBOODDDDO.....',
  '.OOOBODDDDDO....',
  '..ODdDDDDDDdO...',
  '..ORRRRRRRRRRO..',
  '....OZZOOZZO....',
  '....OOO..OOO....',
  '................',
];

const DADI_HURT: string[] = [
  '.....OOOOO......',
  '....OTGGGTO.....',
  '...OTTTTGRRO....',
  '..OTgTTTHHRRO...',
  '.OTgTOOHSSSSO...',
  '.OTTOHSSFSSSO...',
  '..OTOHSRSESO....',
  '..OOTSSsSSSNO...',
  '...OOSSSSsSO....',
  'OOO.OOOOOOO.....',
  'LBLOVVVVKKVO....',
  'BFBOOVrVVKKSO...',
  'BbBOVVVVVVOO....',
  'BBBOODDDDO......',
  'OOOBODDDDDO.....',
  '..ODdDDDDdDO....',
  '..ORRRRRRRRO....',
  '..OZZO..OZZO....',
  '..OOO....OOO....',
  '................',
];

const DADI_SKI_STRAIGHT: string[] = [
  '......OOOOO.....',
  '.....OTGGGTO....',
  '....OTTTTGRRO...',
  '...OTgTTTHHRRO..',
  '..OTgTOOHSSSSO..',
  '..OTTOHSSFSSSO..',
  '...OTOHSESESSO..',
  '...OOTSSsSSSNO..',
  '....OOSSSSsSO...',
  '..RRRROOOOOOO...',
  '.RRLBLOVVVVKKO..',
  'R.OBFBOOVrVVKKO.',
  '..OBbBOVVVVVSSO.',
  '..OBBBOODDDDOO..',
  '...OOOBODDDDDO..',
  '...ODdDDDDDDdO..',
  '...ORRRRRRRRRO..',
  '....OZZOOZZO....',
  '..BBBBBBBBBBBB..',
  '.bbbbbbbbbbbb...',
];

const DADI_SKI_LEFT: string[] = [
  '.....OOOOO......',
  '....OTGGGTO.....',
  '...OTTTTGRRO....',
  '..OTgTTTHHRRO...',
  '.OTgTOOHSSSSO...',
  '.OTTOHSSFSSSO...',
  '..OTOHSESESSO...',
  '..OOTSSsSSSNO...',
  '...OOSSSSsSO....',
  '...OOOOOOORRRR..',
  '..OLBLOVVKKO.RR.',
  '..OBFBOOVrVKO...',
  '..OBbBOVVVSSO...',
  '..OBBBOODDDDO...',
  '...OOOBODDDDO...',
  '..ODdDDDDDDdO...',
  '..ORRRRRRRRRO...',
  '..OZZOOZZO......',
  'BBBBBBBBBBBB....',
  'bbbbbbbbbbbb....',
];

const DADI_SKI_RIGHT: string[] = [
  '.......OOOOO....',
  '......OTGGGTO...',
  '.....OTTTTGRRO..',
  '....OTgTTTHHRRO.',
  '...OTgTOOHSSSSO.',
  '...OTTOHSSFSSSO.',
  '....OTOHSESESSO.',
  '....OOTSSsSSSNO.',
  '.....OOSSSSsSO..',
  '.RRRR.OOOOOOO...',
  'RR.OLBLOVVVKKO..',
  '...OBFBOOVrVVKO.',
  '...OBbBOVVVVSSO.',
  '...OBBBOODDDDO..',
  '....OOOBODDDDO..',
  '...ODdDDDDDDdO..',
  '...ORRRRRRRRRO..',
  '......OZZOOZZO..',
  '....BBBBBBBBBBBB',
  '....bbbbbbbbbbbb',
];

const DADI_SPRINT_1: string[] = [
  '.......OOOOO....',
  '......OTGGGTO...',
  '.....OTTTTGRRO..',
  '....OTgTTTHHRRO.',
  '...OTgTOOHSSSSO.',
  '...OTTOHSSFSSSO.',
  '....OTOHSESESSO.',
  '....OOTSSsSSSNO.',
  '.....OOSSSSsSO..',
  '.RRR..OOOOOOO...',
  'OLBLOVVVVKKKVO..',
  'OBFBOOVrVVKKSO..',
  'OBbBOVVVVVVOO...',
  'OBBBOODDDDO.....',
  '.OOOBODDDDDO....',
  '..ODdDDDDDDdO...',
  '.ODDDDDDDDDDDO..',
  '.ORRRRRRRRRRRO..',
  '.OZZO.....OZZO..',
  '.OOO.......OOO..',
];

const DADI_SPRINT_2: string[] = [
  '................',
  '.......OOOOO....',
  '......OTGGGTO...',
  '.....OTTTTGRRO..',
  '....OTgTTTHHRRO.',
  '...OTgTOOHSSSSO.',
  '...OTTOHSSFSSSO.',
  '....OTOHSESESSO.',
  '....OOTSSsSSSNO.',
  '.....OOSSSSsSO..',
  'RRRR..OOOOOOO...',
  'OLBLOVVVVKKVO...',
  'OBFBOOKKVVVVO...',
  'OBbBOOKKSSVVO...',
  'OBBBOODDDDOO....',
  '.OOOBODDDDDO....',
  '...ODdDDDDdDO...',
  '...ODDDDDDDDO...',
  '...ORRRRRRRRO...',
  '....OZZOOZZO....',
];

const DADI_STUMBLE: string[] = [
  '................',
  '....OOOOO.......',
  '...OTGGGTO......',
  '..OTTTTGRRO.....',
  '.OTgTTTHHRRO....',
  'OTgTOOHSSSSO....',
  'OTTOHSSFSSSO....',
  '.OTOHSESESSO....',
  '.OOTSSsSSSNO....',
  '..OOSSSSsSO.....',
  '.OOO.OOOOOOO....',
  'OLBLOVVVVKKVO...',
  'OBFBOOVrVVKKSSO.',
  'OBbBOVVVVVVOO...',
  'OBBBOODDDDO.....',
  '.OOOBODDDDDO....',
  '..ODdDDDDdDO....',
  '..ORRRRRRRRO....',
  '..OZZO....OZZO..',
  '..OOO......OOO..',
];

export interface DrawDidaOptions {
  x: number;
  y: number;
  pixelSize?: number;
  state: DidaAnimState;
  timeMs: number;
  flipX?: boolean;
  flashWhite?: boolean;
  hasExtraKafalGlow?: boolean;
  character?: 'dida' | 'dadi';
}

function selectFrame(
  state: DidaAnimState,
  timeMs: number,
  character: 'dida' | 'dadi',
): string[] {
  if (character === 'dadi') {
    switch (state) {
      case 'idle':
        return Math.floor(timeMs / 420) % 2 === 0 ? DADI_IDLE_A : DADI_IDLE_B;
      case 'run': {
        const idx = Math.floor(timeMs / 95) % 4;
        if (idx === 0) return DADI_RUN_1;
        if (idx === 1 || idx === 3) return DADI_RUN_2;
        return DADI_RUN_3;
      }
      case 'jump':
      case 'climb-up':
        return DADI_JUMP;
      case 'fall':
      case 'climb-fall':
        return DADI_FALL;
      case 'hurt':
        return DADI_HURT;
      case 'ski':
        return DADI_SKI_STRAIGHT;
      case 'ski-left':
        return DADI_SKI_LEFT;
      case 'ski-right':
        return DADI_SKI_RIGHT;
      case 'sprint':
        return Math.floor(timeMs / 75) % 2 === 0 ? DADI_SPRINT_1 : DADI_SPRINT_2;
      case 'stumble':
        return DADI_STUMBLE;
    }
  }

  switch (state) {
    case 'idle':
      return Math.floor(timeMs / 420) % 2 === 0 ? FRAME_IDLE_A : FRAME_IDLE_B;
    case 'run': {
      const idx = Math.floor(timeMs / 95) % 4;
      if (idx === 0) return FRAME_RUN_1;
      if (idx === 1 || idx === 3) return FRAME_RUN_2;
      return FRAME_RUN_3;
    }
    case 'jump':
      return FRAME_JUMP;
    case 'fall':
      return FRAME_FALL;
    case 'hurt':
      return FRAME_HURT;
    case 'ski':
      return FRAME_SKI_STRAIGHT;
    case 'ski-left':
      return FRAME_SKI_LEFT;
    case 'ski-right':
      return FRAME_SKI_RIGHT;
    case 'climb-up':
      return FRAME_CLIMB_UP;
    case 'climb-fall':
      return FRAME_CLIMB_FALL;
    case 'sprint':
      return Math.floor(timeMs / 75) % 2 === 0 ? FRAME_SPRINT_1 : FRAME_SPRINT_2;
    case 'stumble':
      return FRAME_STUMBLE;
  }
}

/**
 * Renders the pixel-art Garhwali Dida (or Dadi) mascot onto any 2D canvas.
 * Coordinate (x, y) is the top-left corner of the sprite bounding box.
 */
export function drawDida(ctx: CanvasRenderingContext2D, options: DrawDidaOptions): void {
  const {
    x,
    y,
    pixelSize = 2,
    state,
    timeMs,
    flipX = false,
    flashWhite = false,
    character = 'dida',
  } = options;

  const activePalette = character === 'dadi' ? DADI_PALETTE : PALETTE;
  const frame = selectFrame(state, timeMs, character);
  const startX = Math.round(x);
  const startY = Math.round(y);

  for (let row = 0; row < frame.length; row++) {
    const line = frame[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch === '.') continue;
      const color = flashWhite ? '#FFF6E5' : activePalette[ch];
      if (!color) continue;

      const drawCol = flipX ? DIDA_GRID_WIDTH - 1 - col : col;
      ctx.fillStyle = color;
      ctx.fillRect(
        startX + drawCol * pixelSize,
        startY + row * pixelSize,
        pixelSize,
        pixelSize,
      );
    }
  }
}
