import { assetURL } from "../resources/ResourceConfig";
import type { NativeCard } from './NativeDuelClient';
import { nativeTypeLine } from './NativeDuelClient';
import type { Card } from '../deck/DeckEditorModel';
import { formatBattleValue } from './SourceBattleValues';
import { sourceCardFrameColors } from './SourceCardFrameColors';
import { sourceSetName } from './SourceAnnounceCard';
import { prereleaseSetNames } from '../cards/PrereleaseCards';
import { diySetNames } from '../diy/DiyCardStore';
import setNames from '../../../assets/data/announce-setnames.json' with { type: 'json' };
import rawLayout from '../../../assets/card-info-detail/layout.json' with { type: 'json' };

type Point = { x: number; y: number };
export interface InfoNode {
  id: string; class: number; position: Point; size: Point; anchor: Point; anchorMax: Point; pivot: Point;
  sprite: string | null; color?: { r: number; g: number; b: number; a: number }; imageType?: number; preserveAspect?: number;
  text?: { value: string; font: string; size: number; min: number; max: number; auto: number };
  element?: { m_MinHeight: number; m_PreferredHeight: number };
  layout?: { m_Spacing: number }; children: string[];
}
export const cardInfoLayout = rawLayout as unknown as {
  reference: number[]; transition: { duration: number; hideScale: number; showEase: string; hideEase: string };
  nodes: Record<string, InfoNode>; icons: Record<string, string>;
  textures: Record<string, { width: number; height: number; border: { x: number; y: number; z: number; w: number } }>;
  fonts: Record<string, { file: string; pointSize: number }>;
};
export const infoStatus = 'Window/StatusArea/';
export const infoTop = infoStatus + 'ParamatorArea/ParamatorAreaTop/TopLeftArea/';
export const infoBottom = infoStatus + 'ParamatorArea/ParamatorAreaBottom/';
export const infoURL = (file: string) => assetURL('card-info-detail/') + file;
export const infoNode = (path: string): InfoNode => cardInfoLayout.nodes[path];
/** Unity class224 anchor interpolation, with CSS's downward Y. Adapters are excluded at extraction. */
export function infoBox(path: string, parent: Point) {
  const n = infoNode(path), width = parent.x * (n.anchorMax.x - n.anchor.x) + n.size.x;
  const height = parent.y * (n.anchorMax.y - n.anchor.y) + n.size.y;
  return { x: parent.x * n.anchor.x + n.position.x - n.size.x * n.pivot.x,
    y: parent.y * (1 - n.anchorMax.y) - n.position.y - n.size.y * (1 - n.pivot.y), width, height };
}
export function infoRect(path: string): Record<string, string> {
  const n = infoNode(path), px = (v: number) => `calc(${v}px * var(--detail-u))`;
  return { position: 'absolute', left: `calc(${n.anchor.x * 100}% + ${n.position.x - n.size.x * n.pivot.x}px * var(--detail-u))`,
    top: `calc(${(1 - n.anchorMax.y) * 100}% + ${-n.position.y - n.size.y * (1 - n.pivot.y)}px * var(--detail-u))`,
    width: `calc(${(n.anchorMax.x - n.anchor.x) * 100}% + ${n.size.x}px * var(--detail-u))`,
    height: `calc(${(n.anchorMax.y - n.anchor.y) * 100}% + ${n.size.y}px * var(--detail-u))`,
    ...(n.text ? { fontSize: px(n.text.size), fontFamily: n.text.font === '6dac441707ef57a4d9063c19bfb51631' ? 'CardInfoFOT' : 'CardInfoHan' } : {}) };
}
const races = ['Warrior', 'SpellCaster', 'Fairy', 'Fiend', 'Zombie', 'Machine', 'Aqua', 'Pyro', 'Rock', 'WindBeast', 'Plant',
  'Insect', 'Thunder', 'Dragon', 'Beast', 'BeastWarrior', 'Dinosaur', 'Fish', 'SeaSerpent', 'Reptile', 'Psycho', 'DivineBeast', 'CreatorGod', 'Wyrm', 'Cyberse', 'Illustion'];
