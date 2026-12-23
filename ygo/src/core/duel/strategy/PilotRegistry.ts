import type { PilotCore } from './UnifiedPilotAdapter.ts';
import {
  PILOT_CATALOG,
  findPilotCatalogEntry,
  matchDeckPilotCatalog,
  type DeckPilotCandidate,
  type DeckPilotConfidence,
  type DeckPilotMatchOptions,
  type PilotDeck,
  type PilotMetadata,
} from './PilotCatalog.ts';

export {
  PILOT_CATALOG,
  findPilotCatalogEntry,
  matchDeckPilotCatalog,
  type DeckPilotCandidate,
  type DeckPilotConfidence,
  type DeckPilotMatchOptions,
  type PilotDeck,
  type PilotMetadata,
} from './PilotCatalog.ts';

type PilotDeckInput = { main: number[]; extra: number[] };
export type PilotCtor = new (deck: PilotDeckInput) => PilotCore;
type ProgramPilotCtor = new (deck: PilotDeckInput, programId?: string) => PilotCore;

export type PilotRegistryEntry = PilotMetadata & (
  | { readonly acceptsProgramId: true; readonly load: () => Promise<ProgramPilotCtor> }
  | { readonly acceptsProgramId?: false; readonly load: () => Promise<PilotCtor> }
);

export interface DeckPilotMatchResult {
  entry: PilotRegistryEntry | null;
  matchedId: string | null;
  score: number;
  confidence: DeckPilotConfidence;
  reason: string;
  candidates: DeckPilotCandidate[];
}

