import { artworkDeck } from './SharedArtwork.ts';

export interface PilotDeck {
  readonly main: readonly number[];
  readonly extra: readonly number[];
}

export type PilotTier = 'primary' | 'engine';
type CardWeight = readonly [code: number, weight: number];
type DeckFeatures = Readonly<Partial<Record<keyof PilotDeck, readonly CardWeight[]>>>;
type CardRequirement = readonly [code: number, copies: number];
type DeckCombination = Readonly<Partial<Record<keyof PilotDeck, readonly CardRequirement[]>>> & {
  readonly bonus: number;
};

export interface PilotMetadata {
  readonly id: string;
  readonly displayName: string;
  readonly aliases: readonly string[];
  readonly tier: PilotTier;
  readonly minScore: number;
  /** Minimum distinct registered card hits required to prevent single-card splashes. Defaults to 2. */
  readonly minDistinct?: number;
  /** Optional identity-card gate: at least one listed card must be present in the specified section. */
  readonly requireAny?: Readonly<Partial<Record<keyof PilotDeck, readonly number[]>>>;
  readonly acceptsProgramId?: boolean;
  readonly anchors: DeckFeatures;
  readonly supports: DeckFeatures;
  readonly combination?: DeckCombination;
}

export interface DeckPilotMatchOptions {
  forcePilotId?: string;
}

export interface DeckPilotCandidate {
  id: string;
  score: number;
  tier: PilotTier;
  hits: number;
  eligible: boolean;
}

export type DeckPilotConfidence = 'high' | 'medium' | 'low' | 'none';

export interface DeckPilotCatalogMatchResult {
  entry: PilotMetadata | null;
  matchedId: string | null;
  score: number;
  confidence: DeckPilotConfidence;
  reason: string;
  candidates: DeckPilotCandidate[];
}

function weights(weight: number, cards: readonly (number | CardWeight)[]): CardWeight[] {
  return cards.map(card => typeof card === 'number' ? [card, weight] : card);
}

/** Anchors count up to three copies. Supports count distinct cards only.
 * Weights are for archetype cards in their registered section. Extra Deck
 * payoffs can distinguish the focal strategy in a deck with several engines.
 * Pure metadata only — no pilot modules are imported here so UI code stays lightweight. */
