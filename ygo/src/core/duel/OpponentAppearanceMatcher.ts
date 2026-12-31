import { FIELD_THEMES } from '../field/FieldThemes';
import { GRAVE_KITS } from '../renderer/GraveKits';
import { parseYdk } from '../deck/DeckEditorModel';
import { matchDeckPilotCatalog } from './strategy/PilotCatalog';
import { premiumMateRule } from '../renderer/SourcePremiumMate';
import mateCatalog from '../../../assets/mates/catalog.json' with { type: 'json' };
import protectorPacket from '../../../assets/protectors/materials.json' with { type: 'json' };

export interface OpponentAppearanceRequest {
  deckText?: string;
  pilotId?: string;
  hintText?: string;
  rng?: () => number;
}

export interface ResolvedOpponentAppearance {
  field: string;
  grave: string;
  mate: number;
  stand: number;
  protector: number;
  matchedPilotId: string | null;
  matchedRule: string | null;
  randomized: {
    field: boolean;
    grave: boolean;
    mate: boolean;
    stand: boolean;
    protector: boolean;
  };
}

interface ArchetypeAppearanceRule {
  fields?: readonly string[];
  graves?: readonly string[];
  mates?: readonly number[];
  stands?: readonly number[];
  protectors?: readonly number[];
}

interface KeywordAppearanceRule extends ArchetypeAppearanceRule {
  id: string;
  pattern: RegExp;
}

const VALID_FIELDS = new Set(FIELD_THEMES.map(item => item.id));
const VALID_GRAVES = new Set(GRAVE_KITS.map(item => item.id));
const VALID_MATES = new Set(
  mateCatalog.mates
    .filter(item => item.available && (!premiumMateRule(item.id) || premiumMateRule(item.id)!.baseId === item.id))
    .map(item => item.id),
);
const VALID_STANDS = new Set(mateCatalog.stands.filter(item => item.available).map(item => item.id));
const VALID_PROTECTORS = new Set(protectorPacket.items.map(item => item.id));

// Pair Mat_0XX -> Grave_0XX and Mat_0XX -> AvatarStand_0XX_far automatically so matched or random fields stay cohesive.
const FIELD_TO_GRAVE = new Map<string, string>();
for (const kit of GRAVE_KITS) {
  const num = kit.id.match(/^Grave_([a-z]?\d+)$/)?.[1];
  if (!num) continue;
  const matId = num === 'c001' ? 'Mat_001' : `Mat_${num}`;
  if (VALID_FIELDS.has(matId)) FIELD_TO_GRAVE.set(matId, kit.id);
}

const FIELD_TO_STAND = new Map<string, number>();
for (const stand of mateCatalog.stands) {
  if (!stand.available) continue;
  const num = stand.prefabs?.far?.match(/^AvatarStand_(\d+)_far$/)?.[1];
  if (!num) continue;
  const matId = `Mat_${num}`;
  if (VALID_FIELDS.has(matId)) FIELD_TO_STAND.set(matId, stand.id);
}

const EXCLUDED_RANDOM_FIELDS = new Set(['Mat_001', 'Mat_002', 'Mat_801', 'Mat_802', 'Mat_046', 'Mat_050', 'Mat_502']);
const RANDOM_FIELDS = FIELD_THEMES.map(item => item.id).filter(id => !EXCLUDED_RANDOM_FIELDS.has(id));

const EXCLUDED_RANDOM_GRAVES = new Set(['Grave_002', 'Grave_c001', 'Grave_046', 'Grave_050', 'Grave_502']);
const RANDOM_GRAVES = GRAVE_KITS
  .filter(item => !EXCLUDED_RANDOM_GRAVES.has(item.id) && !/^Grave_\d+$/.test(item.name))
  .map(item => item.id);