// Illusion is bit25; bit24 is CreatorGod. The source checks Wyrm/Cyberse before Illusion.
const raceBits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 24, 22, 23, 25];
/** Shared icon selection without building descriptions, set names or detail layout. */
export function sourceCardInfoIcons(card: NativeCard, origin?: Card) {
  const type = card.type ?? origin?.type ?? 0, race = card.race ?? origin?.race ?? 0;
  const attributes = [[16, 'Light'], [32, 'Dark'], [2, 'Water'], [4, 'Fire'], [1, 'Earth'], [8, 'Wind']] as const;
  const attribute = type & 1 ? 'attribute' + (attributes.find(([bit]) => (card.attribute ?? origin?.attribute ?? 0) & bit)?.[1] ?? 'Divine')
    : type & 2 ? 'attributeSpell' : 'attributeTrap';
  const raceKey = races.find((_, i) => race & (1 << raceBits[i]));
  const spellKey = [[0x100000, 'Counter'], [0x80000, 'Field'], [0x40000, 'Equip'], [0x20000, 'Continuous'], [0x10000, 'QuickPlay'], [0x80, 'Ritual']]
    .find(([bit]) => type & Number(bit))?.[1];
  return { attribute, raceIcon: raceKey ? 'race' + raceKey : 'typeNone', spellIcon: spellKey ? 'type' + spellKey : null };
}
/** Card.GetDescriptionSplit, Chinese UI. No field-context reordering from the sidebar. */
export function infoDescription(type: number, description: string): [string, string] {
  if (!(type & 0x1000000)) return ['', description];
  const lines = description.replaceAll('\r', '').split('\n');
  if (lines.length === 1) return ['', description];
  const boundary = Math.max(0, lines.findIndex((line, i) => i >= 1 && line.startsWith('【')));
  return [lines.slice(1, boundary).join('\n'), lines.slice(boundary + 1).join('\n')];
}
/** CardInfoDetail.SetData uses current Card fields, without sidebar comparison colors/gates. */
export function sourceCardInfoDetail(card: NativeCard, origin?: Card) {
  // A masked snapshot must not inherit the previous occupant's printed or dynamic data.
  if (!card.code) {
    origin = undefined;
    card = { controller: card.controller, location: card.location, sequence: card.sequence,
      position: card.position, code: 0, name: '未知卡片' };
  }
  const type = card.type ?? origin?.type ?? 0, monster = !!(type & 1), link = monster && !!(type & 0x4000000);
  const pendulum = !!(type & 0x1000000), race = card.race ?? origin?.race ?? 0;
  const icons = sourceCardInfoIcons(card, origin);
  const printed = origin ?? { id: card.code, alias: 0, type, race, level: 0, desc: '', setcode: '0' };
  const levelValues = [card.level, card.rank, card.link];
  const level = levelValues.some(v => v !== undefined) ? Math.max(0, ...levelValues.map(v => (v ?? 0) | 0)) : printed.level & 255;
  const markers = card.linkMarker ?? (printed.type & 0x4000000 ? origin?.def : undefined);
  const levelIcon = link ? 'IconLink' : type & 0x800000 ? 'IconRank' : 'IconLevel';
  const scale = Number.isFinite(card.lscale) ? card.lscale : (printed.level >>> 24) & 255;
  const battleValue = (value: number | undefined, fallback: number | undefined) =>
    formatBattleValue(Number.isFinite(value) ? value! : Number.isFinite(fallback) ? fallback! : -2);
  const spellText = type & 2 ? ([[0x80000, '场地'], [0x10000, '速攻'], [0x20000, '永续'], [0x40000, '装备'], [0x80, '仪式']]
    .find(([bit]) => type & Number(bit))?.[1] ?? '通常') + '魔法' : type & 4 ? (type & 0x20000 ? '永续' : type & 0x100000 ? '反击' : '通常') + '陷阱' : '';
  const [pendulumDescription, description] = infoDescription(type, card.description ?? origin?.desc ?? '');
  const ot = origin?.ot ?? 0, rush = card.code >= 120000000 && card.code < 130000000;
  const pools = ['OCG', 'TCG', 'DIY', 'RD', 'CCG'].filter(name => name === 'OCG' ? ot & 1 : name === 'TCG' ? ot & 2 : name === 'CCG' ? ot & 8 : name === 'RD' ? rush : !rush && ot & 4);
  const renamed = card.renamed ?? !!(origin && card.alias && card.alias !== card.code && card.alias !== origin.alias);
  const alias = renamed ? printed.alias : card.alias ?? origin?.alias ?? 0;
  const setcode = String(printed.setcode ?? '0').trim();
  const extraSetNames = diySetNames();
  const allSetNames =
    prereleaseSetNames.length || extraSetNames.length
      ? [...setNames, ...prereleaseSetNames, ...extraSetNames]
      : setNames;
  const series = /^(?:-?\d+|0x[\da-f]+)$/i.test(setcode) ? sourceSetName({ setcode }, allSetNames) : '';
  return { code: card.code, name: ' ' + (card.name || origin?.name || ''), renamed, monster, link, pendulum,
    frameColors: sourceCardFrameColors(card, origin), ...icons,
    levelIcon, level: String(link && markers !== undefined ? (markers & 0x1ef).toString(2).split('1').length - 1 : level), scale: String(scale),
    tuner: monster && !!(type & 0x1000), spellText, pools,
    attack: battleValue(card.attack, origin?.atk), defense: battleValue(card.defense, origin?.def),
    pendulumDescription, description, gp: 'G:0', gpColor: '#ff0000',
    descriptionItem: nativeTypeLine(card, printed) + (series ? `【${series}】` : '') + `【${card.code}${alias && alias !== card.code ? '/' + alias : ''}】` };
}