const BUILTIN_PILOT_CATALOG: readonly PilotMetadata[] = [
  {
    id: 'albaz', displayName: '烙印／阿不思 · Branded / Albaz',
    aliases: ['branded', '烙印', '阿不思'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [68468459, 44362883, 62962630]) },
    supports: { main: weights(1, [36637374, 36577931, 18973184, 82738008, 45883110, 95515789, 30271097]), extra: weights(2, [44146295, 70534340, 87746184, 38811586, 92892239]) },
  },
  {
    id: 'altergeist', displayName: '幻变骚灵 · Altergeist',
    aliases: ['幻变骚灵', '骚灵'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [25533642, 53143898, 42790071]) },
    supports: { main: weights(1, [53936268, 35146019, 27541563, 89538537, 52927340, 59185998]), extra: weights(2, [1508649, 76685519]) },
  },
  {
    id: 'ancientgear', displayName: '古代的机械 · Ancient Gear',
    aliases: ['古代机械'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [64603182, 17663375, 4064925, 32762201]) },
    supports: { main: weights(1, [91098230, 27483935, 70147689, 44052074, 64061284, 53541822, 37694547]), extra: weights(2, [51788412, 12652643, 87182127, 10547580, 37663536]) },
  },
  {
    id: 'apophis', displayName: '阿匹卜 · Apophis',
    aliases: ['阿匹卜', '阿波菲斯', '陷阱怪兽'], tier: 'primary', minScore: 11,
    anchors: { main: weights(4, [69299029, 97522863, 95561146, 85888377]) },
    supports: { main: weights(1, [60411677, 29762407, 23626223, 59576447, 34926568]), extra: weights(2, [97800311]) },
  },
  {
    id: 'blackwing', displayName: '黑羽 · Blackwing',
    aliases: ['blackwings', '黑羽', 'bf'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [91351370, 49003716, 2009101, 81105204, 71187462, 70465810]) },
    supports: { main: weights(1, [81470373, 7602800, 8571567, 34976176, 14785765]), extra: weights(2, [9012916, 69031175, 73218989, 10602628, 54082269]) },
  },
  {
    id: 'bls', displayName: '混沌战士 · Black Luster Soldier',
    aliases: ['black luster soldier', '混沌战士'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [40089744, 70551291, 54484652, 45948430, 38590361]) },
    supports: { main: weights(1, [72989439, 6628343, 32013448, 14094090, 79234734, 5405694, 50354944, 34130561, 2106266]), extra: weights(2, [49202162, 15989522, 72064891]) },
  },
  {
    id: 'blueeyes', displayName: '青眼 · Blue-Eyes',
    aliases: ['blue eyes white dragon', 'bewd', '青眼', '青眼白龙'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [89631139, 8240199, 38517737, 17947697]) },
    supports: { main: weights(1, [48800175, 71039903, 30576089, 45467446, 6853254, 80326401, 66961194]), extra: weights(2, [59822133, 40908371, 11443677, 89604813, 42097666]) },
  },
  {
    id: 'blueeyesmaxdragon', displayName: '青眼混沌极龙 · Blue-Eyes Chaos MAX Dragon',
    aliases: ['chaos max', 'blue eyes chaos max dragon', '青眼混沌极龙', '混沌极龙', '仪式青眼'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[55410871, 10], [20654247, 10]]) },
    supports: { main: weights(1, [[21082832, 3], [46052429, 2], 89631139, 38517737, 48800175]) },
  },
  {
    id: 'borrel', displayName: '枪管／弹丸 · Borrel / Rokket',
    aliases: ['rokket', '枪管', '弹丸'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [68464358, 25554552, 31443476]) },
    supports: { main: weights(1, [67127799, 67748760, 36668118, 38129297, 98937206, 53481938, 89875646]), extra: weights(2, [98630720, 3957130, 84464389, 66452432, 85289965, 90011273, 27548199]) },
  },
  {
    id: 'brave', displayName: '勇者 · Adventure Token',
    aliases: ['adventure', 'adventurer', 'adventure token', '勇者'], tier: 'engine', minScore: 14,
    anchors: { main: weights(8, [[3285551, 10], 30680659, [31374201, 3], [81344070, 3], [55349375, 3]]) },
    supports: { main: weights(1, [[39568067, 3], [2563463, 2], [38745520, 2], [93031067, 2]]), extra: weights(2, [67647362, 94253655, 85969517, 18832779]) },
  },
  {
    id: 'busterblader', displayName: '破坏剑士 · Buster Blader',
    aliases: ['破坏剑', '破坏剑士', '破坏之剑士'], tier: 'primary', minScore: 12, minDistinct: 3,
    anchors: { main: weights(4, [49823708, 78193831, 3428069, [76218313, 2], 33280639]) },
    supports: { main: weights(1, [2602411, 41940225, 6390406, 32104431, 38601126, 78348934, 15155568]), extra: weights(2, [[86240887, 18], [11790356, 5], 47158777]) },
  },
  {
    id: 'centurion', displayName: '百夫长骑士 · Centur-Ion',
    aliases: ['centurion knights', '百夫长', '百夫长骑士'], tier: 'primary', minScore: 10,
    anchors: { main: weights(4, [15005145, 42493140, 41371602, 77765207]) },
    supports: { main: weights(1, [97698279, 92907248, 40155014, 96030710]), extra: weights(2, [15982593, 71858682, 8841431]) },
  },
  {
    id: 'chainburn', displayName: '连锁烧 · Chain Burn',
    aliases: ['连锁烧', '连锁削血'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [91623717, 18252559, 27053506, 24068492, 67316075, 40633297, 33015627, 7733560]) },
    supports: { main: weights(1, [36468556, 62279055, 39526584, 50470982, 67443336]) },
  },
  {
    id: 'codetalker', displayName: '码语者 · Code Talker',
    aliases: ['码语者'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[30114823, 5], 2347477, [60018643, 7], [7403341, 6]]) },
    supports: { main: weights(1, [37119142, 77189532, 75130221, 34010534, 33750856, 86607583]), extra: weights(2, [[45462149, 6], 58036229, [46947713, 4], 61245672, 53413628, 86066372, 74665150]) },
  },
  {
    id: 'crystalbeast', displayName: '宝玉兽 · Crystal Beast',
    aliases: ['crystal beasts', '宝玉兽'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [7093411, 36795102, [10938846, 5], [9334391, 5], [63945693, 5]]) },
    supports: { main: weights(1, [79856792, 12877076, 3574681, 95326659, 5611760, 11155484, 87259933]), extra: weights(2, [37440988, 84544192]) },
  },
  {
    id: 'cyberdark', displayName: '电子暗黑 · Cyberdark',
    aliases: ['电子暗黑'], tier: 'primary', minScore: 16,
    anchors: { main: weights(6, [5370235, 45078193, 82562802, 64753988]), extra: weights(5, [37542782, 40418351, 18967507]) },
    supports: { main: weights(1, [56100345, 77625948, 3019642, 19715246, 37630732]) },
  },
  {
    id: 'cyberdragon', displayName: '电子龙 · Cyber Dragon',
    aliases: ['cyber dragons', 'cydra', '电子龙'], tier: 'primary', minScore: 14,
    anchors: { main: weights(4, [23893227, [70095154, 3], 56364287]) },
    supports: { main: weights(1, [60600126, 1142880, 59281922, 37630732, 82428674, 55704856]), extra: weights(2, [58069384, 10443957, 84058253, 87116928, 74157028, 1546123, 46724542]) },
  },
  {
    id: 'darkmagician', displayName: '黑魔术师 · Dark Magician',
    aliases: ['dm', '黑魔术师', '黑魔导'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[46986414, 2], 7084129, 47222536, 48680970]) },
    supports: { main: weights(1, [23020408, 97631303, 12266229, 95477924, 30603688]), extra: weights(2, [[41721210, 5], [50237654, 5], [71384012, 4], [96471335, 4]]) },
  },
  {
    id: 'ddd', displayName: 'DDD · D/D/D',
    aliases: ['d/d/d', '异次元恶魔'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [20715411, 11609969, 28406301, 42382265, 46372010]) },
    supports: { main: weights(1, [5997110, 46796664, 67322708, 72291412, 32665564]), extra: weights(2, [71398055, 11852093, 74583607, 70576413, 44852429, 46593546, 79559912, 32232538, 9024198, 30998403]) },
  },
  {
    id: 'dogmatika', displayName: '教导 · Dogmatika',
    aliases: ['教导', '教导仪式', '白教'], tier: 'engine', minScore: 14,
    anchors: { main: weights(4, [[60303688, 3], 35569555, 51522296, [82956214, 3]]) },
    supports: { main: weights(1, [1984618, 69680031, 60921537, 31002402, 95679145]), extra: weights(2, [53971455, 41373230]) },
  },
  {
    id: 'dracotail', displayName: '龙尾 · Dracotail',
    aliases: ['龙尾', '龙之尾'], tier: 'primary', minScore: 11,
    anchors: { main: weights(4, [1498449, 75003700, 32548318, 70871153, 6153210, 7375867]) },
    supports: { main: weights(1, [44482554, 5431722, 69932023, 80208225, 84477320]), extra: weights(2, [33760966, 79755671]) },
  },
  {
    id: 'dragonmaid', displayName: '半龙女仆 · Dragonmaid',
    aliases: ['dragon maids', '半龙女仆', '龙女仆'], tier: 'primary', minScore: 18,
    anchors: { main: weights(8, [88453933, 32600024, 16960120, 78231355]), extra: weights(8, [48658295, 24799107, 41232647]) },
    supports: { main: weights(1, [15848542, 40110009, 12163590, 42055234, 57416183]) },
  },
  {
    id: 'dragun', displayName: '真红眼龙骑士 · Red-Eyes Dark Dragoon',
    aliases: ['dragoon', 'red eyes dark dragoon', 'red eyes dragun', '真红眼龙骑士', '红爹'], tier: 'engine', minScore: 19,
    anchors: { main: weights(6, [6172122, 11827244, [22283204, 4], [74677422, 2]]), extra: weights(16, [37818794]) },
    supports: { main: weights(1, [2501624, 1784686, 46986414]), extra: weights(2, [[59400890, 25], [53466722, 10], [10817524, 7], 70369116, 17749468]) },
  },
  {
    id: 'dragunity', displayName: '龙骑兵团 · Dragunity',
    aliases: ['龙骑兵团', '龙骑兵'], tier: 'primary', minScore: 11,
    anchors: { main: weights(4, [28183605, 59755122, 26577155, 92868896, 89172051]) },
    supports: { main: weights(1, [62265044, 29253591, 876330, 60004971, 25845518]), extra: weights(2, [21249921, 34116027, 11969228, 48891960, 88234821]) },
  },
  {
    id: 'egyptiangods', displayName: '三幻神 · Egyptian Gods',
    aliases: ['egyptian god', '三幻神', '翼神龙', '天空龙', '巨神兵'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[10000010, 6], [10000020, 8], 10000000, [78665705, 7], [11587414, 7], [59094601, 15]]), extra: weights(4, [42166000]) },
    supports: { main: weights(1, [10000080, 10000090, 15771991, 41044418, 74875003, 4059313, 79387392, 77432167, 79868386, 42469671, 32247099]) },
  },
  {
    id: 'exosister', displayName: '驱魔姐妹 · Exosister',
    aliases: ['exosisters', '驱魔姐妹', '救祓少女'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [37343995, 77913594, 16474916, 43863925]) },
    supports: { main: weights(1, [77891946, 79858629, 5352328, 197042]), extra: weights(2, [42741437, 59242457, 78135071, 41524885, 5530780]) },
  },
  {
    id: 'fiendsmithpile', displayName: '刻魔均 · Fiendsmith Pile',
    aliases: ['fiendsmith', 'fiendsmith engine', '刻魔', '刻魔均'], tier: 'engine', minScore: 14,
    anchors: { main: weights(4, [[60764609, 3], [98567237, 3], [28803166, 3]]) },
    supports: { main: weights(1, [99989863, 97651498]), extra: weights(2, [[2463794, 3], 82135803, 49867899, 46640168, 32991300]) },
    // Lacrima and Caesar distinguish the Rank 6 line in the Fiendsmith-led Evil Twin build.
    combination: {
      main: [[60764609, 3], [98567237, 2], [54257392, 3]],
      extra: [[46640168, 1], [79559912, 1], [9205573, 2]],
      bonus: 24,
    },
  },
  {
    id: 'galaxy', displayName: '银河眼 · Galaxy-Eyes',
    aliases: ['galaxy eyes photon dragon', '银河眼', '光子'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [62968263, 93717133, 45710945, 47051709]) },
    supports: { main: weights(1, [18294799, 8038143, 73478096]), extra: weights(2, [[31801517, 4], [88177324, 4], [48348921, 4], 2530830, 39030163, 44698398, 85747929, 28346136, 68396121]) },
  },
  {
    id: 'gravekeeper', displayName: "守墓 · Gravekeeper's",
    aliases: ['gravekeepers', '守墓', '守墓者'], tier: 'primary', minScore: 11,
    anchors: { main: weights(4, [17393207, 47355498, 24317029, 58657303, 93023479]) },
    supports: { main: weights(1, [37561138, 90434657, 30213599, 21663205, 70000776, 72405967]), extra: weights(2, [[79206925, 4]]) },
  },
  {
    id: 'grenmaju', displayName: '红莲魔兽 · Gren Maju',
    aliases: ['gren maju thunder boarder', '红莲魔兽', '除外红莲'], tier: 'primary', minScore: 18,
    anchors: { main: weights(12, [36584821]) },
    supports: { main: weights(5, [63845230, 71197066, 15397015, 30241314, 81674782]) },
  },
  {
    id: 'hero', displayName: '英雄 · HERO',
    aliases: ['hero reference', 'elemental hero', '英雄', '元素英雄'], tier: 'primary', minScore: 12,
    acceptsProgramId: true,
    anchors: { main: weights(4, [40044918, 18094166, 21143940, 27780618, 50720316, 30875635, 13256226]) },
    supports: { main: weights(1, [8949584, 22865492, 9411399, 16605586, 80170678, 10186633]), extra: weights(2, [58481572, 58004362, 22908820, 90050480, 93347961, 19324993]) },
  },
  {
    id: 'horus', displayName: '荷鲁斯 · Horus',
    aliases: ['荷鲁斯', '荷鲁斯之黑炎龙', 'horus the black flame dragon'], tier: 'engine', minScore: 15,
    anchors: { main: weights(3, [[84941194, 5], [16528181, 5], 11335209, 47330808, 74725513, [99307040, 4], [11224103, 7], [48229808, 7]]) },
    supports: { main: weights(2, [26984177]), extra: weights(2, [[63767246, 12], [8165596, 11], 73082255, [30741334, 3], 28400508, 64182380]) },
  },
  {
    id: 'ignister', displayName: '火灵天星 · @Ignister',
    aliases: ['@ignister', '火灵天星'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [15808381, 16020923, 88413677, 42429678, 82257671, [30118811, 3], [3723262, 2]]) },
    supports: { main: weights(1, [66192538, 6552971, 79015062]), extra: weights(2, [97383507, 74567889, [39138610, 4], 11738489, 5088741]) },
  },
  {
    id: 'kashtira', displayName: '俱舍怒威族 · Kashtira',
    aliases: ['kash', '俱舍', '俱舍怒威族'], tier: 'primary', minScore: 12,
    anchors: { main: weights(5, [34447918, 31149212]), extra: weights(5, [48626373, 73542331]) },
    supports: { main: weights(1, [68304193, 32909498, 69540484, 71832012, 78534861, 33925864]) },
  },
  {
    id: 'labrynth', displayName: '拉比林斯 · Labrynth',
    aliases: ['labyrinth', '白银城', '拉比林斯'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [1225009, 92714517, 5380979, 81497285]) },
    supports: { main: weights(1, [37629703, 74018812, 73602965, 2347656, 75730490, 53417695]) },
  },
  {
    id: 'lightsworn', displayName: '光道 · Lightsworn',
    aliases: ['lightsworn shaddoldinosour', '光道'], tier: 'primary', minScore: 12, minDistinct: 3,
    anchors: { main: weights(4, [[94886282, 3], [59481082, 3], [96576187, 3], [57774843, 6], [691925, 5], [77558536, 2]]) },
    supports: { main: weights(1, [58996430, 73176465, 95503687, 59019082, 19959563]), extra: weights(2, [30100551, 18843291, [4779823, 4], [46186135, 4]]) },
  },
  {
    id: 'livetwin', displayName: '直播双子 · Live☆Twin',
    aliases: ['live☆twin', 'evil twin', '直播双子', '邪恶双子'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [36326160, 54257392, 73810864, 37582948]) },
    supports: { main: weights(1, [82699999, 61976639]), extra: weights(2, [9205573, 36609518, 93672138, 6636319]) },
  },
  {
    id: 'madolche', displayName: '魔偶甜点 · Madolche',
    aliases: ['魔偶甜点'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [77848740, 11868731, 34680482, 91350799]) },
    supports: { main: weights(1, [74641045, 52404456, 60470713, 71348837, 14001430]), extra: weights(2, [44311445, 37164373, 20343502, 96150936, 38745241, 49689480]) },
  },
  {
    id: 'maliss', displayName: '码丽丝 · Maliss',
    aliases: ['maliss ocg', 'maliss reference', '码丽丝', '码莉丝'], tier: 'primary', minScore: 10,
    acceptsProgramId: true,
    anchors: { main: weights(4, [32061192, 69272449, 96676583, 20938824, 68337209]) },
    supports: { main: weights(1, [94722358, 20726052, 57111661, 93453053]), extra: weights(2, [68059897, 95454996, 21848500]) },
  },
  {
    id: 'marincess', displayName: '海晶少女 · Marincess',
    aliases: ['海晶少女'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [91953000, 99885917, 21057444, 36492575]) },
    supports: { main: weights(1, [28174796, 91027843, 57329501, 52945066, 57541158]), extra: weights(2, [47910940, 5524387, 20934852, 79130389, 43735670, 84546257, 30691817, 67712104]) },
  },
  {
    id: 'mathmech', displayName: '斩机 · Mathmech',
    aliases: ['mathmechs', '斩机'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [80965043, 16360142, 52354896, 89743495, 27182739, [36521307, 3], 17946349, 53577438]) },
    supports: { main: weights(1, [41410651, [14025912, 3], [87804365, 5]]), extra: weights(2, [42632209, 15248594, [85692042, 6], [88021907, 6]]) },
  },
  {
    id: 'memento', displayName: '莫忘 · Memento',
    aliases: ['mementotlan', '莫忘'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [81677154, 80722024, 66518509, 54550967, 18165869]) },
    supports: { main: weights(1, [17943271, 50042011, 52918032, 54207171, 23288411]), extra: weights(2, [14529511, 19181420]) },
  },
  {
    id: 'mikanko', displayName: '御巫 · Mikanko',
    aliases: ['御巫', '大御巫'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [81260679, 43527730, 6327734, 18377261, 54862960]) },
    supports: { main: weights(1, [57736667, 80044027, 84550369, 79912449, 44649322, 16310544]), extra: weights(2, [57566760]) },
  },
  {
    id: 'millenniumexodia', displayName: '千年艾克佐迪亚 · Millennium Exodia',
    aliases: ['exodia', '千年艾克佐迪亚', '艾克佐迪亚'], tier: 'primary', minScore: 12,
    requireAny: { main: [37613663, 33396948, 402416], extra: [83257450] },
    anchors: { main: weights(4, [38775407, 74169516, 1164211, 37613663]) },
    supports: { main: weights(1, [7902349, 44519536, 70903634, 8124921, 33396948, 54475145, 63017368, 402416]), extra: weights(2, [83257450]) },
  },
  {
    id: 'mitsurugi', displayName: '巳剑 · Mitsurugi',
    aliases: ['巳剑', '巳劍'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [13332685, 19899073, 40543231, 81560239, 45171524]) },
    supports: { main: weights(1, [55397172, 18176525, 82782870, 76948970, 49721684, 76725398, 17954937]) },
  },
  {
    id: 'nekroz', displayName: '影灵衣 · Nekroz',
    aliases: ['影灵衣', '影霊衣'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [99185129, 26674724, 52068432, 51124303, 14735698]) },
    supports: { main: weights(1, [89463537, 90307777, 87003671, 51618973, 50596425, 97211663]) },
  },
  {
    id: 'oddeyes', displayName: '异色眼 · Odd-Eyes',
    aliases: ['odd eyes pendulum dragon', '异色眼'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [40318957, [14513273, 5], 14105623, 75787708, 16306932]) },
    supports: { main: weights(1, [69610326, 41908872, 76794549, 96227613, 82190203, 16178681, 82224646, 27813661]), extra: weights(2, [53262004, 16691074, 30095833]) },
  },
  {
    id: 'orcust', displayName: '自奏圣乐 · Orcust',
    aliases: ['orcusts', '自奏', '自奏圣乐'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[57835716, 3], [4055337, 3], [69811710, 3], 90351981]) },
    supports: { main: weights(1, [21441617, 703897, 93920420, 26845680]), extra: weights(2, [[30741503, 5], 93854893, 76145142, 48835607, 74820316]) },
  },
  {
    id: 'phantasm', displayName: '幻煌龙 · Phantasm Spiral',
    aliases: ['phantasm spiral', 'phantasm spiral dragon', '幻煌', '幻煌龙'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [2819435, 34302287, 61397885, 56649609]) },
    supports: { main: weights(1, [1197847, 75702749, 19089195, 81823360]) },
  },
  {
    id: 'predaplant', displayName: '捕食植物 · Predaplant',
    aliases: ['捕食植物'], tier: 'primary', minScore: 12, minDistinct: 3,
    anchors: { main: weights(4, [[35272499, 2], 44932065, 44994712, 89176044]) },
    supports: { main: weights(1, [61677004, 18595008, 89181134, 44536921, 8148322]), extra: weights(2, [66309175, 25586143, 69946549, 79864860, 39915560, 66787942]) },
  },
  {
    id: 'purrely', displayName: '纯爱妖精 · Purrely',
    aliases: ['纯爱妖精', '纯爱'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [25550531, 79933029, 56700100, 29599813, 82105704]) },
    supports: { main: weights(1, [21347668, 55584558, 82983267, 20212491]), extra: weights(2, [83827392, 52645235, 24434049, 62592805, 98049934]) },
  },
  {
    id: 'qliphort', displayName: '机壳 · Qliphort',
    aliases: ['qli', '机壳', '机壳卡组'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [65518099, 37991342, 91907707, 13073850, 17639150]) },
    supports: { main: weights(1, [79816536, 51194046, 90885155, 27279764, 87588741]), extra: weights(2, [22423493]) },
  },
  {
    id: 'raidraptor', displayName: '急袭猛禽 · Raidraptor',
    aliases: ['raidraptors', '急袭猛禽'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [83236601, 87321742, 25191307, 99707692]) },
    supports: { main: weights(1, [96345188, 52159691, 64049553, 58988903, 38044854, 13927359, 31314549, 46589034]), extra: weights(2, [71222868, 86221741, 23603403, 96157835, 28781003, 73347079, 36429703, 8617563, 79985120]) },
  },
  {
    id: 'rda', displayName: '红莲魔龙 · Red Dragon Archfiend',
    aliases: ['red dragon archfiend', 'resonator', '红莲魔龙', '共鸣者'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [62991792, 98396890, 25784595, 98173209]) },
    supports: { main: weights(1, [34761841, 19434243, 83445539, 23008320]), extra: weights(2, [70902743, 87451661, 66141736, 99585850, 9753964, 80666118, 67809530, 30698243]) },
  },
  {
    id: 'redeyes', displayName: '真红眼 · Red-Eyes',
    aliases: ['red eyes black dragon', '真红眼', '真红眼黑龙'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[74677422, 6], [93969023, 8], 80870883, 89812483, 83711531, 66574418]) },
    supports: { main: weights(1, [88264978, 27657173, 55343236, 92353449, 6172122, 94661166, 91152455]), extra: weights(2, [[44405066, 5], 21140872, 17242022]) },
  },
  {
    id: 'rikka', displayName: '六花 · Rikka',
    aliases: ['六花'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [71002019, 132308, 71734607, 69164989, 76869711]) },
    supports: { main: weights(1, [68941332, 33491462]), extra: weights(2, [33779875, 3828844]) },
  },
  {
    id: 'runick', displayName: '神碑 · Runick',
    aliases: ['神碑', '神碑之泉'], tier: 'primary', minScore: 14,
    anchors: { main: weights(4, [92107604, 31562086, [68957034, 1], [30430448, 1], [94445733, 1]]) },
    supports: { main: weights(1, [67835547, 66712905, 20618850, 93229151]), extra: weights(2, [55990317, 28373620, 92385016, 47219274, 74659582]) },
  },
  {
    id: 'ryzeal', displayName: '雷火沸动 · Ryzeal',
    aliases: ['雷火沸动', '雷火'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [8633261, 34022970, 35844557, 72238166]) },
    supports: { main: weights(1, [60394026, 6798031]), extra: weights(2, [34909328, 7511613, 45852939]) },
  },
  {
    id: 'sacredbeasts', displayName: '三幻魔 · Sacred Beasts',
    aliases: ['sacred beast', '三幻魔'], tier: 'primary', minScore: 12,
    requireAny: { main: [59138498, 50251045, 96345184, 22734799, 23856331, 89753095, 65861210, 50147815], extra: [7894706] },
    anchors: { main: weights(4, [59138498, 50251045, 96345184, 38776201, 1259915]) },
    supports: { main: weights(1, [22734799, 23856331, 89753095, 65861210, 50147815]), extra: weights(2, [7894706]) },
  },
  {
    id: 'salamangreat', displayName: '转生炎兽 · Salamangreat',
    aliases: ['salad', '转生炎兽'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [26889158, 52277807, 94620082, 52155219]) },
    supports: { main: weights(1, [56003780, 20618081, 51339637, 14934922, 1295111]), extra: weights(2, [87871125, 14812471, 87327776, 41463181]) },
  },
  {
    id: 'shiningsarcophagus', displayName: '光之黄金柜 · Shining Sarcophagus',
    aliases: ['光之黄金柜'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[79791878, 7], [78679226, 7], 92110878, 2333466, 2501624]) },
    supports: { main: weights(1, [65726770, 39321065, 32270212, 5786513, 342673, 53008933, 38505587]) },
    // A full Future Silence package supplies Sarcophagus access in the Primite hybrid.
    combination: { main: [[79791878, 1], [78679226, 3]], bonus: 10 },
  },
  {
    id: 'skystriker', displayName: '闪刀姬 · Sky Striker',
    aliases: ['sky strikers', '闪刀姬', '闪刀'], tier: 'primary', minScore: 12,
    anchors: { main: weights(5, [26077387, 37351133]), extra: weights(5, [90673288, 8491308]) },
    supports: { main: weights(1, [63166095, 98338152, 52340444, 99550630, 25955749, 24010609, 97616504, 50005218]),
      extra: weights(2, [63288573, 63013339]) },
  },
  {
    id: 'skystrikerboss', displayName: '情报闪刀姬 Boss · Sky Striker Intel Boss',
    aliases: ['skystriker boss', 'sky striker boss', '情报闪刀', '情报闪刀姬', '闪刀boss', '闪刀姬boss'],
    tier: 'primary', minScore: 16,
    requireAny: { extra: [76072561] },
    anchors: { main: weights(5, [63166095, 26077387, 9726840, 34433770, 98338152]) },
    supports: {
      main: weights(2, [37351133, 51227866, 24010609, 25733157, 99550630, 25955749, 70368879]),
      extra: weights(4, [76072561, 25072579, 63288573, 90673288, 8491308, 63013339, 98462037]),
    },
    combination: { extra: [[76072561, 1], [63288573, 1]], bonus: 35 },
  },
  {
    id: 'snakeeye', displayName: '蛇眼 · Snake-Eye',
    aliases: ['snake eyes', '蛇眼', '蛇眼炎龙'], tier: 'primary', minScore: 11,
    anchors: { main: weights(4, [9674034, 90241276, 45663742, 48452496]) },
    supports: { main: weights(1, [89023486, 26700718, 53639887, 12058741, 24081957]) },
  },
  {
    id: 'speedroid', displayName: '疾行机人 · Speedroid',
    aliases: ['speedroids', '疾行机人', '高速疾行机人'], tier: 'primary', minScore: 12, minDistinct: 3,
    anchors: { main: weights(4, [[81275020, 2], [53932291, 2], 16725505, 85482105, 29114773]) },
    supports: { main: weights(1, [2254222, 53054833, 59640711, 96945958, 96708940]), extra: weights(2, [84343351, 86154370, 59765225, 10732060, 23361526, 86943389, 72813401, 21516908, 5772618]) },
  },
  {
    id: 'superheavysamurai', displayName: '超重武者 · Superheavy Samurai',
    aliases: ['shs', '超重武者', '超重'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [83334932, 82112494, 34496660, 90361010]) },
    supports: { main: weights(1, [19510093, 78391364, 56727340, 14624296, 95500396]), extra: weights(2, [33918636, 64193046, 76471944]) },
  },
  {
    id: 'swordsoul', displayName: '相剑 · Swordsoul',
    aliases: ['sword soul tenyi', '相剑', '天威相剑'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [20001443, 56495147, 93490856, 56465981]) },
    supports: { main: weights(1, [55273560, 14821890, 93850690]), extra: weights(2, [69248256, 96633955, 47710198]) },
  },
  {
    id: 'synchron', displayName: '同调士 · Synchron',
    aliases: ['synchrons', '同调士', '废品同调士'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[37799519, 6], 97682931, 63977008, 96363153]) },
    supports: { main: weights(1, [77202120, 9742784, 63184227, 37750912]), extra: weights(2, [37675907, [77075360, 7], 64880894, 44508094, 30983281, 60800381]) },
  },
  {
    id: 'tearlaments', displayName: '珠泪哀歌族 · Tearlaments',
    aliases: ['tear', '珠泪', '珠泪哀歌族'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [572850, 73956664, 37961969, 74078255]) },
    supports: { main: weights(1, [4928565, 77103950, 6767771, 74920585, 1329620]), extra: weights(2, [92731385, 84330567, 28226490]) },
  },
  {
    id: 'tenpai', displayName: '天杯龙 · Tenpai Dragon',
    aliases: ['tenpai dragon', '天杯', '天杯龙'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [39931513, 91810826, 65326118, 23657016]) },
    supports: { main: weights(1, [30336082, 66730191]), extra: weights(2, [82570174, 18969888]) },
  },
  {
    id: 'tg', displayName: '科技属 · T.G.',
    aliases: ['t.g.', 'tech genus', '科技属'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [11234702, 77392987, 94350039, 28189908]) },
    supports: { main: weights(1, [74627016, 54573517, 2339825, 30348744]), extra: weights(2, [95973569, 68989420, 99937842, 32480825, 97836203, 24943456, 50750868, 51447164, 62560742]) },
  },
  {
    id: 'thunderdragon', displayName: '雷龙 · Thunder Dragon',
    aliases: ['thunder dragons', '雷龙'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [31786629, 29596581, 83107873, 56713174, 20318029]) },
    supports: { main: weights(1, [95238394, 5206415, 55591586]), extra: weights(2, [15291624, 41685633]) },
  },
  {
    id: 'timethief', displayName: '时间潜行者 · Time Thief',
    aliases: ['time thieves', '时间潜行者', '时潜'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [19891131, 56308388, 82496097, 64730881]) },
    supports: { main: weights(1, [74578720, 76587747, 10877309, 18678554, 81670445]), extra: weights(2, [55285840, 59208943, 91135480]) },
  },
  {
    id: 'toadallyawesome', displayName: '饼蛙 · Toadally Awesome',
    aliases: ['toad', 'frog', '饼蛙', '餅蛙', '青蛙'], tier: 'primary', minScore: 12,
    requireAny: { main: [9126351, 46239604, 1357146, 21565445, 17080584, 7150545, 55697723] },
    anchors: { main: weights(4, [[9126351, 2], 46239604, [1357146, 3], [21565445, 2], [17080584, 2], [7150545, 2], [55697723, 2]]), extra: weights(4, [[90809975, 7]]) },
    supports: { main: weights(1, [98414735, 1154611, 61496006, 74311226, 22446869]), extra: weights(2, [[440556, 2], [37649320, 2], 61307542, 33113958]) },
  },
  {
    id: 'toon', displayName: '卡通 · Toon',
    aliases: ['toons', '卡通'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[7293697, 5], 91500017, 89997728, 53094821]) },
    supports: { main: weights(1, [45536531, 72921536, 53183600, 21296502, 64116319, 5832914]), extra: weights(2, [71808988]) },
  },
  {
    id: 'traptrix', displayName: '虫惑魔 · Traptrix',
    aliases: ['虫惑魔'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [45803070, 91812341, 49027020, 74577599, 82738277]) },
    supports: { main: weights(1, [12801833, 75416738, 29401950, 69599136, 29616929, 31548215]), extra: weights(2, [1688285, 6511113, 48183890, 73639099, 59071624, 952523]) },
  },
  {
    id: 'trickstar', displayName: '淘气仙星 · Trickstar',
    aliases: ['trickstars', '淘气仙星', '淘气仙星烧'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [61283655, 35199656, 21076084]) },
    supports: { main: weights(1, [35371948, 98700941, 98169343, 22159429, 1410324]), extra: weights(2, [32448765, 14365823, 41302052, 64804137]) },
  },
  {
    id: 'utopia', displayName: '希望皇 霍普 · Utopia',
    aliases: ['onoma utopia', '希望皇', '霍普', '拟声'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [62880279, 9491461, 23720856, 35886170, 6595475]) },
    supports: { main: weights(1, [59724555, 55088578, 96004535, 62006866, 12908094, 4647954, 8512558]), extra: weights(2, [41522092, 88917691, 84013237, 86532744, 95134948, 31123642, 86331741, 76504386]) },
  },
  {
    id: 'voicelessvoice', displayName: '肃声 · Voiceless Voice',
    aliases: ['vv', '肃声'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [25801745, 51296484, 10774240, 98477480]) },
    supports: { main: weights(1, [88284599, 52472775, 39114494, 86310763]) },
  },
  {
    id: 'whiteforest', displayName: '白森林 · White Forest',
    aliases: ['white woods', '白森林'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[98385955, 6], [61980241, 6], 25592142, 24779554]) },
    supports: { main: weights(1, [38648860, 4398189, 99289828, 3496543, 93723936, 62995268]), extra: weights(2, [14307929, 77313225, 41924516]) },
  },
  {
    id: 'witchcraft', displayName: '魔女术 · Witchcrafter',
    aliases: ['witchcrafter', '魔女术', '魔女工艺'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [21744288, 95245544, 57916305, 83301414]) },
    supports: { main: weights(1, [21522601, 84523092, 64756282, 59851535, 83289866, 70226289, 94553671]), extra: weights(2, [9603252]) },
  },
  {
    id: 'yosenju', displayName: '妖仙兽 · Yosenju',
    aliases: ['妖仙兽', '妖仙獣'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [65247798, 92246806, 28630501, 85970321]) },
    supports: { main: weights(1, [54903668, 58981727]) },
  },
  {
    id: 'yubel', displayName: '尤贝尔 · Yubel',
    aliases: ['尤贝尔', '游贝尔'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [78371393, 90829280, 62318994, 93729896]) },
    supports: { main: weights(1, [4779091, 24215921, 65261141, 81034083]), extra: weights(2, [80453041, 47172959]) },
  },
  {
    id: 'yugiboss', displayName: '武藤游戏（表）Boss · Yugi Boss',
    aliases: ['yugi boss', 'little yugi', '表游戏boss', '小表boss', '小表', '重坑小表', '命运黄金柜'],
    tier: 'primary', minScore: 16,
    requireAny: { main: [62279055, 59016454] },
    anchors: { main: weights(5, [79791878, 2501624, 92110878, 78679226, 2333466]) },
    supports: {
      main: weights(2, [65726770, 39321065, 5786513, 59016454, 62279055, 41420027, 22283204, 27157727]),
      extra: weights(3, [59400890, 37818794, 85059922]),
    },
    combination: { main: [[79791878, 2], [62279055, 1]], bonus: 30 },
  },
  {
    id: 'yummy', displayName: '味美喵 · Yummy',
    aliases: ['yummies', '味美喵'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [[10966439, 6], [31425736, 6], [4215180, 6], [68810435, 6]]) },
    supports: { main: weights(1, [29369059, 66975205]), extra: weights(2, [[30581601, 4], 93192592, 67098897, 31603289]) },
  },
  {
    id: 'zefra', displayName: '神数 · Zefra',
    aliases: ['sephira', '神数'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [29432356, 58990362, 74580251, 32354768]) },
    supports: { main: weights(1, [21495657, 96223501, 57777714, 35561352, 96073342, 20773176]) },
  },
  {
    id: 'zoodiac', displayName: '十二兽 · Zoodiac',
    aliases: ['zoo', '十二兽'], tier: 'primary', minScore: 12,
    anchors: { main: weights(4, [78872731, 77150143, 31755044, 46060017]) },
    supports: { main: weights(1, [73881652]), extra: weights(2, [41375811, 11510448, 85115440, 48905153, 74393852]) },
  },
];