const RANDOM_MATES = mateCatalog.mates
  .filter(item =>
    item.available
    && item.id !== 1000001
    && !(item.id >= 1002001 && item.id <= 1002999)
    && !/^\d+$/.test(item.name.trim())
    && !/coming\s*soon/i.test(item.name)
    && (!premiumMateRule(item.id) || premiumMateRule(item.id)!.baseId === item.id),
  )
  .map(item => item.id);

const RANDOM_STANDS = mateCatalog.stands
  .filter(item =>
    item.available
    && item.id !== 1110001
    && item.id !== 1110003
    && item.id !== 1110040
    && item.id !== 1112004
    && item.id !== 1115001
    && !/^\d+$/.test(item.name.trim()),
  )
  .map(item => item.id);

const EXCLUDED_RANDOM_PROTECTORS = new Set([1070001, 1075004, 1075005]);
const RANDOM_PROTECTORS = protectorPacket.items
  .filter(item => !EXCLUDED_RANDOM_PROTECTORS.has(item.id) && !/^\d+$/.test(item.name.trim()))
  .map(item => item.id);

const PILOT_APPEARANCE_RULES: Readonly<Record<string, ArchetypeAppearanceRule>> = {
  albaz: {
    fields: ['Mat_042'],
    graves: ['Grave_042'],
    mates: [1003006],
    stands: [1110036],
    protectors: [1070066, 1070115, 1072009, 1075006, 1075007],
  },
  altergeist: {
    fields: ['Mat_018', 'Mat_017'],
    mates: [1001006, 1000038],
    protectors: [1070003, 1070020],
  },
  ancientgear: {
    fields: ['Mat_004'],
    graves: ['Grave_004'],
    mates: [1000008, 1000014],
    stands: [1110004],
    protectors: [1070007],
  },
  apophis: {
    fields: ['Mat_011', 'Mat_020'],
    mates: [1001032],
    protectors: [1070141, 1070031],
  },
  blackwing: {
    fields: ['Mat_009', 'Mat_049'],
    stands: [1111047, 1110009],
    protectors: [1070018, 1070005],
  },
  bls: {
    fields: ['Mat_020', 'Mat_008'],
    mates: [1003001, 1000002],
    stands: [1110018, 1112001],
    protectors: [1070055, 1070054],
  },
  blueeyes: {
    fields: ['Mat_028'],
    graves: ['Grave_028'],
    mates: [1000024],
    stands: [1110025],
    protectors: [1070070, 1070105, 1070060],
  },
  blueeyesmaxdragon: {
    fields: ['Mat_028'],
    graves: ['Grave_028'],
    mates: [1000033, 1000024],
    stands: [1110025],
    protectors: [1070009, 1070070],
  },
  borrel: {
    fields: ['Mat_018', 'Mat_049'],
    mates: [1000005],
    stands: [1111080, 1110017],
    protectors: [1070121],
  },
  brave: {
    fields: ['Mat_030', 'Mat_029'],
    protectors: [1070019, 1070014],
  },
  busterblader: {
    fields: ['Mat_008', 'Mat_014'],
    graves: ['Grave_u026', 'Grave_008'],
    protectors: [1070004, 1070005],
  },
  centurion: {
    fields: ['Mat_049', 'Mat_008'],
    graves: ['Grave_u042'],
    stands: [1110041, 1112001],
    protectors: [1070083],
  },
  chainburn: {
    fields: ['Mat_005', 'Mat_017'],
    graves: ['Grave_u016', 'Grave_u019'],
    mates: [1000012, 1001009],
    protectors: [1070135],
  },
  codetalker: {
    fields: ['Mat_018', 'Mat_049'],
    mates: [1001006, 1001021],
    stands: [1110017, 1110041],
    protectors: [1070125, 1070063, 1070020],
  },
  crystalbeast: {
    fields: ['Mat_024'],
    graves: ['Grave_024'],
    mates: [1001029],
    stands: [1110022],
    protectors: [1070016, 1070017],
  },
  cyberdark: {
    fields: ['Mat_018', 'Mat_022'],
    mates: [1000006],
    stands: [1111024, 1110017],
    protectors: [1070018, 1070004],
  },
  cyberdragon: {
    fields: ['Mat_018', 'Mat_049'],
    mates: [1000006],
    stands: [1111024, 1110017],
    protectors: [1070017, 1070004],
  },
  darkmagician: {
    fields: ['Mat_020', 'Mat_003'],
    graves: ['Grave_u002', 'Grave_020'],
    mates: [1000003],
    stands: [1110018, 1111054],
    protectors: [1070086, 1070152, 1070059],
  },
  ddd: {
    fields: ['Mat_022'],
    graves: ['Grave_022'],
    mates: [1001010],
    stands: [1110020],
    protectors: [1070146, 1070018],
  },
  dogmatika: {
    fields: ['Mat_021'],
    graves: ['Grave_021'],
    mates: [1003006],
    stands: [1110019],
    protectors: [1070102, 1070115],
  },
  dracotail: {
    fields: ['Mat_003', 'Mat_027'],
    graves: ['Grave_u026', 'Grave_003'],
    stands: [1111071],
    protectors: [1070139],
  },
  dragonmaid: {
    fields: ['Mat_016', 'Mat_029'],
    graves: ['Grave_u026', 'Grave_029'],
    mates: [1000020],
    stands: [1110026, 1110014],
    protectors: [1070012, 1070131],
  },
  dragun: {
    fields: ['Mat_020', 'Mat_022'],
    graves: ['Grave_u002', 'Grave_020'],
    mates: [1000003],
    protectors: [1070098],
  },
  dragunity: {
    fields: ['Mat_014', 'Mat_008'],
    graves: ['Grave_u026', 'Grave_014'],
    stands: [1111041, 1110012],
    protectors: [1070166, 1070014],
  },
  egyptiangods: {
    fields: ['Mat_011', 'Mat_020'],
    graves: ['Grave_011', 'Grave_020'],
    mates: [1001012, 1000003],
    stands: [1110011, 1110018],
    protectors: [1070068, 1070031],
  },
  exosister: {
    fields: ['Mat_021', 'Mat_027'],
    graves: ['Grave_021'],
    stands: [1110019, 1111032],
    protectors: [1070037, 1070167],
  },
  fiendsmithpile: {
    fields: ['Mat_022', 'Mat_041'],
    graves: ['Grave_022', 'Grave_041'],
    mates: [1003004],
    stands: [1110020, 1111048],
    protectors: [1070103],
  },
  galaxy: {
    fields: ['Mat_026', 'Mat_027'],
    stands: [1111048, 1110024],
    protectors: [1070088, 1072002],
  },
  gravekeeper: {
    fields: ['Mat_011', 'Mat_020'],
    graves: ['Grave_011', 'Grave_020'],
    mates: [1001032],
    protectors: [1070018, 1070031],
  },
  grenmaju: {
    fields: ['Mat_005', 'Mat_041'],
    graves: ['Grave_u005', 'Grave_041'],
    mates: [1000012],
    protectors: [1070135, 1070013],
  },
  hero: {
    fields: ['Mat_009'],
    graves: ['Grave_009'],
    mates: [1000007, 1000032],
    stands: [1111012, 1111013, 1111014, 1111015, 1110009],
    protectors: [1070155, 1070161, 1070043],
  },
  horus: {
    fields: ['Mat_011', 'Mat_020'],
    graves: ['Grave_011', 'Grave_020'],
    mates: [1001032],
    stands: [1110011, 1110018],
    protectors: [1070080],
  },
  ignister: {
    fields: ['Mat_018', 'Mat_049'],
    mates: [1001006, 1001021],
    stands: [1110017, 1110041],
    protectors: [1070063, 1070020],
  },
  kashtira: {
    fields: ['Mat_025'],
    graves: ['Grave_025'],
    mates: [1000034],
    stands: [1110023],
    protectors: [1070057],
  },
  labrynth: {
    fields: ['Mat_039'],
    graves: ['Grave_039'],
    mates: [1000027, 1000035, 1000009],
    stands: [1110037],
    protectors: [1070025, 1070133, 1070134],
  },
  lightsworn: {
    fields: ['Mat_027', 'Mat_021'],
    graves: ['Grave_027', 'Grave_u021'],
    mates: [1001031],
    stands: [1110021, 1111048],
    protectors: [1070017, 1071037],
  },
  livetwin: {
    fields: ['Mat_038'],
    graves: ['Grave_038'],
    mates: [1003005, 1000038],
    stands: [1111072, 1110033],
    protectors: [1070058, 1070065, 1070157, 1072005],
  },
  madolche: {
    fields: ['Mat_016'],
    graves: ['Grave_016'],
    mates: [1001011, 1000030],
    stands: [1111045, 1110014],
    protectors: [1070129, 1070016],
  },
  maliss: {
    fields: ['Mat_018', 'Mat_049'],
    mates: [1000038, 1000039, 1001021],
    stands: [1110017, 1110041],
    protectors: [1070122, 1072007],
  },
  marincess: {
    fields: ['Mat_015'],
    graves: ['Grave_015'],
    mates: [1000028],
    stands: [1110013, 1111050],
    protectors: [1070015, 1070020],
  },
  mathmech: {
    fields: ['Mat_018', 'Mat_049'],
    mates: [1001006, 1001021],
    stands: [1110017, 1110041],
    protectors: [1070125, 1070020],
  },
  memento: {
    fields: ['Mat_041', 'Mat_017'],
    graves: ['Grave_041', 'Grave_u022'],
    mates: [1000016],
    stands: [1110035],
    protectors: [1070018, 1071032],
  },
  mikanko: {
    fields: ['Mat_029', 'Mat_007'],
    mates: [1000013, 1001036],
    stands: [1110026, 1110007],
    protectors: [1070056, 1070137],
  },
  millenniumexodia: {
    fields: ['Mat_020', 'Mat_011'],
    graves: ['Grave_020', 'Grave_011'],
    mates: [1001012, 1003001],
    stands: [1111057, 1110018],
    protectors: [1070031, 1070130],
  },
  mitsurugi: {
    fields: ['Mat_007', 'Mat_030'],
    stands: [1110007, 1110027],
    protectors: [1070127],
  },
  nekroz: {
    fields: ['Mat_010'],
    graves: ['Grave_010'],
    mates: [1000019],
    stands: [1111025, 1110010],
    protectors: [1070010, 1070015],
  },
  oddeyes: {
    fields: ['Mat_027', 'Mat_024'],
    graves: ['Grave_u037'],
    protectors: [1070079, 1070045],
  },
  orcust: {
    fields: ['Mat_006'],
    graves: ['Grave_006'],
    mates: [1000037, 1001020],
    stands: [1111007, 1110006],
    protectors: [1071021, 1071002, 1072006],
  },
  phantasm: {
    fields: ['Mat_015'],
    graves: ['Grave_015'],
    mates: [1000028],
    stands: [1111056, 1110013],
    protectors: [1070015],
  },
  predaplant: {
    fields: ['Mat_035', 'Mat_030'],
    graves: ['Grave_u009'],
    protectors: [1070004],
  },
  purrely: {
    fields: ['Mat_051', 'Mat_029'],
    graves: ['Grave_051', 'Grave_u050'],
    mates: [1000030],
    stands: [1110042, 1110026],
    protectors: [1070011, 1070017],
  },
  qliphort: {
    fields: ['Mat_006', 'Mat_004'],
    mates: [1001004],
    stands: [1110006],
    protectors: [1070100, 1070045],
  },
  raidraptor: {
    fields: ['Mat_009', 'Mat_049'],
    stands: [1111047, 1111032],
    protectors: [1070120, 1070006],
  },
  rda: {
    fields: ['Mat_005', 'Mat_008'],
    mates: [1001034],
    stands: [1111062, 1110005],
    protectors: [1070077, 1070005],
  },
  redeyes: {
    fields: ['Mat_005', 'Mat_022', 'Mat_020'],
    graves: ['Grave_u026', 'Grave_020'],
    protectors: [1070107, 1070098],
  },
  rikka: {
    fields: ['Mat_029', 'Mat_051'],
    graves: ['Grave_u046', 'Grave_029'],
    stands: [1111038, 1110026],
    protectors: [1071023],
  },
  runick: {
    fields: ['Mat_010', 'Mat_003'],
    stands: [1110010, 1111054],
    protectors: [1070024],
  },
  ryzeal: {
    fields: ['Mat_049', 'Mat_005'],
    mates: [1001028, 1000026],
    stands: [1111032, 1110041],
    protectors: [1070124],
  },
  sacredbeasts: {
    fields: ['Mat_022', 'Mat_041'],
    graves: ['Grave_u027', 'Grave_022'],
    stands: [1110020, 1111047],
    protectors: [1070018, 1070004],
  },
  salamangreat: {
    fields: ['Mat_005', 'Mat_018'],
    mates: [1000011],
    stands: [1111051, 1110005],
    protectors: [1070062, 1070013],
  },
  shiningsarcophagus: {
    fields: ['Mat_020'],
    graves: ['Grave_u002', 'Grave_020'],
    mates: [1001012, 1003001, 1001011],
    stands: [1110018],
    protectors: [1070031, 1070071],
  },
  skystriker: {
    fields: ['Mat_040'],
    graves: ['Grave_040'],
    mates: [1003003],
    stands: [1110034],
    protectors: [1070101, 1070138, 1072001, 1072003, 1075002],
  },
  skystrikerboss: {
    fields: ['Mat_040'],
    graves: ['Grave_040'],
    mates: [1003003],
    stands: [1110034],
    protectors: [1072003, 1070138, 1070101, 1072001],
  },
  snakeeye: {
    fields: ['Mat_036'],
    graves: ['Grave_036'],
    mates: [1000035, 1001028],
    stands: [1110031],
    protectors: [1070069, 1070087, 1070132],
  },
  speedroid: {
    fields: ['Mat_049', 'Mat_504'],
    stands: [1111052, 1110041],
    protectors: [1070123, 1070014],
  },
  superheavysamurai: {
    fields: ['Mat_007', 'Mat_030'],
    mates: [1000015],
    stands: [1111003, 1110007],
    protectors: [1070016],
  },
  swordsoul: {
    fields: ['Mat_014'],
    graves: ['Grave_014'],
    mates: [1003002, 1003006],
    stands: [1110012],
    protectors: [1070076, 1071025],
  },
  synchron: {
    fields: ['Mat_049', 'Mat_504'],
    graves: ['Grave_u028', 'Grave_049'],
    mates: [1001014],
    stands: [1110041],
    protectors: [1070095, 1070096, 1070158],
  },
  tearlaments: {
    fields: ['Mat_015'],
    graves: ['Grave_015'],
    mates: [1000028, 1000034],
    stands: [1110013, 1111050],
    protectors: [1070036, 1070074, 1070110],
  },
  tenpai: {
    fields: ['Mat_005', 'Mat_030'],
    graves: ['Grave_005', 'Grave_u026'],
    mates: [1001028],
    stands: [1111051, 1110027],
    protectors: [1070013, 1070005],
  },
  tg: {
    fields: ['Mat_049', 'Mat_504'],
    graves: ['Grave_u010'],
    stands: [1110041],
    protectors: [1070005],
  },
  thunderdragon: {
    fields: ['Mat_027', 'Mat_024'],
    stands: [1111022, 1110021],
    protectors: [1070061, 1070004],
  },
  timethief: {
    fields: ['Mat_009', 'Mat_049'],
    graves: ['Grave_u025', 'Grave_009'],
    protectors: [1070006, 1070018],
  },
  toadallyawesome: {
    fields: ['Mat_015'],
    graves: ['Grave_015'],
    mates: [1000023],
    stands: [1110013, 1111050],
    protectors: [1070015],
  },
  toon: {
    fields: ['Mat_016', 'Mat_017'],
    mates: [1001011, 1001012],
    protectors: [1070108, 1070011],
  },
  traptrix: {
    fields: ['Mat_035'],
    graves: ['Grave_035', 'Grave_u001', 'Grave_u006'],
    mates: [1001025, 1000013],
    stands: [1110030],
    protectors: [1070051, 1070085, 1070111],
  },
  trickstar: {
    fields: ['Mat_051', 'Mat_029'],
    graves: ['Grave_051', 'Grave_u046'],
    protectors: [1070017, 1070020],
  },
  utopia: {
    fields: ['Mat_026', 'Mat_027'],
    stands: [1111009, 1111032],
    protectors: [1070140, 1070006],
  },
  voicelessvoice: {
    fields: ['Mat_027', 'Mat_021'],
    mates: [1000002],
    stands: [1111039, 1110021],
    protectors: [1070017, 1070011],
  },
  whiteforest: {
    fields: ['Mat_031'],
    graves: ['Grave_031'],
    mates: [1000035],
    stands: [1111043, 1110028],
    protectors: [1070087, 1070132, 1070017],
  },
  witchcraft: {
    fields: ['Mat_003'],
    graves: ['Grave_003'],
    stands: [1110002, 1111054],
    protectors: [1070049],
  },
  yosenju: {
    fields: ['Mat_007', 'Mat_030'],
    mates: [1000017],
    stands: [1111003, 1110007],
    protectors: [1070014],
  },
  yubel: {
    fields: ['Mat_022', 'Mat_041'],
    graves: ['Grave_u027', 'Grave_022'],
    stands: [1110020, 1111047],
    protectors: [1070082],
  },
  yugiboss: {
    fields: ['Mat_020'],
    graves: ['Grave_u002', 'Grave_020'],
    mates: [1001012, 1003001, 1001011],
    stands: [1110018],
    protectors: [1070031, 1070071, 1070059],
  },
  yummy: {
    fields: ['Mat_051', 'Mat_016'],
    graves: ['Grave_u053', 'Grave_051'],
    mates: [1000042],
    stands: [1111068],
    protectors: [1072008],
  },
  zefra: {
    fields: ['Mat_027', 'Mat_024'],
    graves: ['Grave_u037'],
    protectors: [1070045, 1070100],
  },
  zoodiac: {
    fields: ['Mat_007', 'Mat_008'],
    stands: [1111003, 1111032],
    protectors: [1070006, 1070016],
  },
};

