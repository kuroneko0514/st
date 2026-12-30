export type BgmCategory = 'standard' | 'theme' | 'event';

export interface BgmSetEntry {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly category: BgmCategory;
  readonly tracks: readonly string[];
  readonly stageLabels: readonly string[];
  readonly fieldIds?: readonly number[];
}

const stdTracks = (index: number): readonly string[] => {
  const num = String(index).padStart(2, '0');
  return [`BGM_DUEL_NORMAL_${num}`, `BGM_DUEL_KEYCARD_${num}`, `BGM_DUEL_CLIMAX_${num}`];
};

const THREE_STAGES = ['常态', '王牌', '高潮'] as const;
const TWO_STAGES = ['前半', '高潮'] as const;
const ONE_STAGE = ['全曲'] as const;

export const BGM_CATALOG: readonly BgmSetEntry[] = [
  { id: 'std_01', name: '标准决斗 01', subtitle: '森林 / 未界域 / 樱色森林 / 白雪森林', category: 'standard', tracks: stdTracks(1), stageLabels: THREE_STAGES, fieldIds: [2, 12, 29, 31] },
  { id: 'std_02', name: '标准决斗 02', subtitle: '魔导书廊 / 齿轮镇 / 教导圣堂', category: 'standard', tracks: stdTracks(2), stageLabels: THREE_STAGES, fieldIds: [3, 4, 21] },
  { id: 'std_03', name: '标准决斗 03', subtitle: '仪式之间 / 荒野的神殿', category: 'standard', tracks: stdTracks(3), stageLabels: THREE_STAGES, fieldIds: [1, 11] },
  { id: 'std_04', name: '标准决斗 04', subtitle: '火山 / 星遗物沉眠的废墟', category: 'standard', tracks: stdTracks(4), stageLabels: THREE_STAGES, fieldIds: [5, 6] },
  { id: 'std_05', name: '标准决斗 05', subtitle: '异国首都', category: 'standard', tracks: stdTracks(5), stageLabels: THREE_STAGES, fieldIds: [7] },
  { id: 'std_06', name: '标准决斗 06', subtitle: '生机盎然的碧蓝大海 / 辉石洞窟', category: 'standard', tracks: stdTracks(6), stageLabels: THREE_STAGES, fieldIds: [15, 24] },
  { id: 'std_07', name: '标准决斗 07', subtitle: '夜晚的摩天楼', category: 'standard', tracks: stdTracks(7), stageLabels: THREE_STAGES, fieldIds: [9] },
  { id: 'std_08', name: '标准决斗 08', subtitle: '日本第一高中生决胜赛', category: 'standard', tracks: stdTracks(8), stageLabels: THREE_STAGES, fieldIds: [502] },
  { id: 'std_09', name: '标准决斗 09', subtitle: '魔幻甜点・城堡 / 鬼计之馆', category: 'standard', tracks: stdTracks(9), stageLabels: THREE_STAGES, fieldIds: [16, 17] },
  { id: 'std_10', name: '标准决斗 10', subtitle: '经典决斗曲 10', category: 'standard', tracks: stdTracks(10), stageLabels: THREE_STAGES },
  { id: 'std_11', name: '标准决斗 11', subtitle: '北斗天熊・大舀取号 / 电子足球', category: 'standard', tracks: stdTracks(11), stageLabels: THREE_STAGES, fieldIds: [26, 50] },
  { id: 'std_12', name: '标准决斗 12', subtitle: '突异变种研究所 / 六世坏 / 罪宝遗迹 / 电脑宇宙', category: 'standard', tracks: stdTracks(12), stageLabels: THREE_STAGES, fieldIds: [18, 19, 25, 36] },
  { id: 'std_13', name: '标准决斗 13', subtitle: '相剑的灵峰', category: 'standard', tracks: stdTracks(13), stageLabels: THREE_STAGES, fieldIds: [14] },
  { id: 'std_14', name: '标准决斗 14', subtitle: '恶魔宫殿', category: 'standard', tracks: stdTracks(14), stageLabels: THREE_STAGES, fieldIds: [22] },
  { id: 'std_15', name: '标准决斗 15', subtitle: '冰封的世界 / 虫惑魔森林', category: 'standard', tracks: stdTracks(15), stageLabels: THREE_STAGES, fieldIds: [10, 35] },
  { id: 'std_16', name: '标准决斗 16', subtitle: '古代决斗回忆 / 苏醒的天空殿 / 青眼的灵堂', category: 'standard', tracks: stdTracks(16), stageLabels: THREE_STAGES, fieldIds: [20, 27, 28] },

  { id: 'f_01', name: '邪恶★双子', subtitle: 'F01 · 单曲循环', category: 'theme', tracks: ['BGM_DUEL_F01_ALL'], stageLabels: ONE_STAGE, fieldIds: [38] },
  { id: 'f_02', name: '失落世界', subtitle: 'F02 · 双段', category: 'theme', tracks: ['BGM_DUEL_F02_PHASE_A', 'BGM_DUEL_F02_PHASE_B'], stageLabels: TWO_STAGES, fieldIds: [34] },
  { id: 'f_03', name: '闪略行动模拟区域（闪刀姬）', subtitle: 'F03 · 三段', category: 'theme', tracks: ['BGM_DUEL_F03_PHASE_A', 'BGM_DUEL_F03_PHASE_B', 'BGM_DUEL_F03_PHASE_C'], stageLabels: THREE_STAGES, fieldIds: [40] },
  { id: 'f_04', name: '烙印剧城 惨绝戏', subtitle: 'F04 · 双段', category: 'theme', tracks: ['BGM_DUEL_F04_PHASE_A', 'BGM_DUEL_F04_PHASE_B'], stageLabels: TWO_STAGES, fieldIds: [42] },
  { id: 'f_05', name: '无数生命长眠的墓地', subtitle: 'F05 · 双段', category: 'theme', tracks: ['BGM_DUEL_F05_PHASE_A', 'BGM_DUEL_F05_PHASE_B'], stageLabels: TWO_STAGES, fieldIds: [41] },
  { id: 'f_06', name: '主题决斗场地 F06', subtitle: 'F06 · 双段', category: 'theme', tracks: ['BGM_DUEL_F06_PHASE_A', 'BGM_DUEL_F06_PHASE_B'], stageLabels: TWO_STAGES, fieldIds: [47] },
  { id: 'f_07', name: '足球场', subtitle: 'F07 · 双段', category: 'theme', tracks: ['BGM_DUEL_F07_PHASE_A', 'BGM_DUEL_F07_PHASE_B'], stageLabels: TWO_STAGES, fieldIds: [46] },
  { id: 'f_08', name: '白银的迷宫城・拉比丽斯', subtitle: 'F08 · 双段', category: 'theme', tracks: ['BGM_DUEL_F08_PHASE_A', 'BGM_DUEL_F08_PHASE_B'], stageLabels: TWO_STAGES, fieldIds: [39] },
  { id: 'f_09', name: '“K9刑侦案件”', subtitle: 'F09 · 双段', category: 'theme', tracks: ['BGM_DUEL_F09_PHASE_A', 'BGM_DUEL_F09_PHASE_B'], stageLabels: TWO_STAGES, fieldIds: [48] },
  { id: 'f_10', name: '霓虹闪烁的未来都市', subtitle: 'F10 · 三段', category: 'theme', tracks: ['BGM_DUEL_F10_PHASE_A', 'BGM_DUEL_F10_PHASE_B', 'BGM_DUEL_F10_PHASE_C'], stageLabels: THREE_STAGES, fieldIds: [49] },
  { id: 'f_11', name: '妖精领域圣咏花园', subtitle: 'F11 · 双段', category: 'theme', tracks: ['BGM_DUEL_F11_PHASE_A', 'BGM_DUEL_F11_PHASE_B'], stageLabels: TWO_STAGES, fieldIds: [51] },

  { id: 'rate_01', name: '排位决斗专属 (RATE01)', subtitle: '全场地 5% 彩蛋曲', category: 'event', tracks: ['BGM_DUEL_RATE01_NORMAL', 'BGM_DUEL_RATE01_KEYCARD', 'BGM_DUEL_RATE01_CLIMAX'], stageLabels: THREE_STAGES },
  { id: 'dc_01', name: '决斗者杯 01 (DC01)', subtitle: '角斗场活动池', category: 'event', tracks: ['BGM_DUEL_DC01_NORMAL', 'BGM_DUEL_DC01_KEYCARD', 'BGM_DUEL_DC01_CLIMAX'], stageLabels: THREE_STAGES, fieldIds: [8] },
  { id: 'dc_02', name: '决斗者杯 02 (DC02)', subtitle: '角斗场活动池', category: 'event', tracks: ['BGM_DUEL_DC02_NORMAL', 'BGM_DUEL_DC02_KEYCARD', 'BGM_DUEL_DC02_CLIMAX'], stageLabels: THREE_STAGES, fieldIds: [8] },
  { id: 'ex_01', name: '电脑宇宙 EX 01', subtitle: '单曲循环', category: 'event', tracks: ['BGM_DUEL_EX_01'], stageLabels: ONE_STAGE, fieldIds: [18] },
  { id: 'ex_02', name: '角斗场 EX 02', subtitle: '三段', category: 'event', tracks: ['BGM_DUEL_EX_02_NORMAL', 'BGM_DUEL_EX_02_KEYCARD', 'BGM_DUEL_EX_02_CLIMAX'], stageLabels: THREE_STAGES, fieldIds: [8] },
  { id: 'ex_03', name: 'WCS 世界赛 (EX 03)', subtitle: 'WCS 场地专属', category: 'event', tracks: ['BGM_DUEL_EX_03_NORMAL', 'BGM_DUEL_EX_03_KEYCARD', 'BGM_DUEL_EX_03_CLIMAX'], stageLabels: THREE_STAGES, fieldIds: [13] },
  { id: 'ex_04', name: '角斗场 EX 04', subtitle: '三段', category: 'event', tracks: ['BGM_DUEL_EX_04_NORMAL', 'BGM_DUEL_EX_04_KEYCARD', 'BGM_DUEL_EX_04_CLIMAX'], stageLabels: THREE_STAGES, fieldIds: [8] },
  { id: 'ex_05', name: '角斗场 EX 05', subtitle: '三段', category: 'event', tracks: ['BGM_DUEL_EX_05_NORMAL', 'BGM_DUEL_EX_05_KEYCARD', 'BGM_DUEL_EX_05_CLIMAX'], stageLabels: THREE_STAGES, fieldIds: [8] },
  { id: 'ex_06', name: '角斗场 EX 06', subtitle: '单曲循环', category: 'event', tracks: ['BGM_DUEL_EX_06_ALL'], stageLabels: ONE_STAGE, fieldIds: [8] },
  { id: 'ex_07', name: '角斗场 EX 07', subtitle: '双段', category: 'event', tracks: ['BGM_DUEL_EX_07_PHASE_A', 'BGM_DUEL_EX_07_PHASE_B'], stageLabels: TWO_STAGES, fieldIds: [8] },
  { id: 'ex_08', name: 'WCS 2025 (EX 08)', subtitle: '单曲循环', category: 'event', tracks: ['BGM_DUEL_EX_08_ALL'], stageLabels: ONE_STAGE, fieldIds: [45] },
  { id: 'ex_09', name: '同调杯 (EX 09)', subtitle: '双段', category: 'event', tracks: ['BGM_DUEL_EX_09_PHASE_A', 'BGM_DUEL_EX_09_PHASE_B'], stageLabels: TWO_STAGES, fieldIds: [504] },
  { id: 'ex_10', name: '角斗场 EX 10', subtitle: '三段', category: 'event', tracks: ['BGM_DUEL_EX_10_NORMAL', 'BGM_DUEL_EX_10_KEYCARD', 'BGM_DUEL_EX_10_CLIMAX'], stageLabels: THREE_STAGES, fieldIds: [8] },
];

const BGM_BY_ID = new Map<string, BgmSetEntry>(BGM_CATALOG.map(entry => [entry.id, entry]));
const BGM_BY_TRACK = new Map<string, { set: BgmSetEntry; stageIndex: number }>();
for (const entry of BGM_CATALOG) {
  entry.tracks.forEach((track, stageIndex) => {
    BGM_BY_TRACK.set(track, { set: entry, stageIndex });
  });
}

export const DEFAULT_FIXED_BGM_SET_ID = 'std_03';

export function getBgmSetById(id: string): BgmSetEntry | undefined {
  return BGM_BY_ID.get(id);
}

export function findBgmSetByTrack(trackName: string): { set: BgmSetEntry; stageIndex: number } | undefined {
  return BGM_BY_TRACK.get(trackName);
}

export function formatBgmTrackLabel(trackName: string): string {
  const hit = BGM_BY_TRACK.get(trackName);
  if (!hit) return trackName;
  const stage = hit.set.stageLabels[hit.stageIndex] ?? '';
  return stage ? `${hit.set.name} · ${stage}` : hit.set.name;
}