const livePilotCatalog: PilotMetadata[] = [...BUILTIN_PILOT_CATALOG];
export const PILOT_CATALOG: readonly PilotMetadata[] = livePilotCatalog;

let pilotCatalogVersion = 0;
const pilotCatalogListeners = new Set<() => void>();

function normalizedName(name: string): string {
  return name.toLowerCase().replace(/[\s\p{Pd}]+/gu, '');
}

function buildRegistryByName(entries: readonly PilotMetadata[]): Map<string, PilotMetadata> {
  return new Map(
    entries.flatMap(entry => [entry.id, ...entry.aliases].map(name => [normalizedName(name), entry] as const)),
  );
}

let registryByName = buildRegistryByName(livePilotCatalog);

export function getPilotCatalogVersion(): number {
  return pilotCatalogVersion;
}

export function onPilotCatalogChange(listener: () => void): () => void {
  pilotCatalogListeners.add(listener);
  return () => {
    pilotCatalogListeners.delete(listener);
  };
}

/** Hot-swap the active Pilot metadata catalog in place so UI dropdowns and deck matchers pick up remote strategies immediately. */
export function applyHotPilotCatalog(entries: readonly PilotMetadata[]): boolean {
  if (!Array.isArray(entries) || entries.length === 0) return false;
  const valid: PilotMetadata[] = [];
  const seen = new Set<string>();
  for (const item of entries) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      seen.has(item.id) ||
      typeof item.displayName !== 'string' ||
      !Array.isArray(item.aliases) ||
      (item.tier !== 'primary' && item.tier !== 'engine') ||
      typeof item.minScore !== 'number' ||
      !item.anchors ||
      !item.supports
    ) {
      return false;
    }
    seen.add(item.id);
    valid.push(item);
  }
  livePilotCatalog.splice(0, livePilotCatalog.length, ...valid);
  registryByName = buildRegistryByName(livePilotCatalog);
  pilotCatalogVersion++;
  for (const listener of pilotCatalogListeners) {
    try { listener(); } catch { /* ignore listener errors */ }
  }
  return true;
}