const KEYWORD_APPEARANCE_RULES: readonly KeywordAppearanceRule[] = [
  { id: 'k9', pattern: /\bk9\b|刑侦|天狼/i, fields: ['Mat_048'], graves: ['Grave_048'], stands: [1110039], protectors: [1070151] },
  { id: 'ghostrick', pattern: /鬼计|ghostrick/i, fields: ['Mat_017'], graves: ['Grave_017'], mates: [1000018], stands: [1110015], protectors: [1070022, 1071014] },
  { id: 'tribrigade', pattern: /铁兽|tri-?brigade/i, fields: ['Mat_014', 'Mat_008'], mates: [1003002], protectors: [1070028] },
  { id: 'eldlich', pattern: /黄金国|黄金卿|eldlich/i, fields: ['Mat_022', 'Mat_041'], mates: [1001024], protectors: [1070142, 1071027] },
  { id: 'spright', pattern: /卫星闪灵|雷灵|spright/i, fields: ['Mat_049', 'Mat_018'], mates: [1000026], protectors: [1070034, 1070153] },
  { id: 'unchained', pattern: /破械|unchained/i, fields: ['Mat_022'], mates: [1000027], protectors: [1070018] },
  { id: 'invoked', pattern: /召唤师|阿莱|invoked/i, fields: ['Mat_003'], mates: [1000036], stands: [1111066], protectors: [1070090] },
  { id: 'fireking', pattern: /炎王|fire\s*king/i, fields: ['Mat_005'], graves: ['Grave_u036'], mates: [1001028], protectors: [1071035, 1070062] },
  { id: 'dinosaur', pattern: /恐龙|失落世界|dino/i, fields: ['Mat_034'], graves: ['Grave_034'], mates: [1000029, 1000043], stands: [1110032] },
  { id: 'danger', pattern: /未界域|danger!/i, fields: ['Mat_012'], graves: ['Grave_012'], mates: [1001013], stands: [1110008], protectors: [1071005] },
  { id: 'worldlegacy', pattern: /星杯|机界骑士|星遗物|world\s*(?:chalice|legacy)|mekk-?knight/i, fields: ['Mat_006'], graves: ['Grave_006'], mates: [1000010], stands: [1111007], protectors: [1070002, 1070032, 1071020] },
  { id: 'myutant', pattern: /突异变种|myutant/i, fields: ['Mat_019'], graves: ['Grave_019'], stands: [1110016], protectors: [1071018] },
  { id: 'ursarctic', pattern: /北斗天熊|ursarctic/i, fields: ['Mat_026'], graves: ['Grave_026'], stands: [1110024] },
  { id: 'suship', pattern: /军贯|suship/i, fields: ['Mat_007'], mates: [1001017], stands: [1111040] },
  { id: 'sixsamurai', pattern: /六武众|six\s*samurai/i, fields: ['Mat_007'], stands: [1111003], protectors: [1071004, 1071016] },
  { id: 'shaddoll', pattern: /影依|shaddoll/i, fields: ['Mat_006', 'Mat_041'], protectors: [1070073] },
  { id: 'punk', pattern: /\bp\.?u\.?n\.?k\.?\b|朋克/i, fields: ['Mat_007', 'Mat_049'], protectors: [1070038] },
  { id: 'lunalight', pattern: /月光|lunalight/i, fields: ['Mat_009', 'Mat_029'], protectors: [1070143] },
  { id: 'gladiator', pattern: /剑斗兽|gladiator\s*beast/i, fields: ['Mat_008'], graves: ['Grave_008'], stands: [1112001], protectors: [1070119] },
  { id: 'skullservant', pattern: /白骨|skull\s*servant|wight/i, fields: ['Mat_041'], graves: ['Grave_041'], mates: [1000016], protectors: [1071032] },
  { id: 'icebarrier', pattern: /冰结界|ice\s*barrier/i, fields: ['Mat_010'], graves: ['Grave_010'], mates: [1000019], stands: [1110010], protectors: [1070010] },
  { id: 'scareclaw', pattern: /恐惧爪|scareclaw/i, fields: ['Mat_025', 'Mat_030'], mates: [1000034] },
  { id: 'mermail', pattern: /海皇|水精鳞|mermail|atlantean/i, fields: ['Mat_015'], graves: ['Grave_015'], protectors: [1071011, 1071036] },
  { id: 'darkworld', pattern: /暗黑界|dark\s*world/i, fields: ['Mat_022'], graves: ['Grave_022'], protectors: [1070052] },
  { id: 'vanquishsoul', pattern: /征服斗魂|vanquish\s*soul/i, fields: ['Mat_008', 'Mat_049'], protectors: [1070064] },
  { id: 'rescueace', pattern: /救援王牌|rescue-?ace/i, fields: ['Mat_049', 'Mat_005'], mates: [1001028], protectors: [1070013] },
  { id: 'dinomorphia', pattern: /恐啡肽|dinomorphia/i, fields: ['Mat_049', 'Mat_034'], protectors: [1070023] },
];