const PILOT_LOADERS: Readonly<Record<string, () => Promise<PilotCtor | ProgramPilotCtor>>> = {
  albaz: () => import('./AlbazPilot.ts').then(module => module.AlbazPilot),
  altergeist: () => import('./AltergeistPilot.ts').then(module => module.AltergeistPilot),
  ancientgear: () => import('./AncientGearPilot.ts').then(module => module.AncientGearPilot),
  apophis: () => import('./ApophisPilot.ts').then(module => module.ApophisPilot),
  blackwing: () => import('./BlackwingPilot.ts').then(module => module.BlackwingPilot),
  bls: () => import('./BlackLusterSoldierPilot.ts').then(module => module.BlackLusterSoldierPilot),
  blueeyes: () => import('./BlueEyesPilot.ts').then(module => module.BlueEyesPilot),
  blueeyesmaxdragon: () => import('./BlueEyesMaxDragonPilot.ts').then(module => module.BlueEyesMaxDragonPilot),
  borrel: () => import('./BorrelPilot.ts').then(module => module.BorrelPilot),
  brave: () => import('./BravePilot.ts').then(module => module.BravePilot),
  busterblader: () => import('./BusterBladerPilot.ts').then(module => module.BusterBladerPilot),
  centurion: () => import('./CenturIonPilot.ts').then(module => module.CenturIonPilot),
  chainburn: () => import('./ChainBurnPilot.ts').then(module => module.ChainBurnPilot),
  codetalker: () => import('./CodeTalkerPilot.ts').then(module => module.CodeTalkerPilot),
  crystalbeast: () => import('./CrystalBeastPilot.ts').then(module => module.CrystalBeastPilot),
  cyberdark: () => import('./CyberdarkPilot.ts').then(module => module.CyberdarkPilot),
  cyberdragon: () => import('./CyberDragonPilot.ts').then(module => module.CyberDragonPilot),
  darkmagician: () => import('./DarkMagicianPilot.ts').then(module => module.DarkMagicianPilot),
  ddd: () => import('./DddPilot.ts').then(module => module.DddPilot),
  dogmatika: () => import('./DogmatikaPilot.ts').then(module => module.DogmatikaPilot),
  dracotail: () => import('./DracotailPilot.ts').then(module => module.DracotailPilot),
  dragonmaid: () => import('./DragonmaidPilot.ts').then(module => module.DragonmaidPilot),
  dragun: () => import('./DragunPilot.ts').then(module => module.DragunPilot),
  dragunity: () => import('./DragunityPilot.ts').then(module => module.DragunityPilot),
  egyptiangods: () => import('./EgyptianGodsPilot.ts').then(module => module.EgyptianGodsPilot),
  exosister: () => import('./ExosisterPilot.ts').then(module => module.ExosisterPilot),
  fiendsmithpile: () => import('./FiendsmithPilePilot.ts').then(module => module.FiendsmithPilePilot),
  galaxy: () => import('./GalaxyEyesPilot.ts').then(module => module.GalaxyEyesPilot),
  gravekeeper: () => import('./GravekeeperPilot.ts').then(module => module.GravekeeperPilot),
  grenmaju: () => import('./GrenMajuPilot.ts').then(module => module.GrenMajuPilot),
  hero: () => import('./HeroReferencePilot.ts').then(module => module.HeroReferencePilot),
  horus: () => import('./HorusPilot.ts').then(module => module.HorusPilot),
  ignister: () => import('./IgnisterPilot.ts').then(module => module.IgnisterPilot),
  kashtira: () => import('./KashtiraPilot.ts').then(module => module.KashtiraPilot),
  labrynth: () => import('./LabrynthPilot.ts').then(module => module.LabrynthPilot),
  lightsworn: () => import('./LightswornPilot.ts').then(module => module.LightswornPilot),
  livetwin: () => import('./LiveTwinPilot.ts').then(module => module.LiveTwinPilot),
  madolche: () => import('./MadolchePilot.ts').then(module => module.MadolchePilot),
  maliss: () => import('./MalissReferencePilot.ts').then(module => module.MalissReferencePilot),
  marincess: () => import('./MarincessPilot.ts').then(module => module.MarincessPilot),
  mathmech: () => import('./MathmechPilot.ts').then(module => module.MathmechPilot),
  memento: () => import('./MementoPilot.ts').then(module => module.MementoPilot),
  mikanko: () => import('./MikankoPilot.ts').then(module => module.MikankoPilot),
  millenniumexodia: () => import('./MillenniumExodiaPilot.ts').then(module => module.MillenniumExodiaPilot),
  mitsurugi: () => import('./MitsurugiPilot.ts').then(module => module.MitsurugiPilot),
  nekroz: () => import('./NekrozPilot.ts').then(module => module.NekrozPilot),
  oddeyes: () => import('./OddEyesPilot.ts').then(module => module.OddEyesPilot),
  orcust: () => import('./OrcustPilot.ts').then(module => module.OrcustPilot),
  phantasm: () => import('./PhantasmPilot.ts').then(module => module.PhantasmPilot),
  predaplant: () => import('./PredaplantPilot.ts').then(module => module.PredaplantPilot),
  purrely: () => import('./PurrelyPilot.ts').then(module => module.PurrelyPilot),
  qliphort: () => import('./QliphortPilot.ts').then(module => module.QliphortPilot),
  raidraptor: () => import('./RaidraptorPilot.ts').then(module => module.RaidraptorPilot),
  rda: () => import('./RedDragonArchfiendPilot.ts').then(module => module.RedDragonArchfiendPilot),
  redeyes: () => import('./RedEyesPilot.ts').then(module => module.RedEyesPilot),
  rikka: () => import('./RikkaPilot.ts').then(module => module.RikkaPilot),
  runick: () => import('./RunickPilot.ts').then(module => module.RunickPilot),
  ryzeal: () => import('./RyzealPilot.ts').then(module => module.RyzealPilot),
  sacredbeasts: () => import('./SacredBeastsPilot.ts').then(module => module.SacredBeastsPilot),
  salamangreat: () => import('./SalamangreatPilot.ts').then(module => module.SalamangreatPilot),
  shiningsarcophagus: () => import('./ShiningSarcophagusPilot.ts').then(module => module.ShiningSarcophagusPilot),
  skystriker: () => import('./SkyStrikerPilot.ts').then(module => module.SkyStrikerPilot),
  skystrikerboss: () => import('./SkyStrikerBossPilot.ts').then(module => module.SkyStrikerBossPilot),
  snakeeye: () => import('./SnakeEyePilot.ts').then(module => module.SnakeEyePilot),
  speedroid: () => import('./SpeedroidPilot.ts').then(module => module.SpeedroidPilot),
  superheavysamurai: () => import('./SuperheavySamuraiPilot.ts').then(module => module.SuperheavySamuraiPilot),
  swordsoul: () => import('./SwordsoulPilot.ts').then(module => module.SwordsoulPilot),
  synchron: () => import('./SynchronPilot.ts').then(module => module.SynchronPilot),
  tearlaments: () => import('./TearlamentsPilot.ts').then(module => module.TearlamentsPilot),
  tenpai: () => import('./TenpaiPilot.ts').then(module => module.TenpaiPilot),
  tg: () => import('./TgPilot.ts').then(module => module.TgPilot),
  thunderdragon: () => import('./ThunderDragonPilot.ts').then(module => module.ThunderDragonPilot),
  timethief: () => import('./TimeThiefPilot.ts').then(module => module.TimeThiefPilot),
  toadallyawesome: () => import('./ToadallyAwesomePilot.ts').then(module => module.ToadallyAwesomePilot),
  toon: () => import('./ToonPilot.ts').then(module => module.ToonPilot),
  traptrix: () => import('./TraptrixPilot.ts').then(module => module.TraptrixPilot),
  trickstar: () => import('./TrickstarPilot.ts').then(module => module.TrickstarPilot),
  utopia: () => import('./UtopiaPilot.ts').then(module => module.UtopiaPilot),
  voicelessvoice: () => import('./VoicelessVoicePilot.ts').then(module => module.VoicelessVoicePilot),
  whiteforest: () => import('./WhiteForestPilot.ts').then(module => module.WhiteForestPilot),
  witchcraft: () => import('./WitchcraftPilot.ts').then(module => module.WitchcraftPilot),
  yosenju: () => import('./YosenjuPilot.ts').then(module => module.YosenjuPilot),
  yubel: () => import('./YubelPilot.ts').then(module => module.YubelPilot),
  yugiboss: () => import('./YugiBossPilot.ts').then(module => module.YugiBossPilot),
  yummy: () => import('./YummyPilot.ts').then(module => module.YummyPilot),
  zefra: () => import('./ZefraPilot.ts').then(module => module.ZefraPilot),
  zoodiac: () => import('./ZoodiacPilot.ts').then(module => module.ZoodiacPilot),
};

export const PILOT_REGISTRY: readonly PilotRegistryEntry[] = PILOT_CATALOG.map(entry => {
  const load = PILOT_LOADERS[entry.id];
  if (!load) throw new Error(`Missing pilot loader for catalog entry: ${entry.id}`);
  return { ...entry, load } as PilotRegistryEntry;
});

const registryById = new Map(PILOT_REGISTRY.map(entry => [entry.id, entry] as const));

export function matchDeckPilot(deck: PilotDeck, options?: DeckPilotMatchOptions): DeckPilotMatchResult {
  const result = matchDeckPilotCatalog(deck, options);
  const entry = result.entry ? (registryById.get(result.entry.id) ?? null) : null;
  return { ...result, entry };
}