export function resetHotPilotCatalog(): void {
  livePilotCatalog.splice(0, livePilotCatalog.length, ...BUILTIN_PILOT_CATALOG);
  registryByName = buildRegistryByName(livePilotCatalog);
  pilotCatalogVersion++;
  for (const listener of pilotCatalogListeners) {
    try { listener(); } catch { /* ignore listener errors */ }
  }
}

function countCards(cards: readonly number[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const code of cards) counts.set(code, (counts.get(code) ?? 0) + 1);
  return counts;
}

function scoreEntry(entry: PilotMetadata, counts: Record<keyof PilotDeck, Map<number, number>>) {
  let anchorScore = 0;
  let supportScore = 0;
  let hits = 0;
  for (const section of ['main', 'extra'] as const) {
    for (const [code, weight] of entry.anchors[section] ?? []) {
      const copies = counts[section].get(code) ?? 0;
      if (copies === 0) continue;
      anchorScore += weight * Math.min(copies, 3);
      hits++;
    }
    for (const [code, weight] of entry.supports[section] ?? []) {
      if (!counts[section].has(code)) continue;
      supportScore += weight;
      hits++;
    }
  }
  const combination = entry.combination;
  if (combination &&
    (combination.main ?? []).every(([code, copies]) => (counts.main.get(code) ?? 0) >= copies) &&
    (combination.extra ?? []).every(([code, copies]) => (counts.extra.get(code) ?? 0) >= copies)) {
    supportScore += combination.bonus;
  }
  // An engine has to show stronger evidence than a similarly represented main theme.
  const score = Math.floor((anchorScore + supportScore) * (entry.tier === 'engine' ? 0.8 : 1));
  const minDistinct = entry.minDistinct ?? 2;
  const hasRequired = !entry.requireAny ||
    (entry.requireAny.main ?? []).some(code => counts.main.has(code)) ||
    (entry.requireAny.extra ?? []).some(code => counts.extra.has(code));
  const eligible = anchorScore > 0 && hits >= minDistinct && hasRequired && score >= entry.minScore;
  return {
    entry,
    eligible,
    candidate: { id: entry.id, score, tier: entry.tier, hits, eligible },
  };
}