function pickOne<T>(items: readonly T[], rng: () => number): T {
  const value = rng();
  const clamped = Number.isFinite(value) ? Math.min(0.999999999, Math.max(0, value)) : 0;
  return items[Math.floor(clamped * items.length)]!;
}

function pickValid<T>(candidates: readonly T[] | undefined, validSet: ReadonlySet<T>, rng: () => number): T | undefined {
  if (!candidates?.length) return undefined;
  const filtered = candidates.filter(item => validSet.has(item));
  return filtered.length ? pickOne(filtered, rng) : undefined;
}

export function resolveOpponentAppearance(request: OpponentAppearanceRequest = {}): ResolvedOpponentAppearance {
  const rng = request.rng ?? Math.random;
  let matchedPilotId: string | null = null;
  if (request.pilotId && request.pilotId !== 'auto' && request.pilotId !== 'default') {
    matchedPilotId = request.pilotId;
  } else if (request.deckText?.trim()) {
    try {
      const parsed = parseYdk(request.deckText);
      const match = matchDeckPilotCatalog(parsed);
      if (match.matchedId) matchedPilotId = match.matchedId;
    } catch {
      /* Invalid/partial YDK falls through to hint or random pool. */
    }
  }

  let matchedRule: string | null = null;
  let rule: ArchetypeAppearanceRule | undefined;
  if (matchedPilotId && PILOT_APPEARANCE_RULES[matchedPilotId]) {
    matchedRule = matchedPilotId;
    rule = PILOT_APPEARANCE_RULES[matchedPilotId];
  } else if (request.hintText?.trim()) {
    const keywordHit = KEYWORD_APPEARANCE_RULES.find(item => item.pattern.test(request.hintText!));
    if (keywordHit) {
      matchedRule = keywordHit.id;
      rule = keywordHit;
    }
  }

  const matchedField = pickValid(rule?.fields, VALID_FIELDS, rng);
  const field = matchedField ?? pickOne(RANDOM_FIELDS, rng);

  const matchedGrave = pickValid(rule?.graves, VALID_GRAVES, rng);
  const pairedGrave = FIELD_TO_GRAVE.get(field);
  const grave = matchedGrave ?? (pairedGrave && VALID_GRAVES.has(pairedGrave) ? pairedGrave : pickOne(RANDOM_GRAVES, rng));

  const matchedMate = pickValid(rule?.mates, VALID_MATES, rng);
  const mate = matchedMate ?? pickOne(RANDOM_MATES, rng);

  const matchedStand = pickValid(rule?.stands, VALID_STANDS, rng);
  const pairedStand = FIELD_TO_STAND.get(field);
  const stand = matchedStand ?? (pairedStand && VALID_STANDS.has(pairedStand) ? pairedStand : pickOne(RANDOM_STANDS, rng));

  const matchedProtector = pickValid(rule?.protectors, VALID_PROTECTORS, rng);
  const protector = matchedProtector ?? pickOne(RANDOM_PROTECTORS, rng);

  return {
    field,
    grave,
    mate,
    stand,
    protector,
    matchedPilotId,
    matchedRule,
    randomized: {
      field: !matchedField,
      grave: !matchedGrave && !pairedGrave,
      mate: !matchedMate,
      stand: !matchedStand && !pairedStand,
      protector: !matchedProtector,
    },
  };
}

export function mateModelPrefab(id: number): string | undefined {
  return mateCatalog.mates.find(item => item.available && item.id === id)?.prefabs?.model;
}

export function standPrefab(id: number, side: 0 | 1) {
  return mateCatalog.stands.find(item => item.available && item.id === id)?.prefabs?.[side === 0 ? 'near' : 'far'];
}
export function standFarPrefab(id: number): string | undefined {
  return mateCatalog.stands.find(item => item.available && item.id === id)?.prefabs?.far;
}