function resolveConfidence(
  selected: ReturnType<typeof scoreEntry> | undefined,
  ranked: ReturnType<typeof scoreEntry>[],
  forced: boolean,
  ritualOverride: boolean,
): DeckPilotConfidence {
  if (forced) return 'high';
  if (!selected) return 'none';
  const headroom = selected.candidate.score - selected.entry.minScore;
  if (ritualOverride) return headroom >= 4 ? 'high' : 'medium';
  const runnerUp = ranked.find(match => match.entry !== selected.entry && match.eligible);
  const margin = runnerUp ? selected.candidate.score - runnerUp.candidate.score : Infinity;
  if (headroom >= 8 && margin >= 8) return 'high';
  if (headroom >= 3 && margin >= 3) return 'medium';
  return 'low';
}

export function matchDeckPilotCatalog(deck: PilotDeck, options?: DeckPilotMatchOptions): DeckPilotCatalogMatchResult {
  let forced: PilotMetadata | undefined;
  if (options?.forcePilotId !== undefined) {
    forced = registryByName.get(normalizedName(options.forcePilotId));
    if (!forced) throw new Error(`Unknown forcePilotId: ${JSON.stringify(options.forcePilotId)}`);
  }

  const normalized = artworkDeck(deck);
  const counts = { main: countCards(normalized.main), extra: countCards(normalized.extra) };
  const ranked = PILOT_CATALOG.map(entry => scoreEntry(entry, counts)).sort((a, b) =>
    b.candidate.score - a.candidate.score ||
    Number(a.entry.tier === 'engine') - Number(b.entry.tier === 'engine') ||
    b.candidate.hits - a.candidate.hits,
  );
  const candidates = ranked.filter(match => match.candidate.hits > 0).slice(0, 5).map(match => match.candidate);

  let selected = ranked.find(match => match.eligible);
  let reason = 'No pilot met its minimum score with an anchor hit';
  let ritualOverride = false;
  if (forced) {
    selected = ranked.find(match => match.entry === forced);
    reason = `Forced pilot: ${forced.id}`;
  } else if (selected) {
    reason = `Highest eligible score: ${selected.entry.id}`;
    if (selected.entry.id === 'blueeyes') {
      const ritual = ranked.find(match => match.entry.id === 'blueeyesmaxdragon' && match.eligible);
      if (ritual) {
        selected = ritual;
        ritualOverride = true;
        reason = 'Blue-Eyes ritual signature';
      }
    }
  }

  return {
    entry: selected?.entry ?? null,
    matchedId: selected?.entry.id ?? null,
    score: selected?.candidate.score ?? 0,
    confidence: resolveConfidence(selected, ranked, Boolean(forced), ritualOverride),
    reason,
    candidates,
  };
}

export function findPilotCatalogEntry(name: string): PilotMetadata | undefined {
  return registryByName.get(normalizedName(name));
}
