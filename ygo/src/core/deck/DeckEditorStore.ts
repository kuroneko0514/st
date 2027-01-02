import { resourceFetch } from '../resources/ResourceLoader';
import { prereleaseLflistText, withPrereleaseCards } from '../cards/PrereleaseCards';
import {
  ensureDiyCardsLoaded,
  getActiveDiyCardIdSet,
  getDiyPackCardIds,
  getDiyPacks,
  importDiyPackageFile,
  removeDiyPack,
  setDiyPackEnabled,
  subscribeDiyPool,
  withActiveDiyCards,
  type DiyPackSummary,
} from '../diy/DiyCardStore';
import { computed, ref, shallowRef, watch } from 'vue';
import { defineStore } from 'pinia';
import { z } from 'zod';
import { FinishSchema, finishStorageKey, getCardFinish, setCardFinish, type CardFinish } from './SourceCardFinish';
import {
  DeckSchema,
  emptyDeck,
  cloneDeck,
  type Card,
  type Deck,
  type Banlist,
  parseBanlists,
  noBanlist,
} from './DeckEditorModel';

const STORAGE = 'mdpro3-st.deck-library.v1';
const STORAGE_CORRUPT_BACKUP = 'mdpro3-st.deck-library.corrupt-backup.v1';
export const favoritesStorageKey = 'mdpro3-st.card-favorites.v1';
const FavoritesSchema = z.array(z.number().int());
const corruptBackupFailed = '本地卡组含损坏记录且备份失败。原记录已保留，本次写入已阻止。';
const libraryUnreadable = '本地卡组记录无法读取，原记录已保留。请导出当前卡组后检查浏览器存储。';
const deckConflict = '这副卡组已在其他标签页修改或删除。请重新打开卡组列表，或导出当前草稿后重新加载。';

type Library = {
  version?: 1;
  selected?: unknown;
  decks: Record<string, unknown>;
  favorites?: unknown;
  revisions?: Record<string, unknown>;
};
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function parseLibrary(raw: string | null): Library {
  if (raw === null) return { decks: {} };
  const root: unknown = JSON.parse(raw);
  if (!isRecord(root) || (root.version !== undefined && root.version !== 1) || !isRecord(root.decks)) {
    throw Error('Invalid deck library root structure');
  }
  return root as Library;
}

function validateLibrary(root: Library) {
  const valid: Array<[string, Deck]> = [];
  let corruptCount = 0;
  for (const [key, rawDeck] of Object.entries(root.decks)) {
    const result = DeckSchema.safeParse(rawDeck);
    if (result.success) valid.push([key, result.data]);
    else corruptCount++;
  }
  return { decks: Object.fromEntries(valid), corruptCount };
}

function revisionOf(root: Library, key: string): string | undefined {
  if (!Object.hasOwn(root.decks, key)) return undefined;
  const revision = isRecord(root.revisions) && Object.hasOwn(root.revisions, key) ? root.revisions[key] : undefined;
  // Older libraries have no revisions. Their stored record is the version.
  return typeof revision === 'string' ? `revision:${revision}` : `record:${JSON.stringify(root.decks[key])}`;
}

export const useDeckEditorStore = defineStore('mdpro3-deck-editor', () => {
  const cards = shallowRef<Card[]>([]),
    baseCards = shallowRef<Card[]>([]),
    diyPacks = ref<DiyPackSummary[]>([]),
    diyCardIds = shallowRef<ReadonlySet<number>>(new Set()),
    diyBusy = ref(false),
    diyError = ref(''),
    banlists = shallowRef<Banlist[]>([noBanlist]);
  const samples = shallowRef<Array<{ name: string; ydk: string }>>([]);
  const draft = ref<{ deck: Deck; past: Deck[]; future: Deck[] }>({ deck: emptyDeck(), past: [], future: [] });
  const deck = computed(() => draft.value.deck),
    past = computed(() => draft.value.past),
    future = computed(() => draft.value.future);
  const saved = ref<Record<string, Deck>>({});
  const selectedKey = ref(''),
    baseline = ref(JSON.stringify(deck.value)),
    favorites = ref<number[]>([]);
  const banName = ref('无（N/A）'),
    error = ref(''),
    loading = ref(false),
    ready = ref(false);
  const db = computed(() => new Map(cards.value.map(c => [c.id, c])));
  const ban = computed(() => banlists.value.find(b => b.name === banName.value) ?? noBanlist);
  const finishes = ref(FinishSchema.parse({}));
  const finishError = ref('');
  let suppressFavoriteWatch = false;
  let openedRevision: string | undefined;
  let librarySnapshot: Library = { decks: {} };
  const draftGeneration = ref(0);
  let lastBackupKey = STORAGE_CORRUPT_BACKUP;

  function backupCorruptPayload(payload: string): boolean {
    try {
      const previous = localStorage.getItem(lastBackupKey);
      if (previous !== payload) {
        if (previous !== null) lastBackupKey = `${STORAGE_CORRUPT_BACKUP}.${crypto.randomUUID()}`;
        localStorage.setItem(lastBackupKey, payload);
      }
      return true;
    } catch (cause) {
      console.warn('[DeckEditor] Could not back up corrupt deck library', cause);
      return false;
    }
  }

  function readLibrary() {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(STORAGE);
      return { raw, root: parseLibrary(raw) };
    } catch (cause) {
      const backedUp = raw === null || backupCorruptPayload(raw);
      console.warn('[DeckEditor] Could not restore library', cause);
      throw Error(backedUp ? libraryUnreadable : `${libraryUnreadable} 损坏记录备份失败。`, { cause });
    }
  }

  function restoreLibrary(root: Library, decks: Record<string, Deck>) {
    librarySnapshot = root;
    saved.value = decks;
  }

  function persistFavorites(next: readonly number[]): boolean {
    const clean = [...new Set(next.filter(n => typeof n === 'number' && Number.isInteger(n)))];
    try {
      localStorage.setItem(favoritesStorageKey, JSON.stringify(clean));
      return true;
    } catch (cause) {
      error.value = '收藏设置无法保存，浏览器存储不可用或空间已满。';
      console.warn('[DeckEditor] Could not save card favorites', cause);
      return false;
    }
  }
  watch(
    favorites,
    next => {
      if (!suppressFavoriteWatch) persistFavorites(next);
    },
    { deep: true, flush: 'sync' },
  );
  function toggleFavorite(code: number): boolean {
    if (!Number.isInteger(code) || code <= 0) return false;
    const next = favorites.value.includes(code)
      ? favorites.value.filter(x => x !== code)
      : [...favorites.value, code];
    if (!persistFavorites(next)) return false;
    suppressFavoriteWatch = true;
    favorites.value = next;
    suppressFavoriteWatch = false;
    return true;
  }

  function finishFor(code: number) { return getCardFinish(finishes.value, code); }
  function changeFinish(code: number, finish: CardFinish): boolean {
    const next = setCardFinish(finishes.value, code, finish);
    try {
      // CardRarity.Save is independent of deck Save. A failed write cannot claim success.
      localStorage.setItem(finishStorageKey, JSON.stringify(next));
      finishes.value = next;
      finishError.value = '';
      return true;
    } catch (cause) {
      finishError.value = '卡面设置无法保存，浏览器存储不可用或空间已满。';
      console.warn('[DeckEditor] Could not save card finishes', cause);
      throw cause;
    }
  }
  function syncDiyCatalog() {
    diyPacks.value = getDiyPacks();
    const baseIds = new Set(baseCards.value.map(c => c.id));
    diyCardIds.value = new Set([...getActiveDiyCardIdSet()].filter(id => !baseIds.has(id)));
    if (baseCards.value.length || ready.value) {
      cards.value = withActiveDiyCards(baseCards.value);
    }
  }
  subscribeDiyPool(syncDiyCatalog);
  async function importDiyFile(file: File): Promise<DiyPackSummary> {
    diyBusy.value = true;
    diyError.value = '';
    try {
      const summary = await importDiyPackageFile(file);
      syncDiyCatalog();
      return summary;
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : String(cause);
      diyError.value = msg;
      throw cause;
    } finally {
      diyBusy.value = false;
    }
  }
  async function toggleDiyPack(packId: string, enabled: boolean): Promise<boolean> {
    diyBusy.value = true;
    diyError.value = '';
    try {
      const ok = await setDiyPackEnabled(packId, enabled);
      syncDiyCatalog();
      return ok;
    } catch (cause) {
      diyError.value = cause instanceof Error ? cause.message : String(cause);
      return false;
    } finally {
      diyBusy.value = false;
    }
  }
  async function deleteDiyPack(packId: string): Promise<boolean> {
    diyBusy.value = true;
    diyError.value = '';
    try {
      const ok = await removeDiyPack(packId);
      syncDiyCatalog();
      return ok;
    } catch (cause) {
      diyError.value = cause instanceof Error ? cause.message : String(cause);
      return false;
    } finally {
      diyBusy.value = false;
    }
  }
  const dirty = computed(() => JSON.stringify(deck.value) !== baseline.value);
  let pending: Promise<void> | undefined;
  async function initialize(base: string) {
    if (ready.value) return;
    if (pending) return pending;
    loading.value = true;
    error.value = '';
    pending = (async () => {
      try {
        try {
          const raw = localStorage.getItem(finishStorageKey);
          if (raw) finishes.value = FinishSchema.parse(JSON.parse(raw));
        } catch (cause) {
          finishError.value = '卡面设置无法读取，原记录已保留。';
          console.warn('[DeckEditor] Could not restore card finishes', cause);
        }
        const [responses] = await Promise.all([
          Promise.all(
            ['cards.json', 'samples.json', '../data/lflist.conf'].map(async name => {
              const response = await resourceFetch(`${base}/${name}`);
              if (!response.ok) throw Error(`无法读取卡片资源 (${response.status})`);
              return name.endsWith('.json') ? response.json() : response.text();
            }),
          ),
          ensureDiyCardsLoaded().catch(() => undefined),
        ]);
        baseCards.value = withPrereleaseCards(responses[0]);
        diyPacks.value = getDiyPacks();
        const baseIds = new Set(baseCards.value.map(c => c.id));
        diyCardIds.value = new Set([...getActiveDiyCardIdSet()].filter(id => !baseIds.has(id)));
        cards.value = withActiveDiyCards(baseCards.value);
        samples.value = responses[1];
        const mergedLflist = prereleaseLflistText ? `${prereleaseLflistText}\n${responses[2]}` : responses[2];
        const parsedBans = parseBanlists(mergedLflist, db.value);
        const seenBanNames = new Set<string>();
        banlists.value = parsedBans.filter(b => {
          if (seenBanNames.has(b.name)) return false;
          seenBanNames.add(b.name);
          return true;
        });
        // Read after resource IO so migration cannot overwrite a newer favorites list.
        let hasStandaloneFavorites = false;
        try {
          const rawFav = localStorage.getItem(favoritesStorageKey);
          if (rawFav !== null) {
            hasStandaloneFavorites = true;
            const parsedFav = FavoritesSchema.parse(JSON.parse(rawFav));
            suppressFavoriteWatch = true;
            favorites.value = [...new Set(parsedFav)];
            suppressFavoriteWatch = false;
          }
        } catch (cause) {
          hasStandaloneFavorites = true; // An unreadable key is not proof of absence.
          console.warn('[DeckEditor] Could not restore card favorites', cause);
        }
        try {
          const { raw, root } = readLibrary();
          const { decks, corruptCount } = validateLibrary(root);
          restoreLibrary(root, decks);
          if (!hasStandaloneFavorites && Array.isArray(root.favorites)) {
            const migrated = [
              ...new Set(root.favorites.filter((x): x is number => typeof x === 'number' && Number.isInteger(x))),
            ];
            suppressFavoriteWatch = true;
            favorites.value = migrated;
            suppressFavoriteWatch = false;
            persistFavorites(migrated);
          }
          if (!dirty.value && !draftGeneration.value && typeof root.selected === 'string' && root.selected) {
            const selected = Object.hasOwn(decks, root.selected) ? root.selected : Object.keys(decks)[0];
            if (selected) load(decks[selected], selected);
          }
          if (corruptCount > 0 && raw !== null) {
            error.value = backupCorruptPayload(raw)
              ? '本地卡组记录部分无法读取，损坏记录已隔离备份，其余卡组已恢复保留。'
              : '本地卡组含损坏记录且备份失败。原记录已保留，备份成功前无法写入卡组库。';
          }
        } catch (cause) {
          error.value = cause instanceof Error ? cause.message : libraryUnreadable;
        }
        ready.value = true;
        console.info(`[DeckEditor] Loaded ${cards.value.length} source cards`);
      } catch (cause) {
        error.value = cause instanceof Error ? cause.message : '卡片资源加载失败';
      } finally {
        loading.value = false;
        pending = undefined;
      }
    })();
    return pending;
  }
  function commit(next: Deck) {
    const snapshot = cloneDeck(next);
    const previous = cloneDeck(deck.value);
    draft.value = { deck: snapshot, past: [...past.value.slice(-79), previous], future: [] };
  }
  function undo() {
    const previous = past.value.at(-1);
    if (previous) {
      draft.value = {
        deck: previous,
        past: past.value.slice(0, -1),
        future: [...future.value, cloneDeck(deck.value)],
      };
    }
  }
  function redo() {
    const next = future.value.at(-1);
    if (next) {
      draft.value = {
        deck: next,
        past: [...past.value, cloneDeck(deck.value)],
        future: future.value.slice(0, -1),
      };
    }
  }
  function load(next: Deck, key = '', asDraft = false) {
    const snapshot = cloneDeck(next);
    draftGeneration.value++;
    draft.value = { deck: snapshot, past: [], future: [] };
    selectedKey.value = key;
    openedRevision = key ? revisionOf(librarySnapshot, key) : undefined;
    baseline.value = asDraft ? '' : JSON.stringify(deck.value);
  }
  function assertLibraryReady() {
    if (!ready.value) throw Error('卡组库仍在恢复，完成后才能写入。');
  }
  async function writeLibrary(action: () => void) {
    assertLibraryReady();
    const locks = globalThis.navigator?.locks;
    if (locks) await locks.request(STORAGE, async () => action());
    else action();
  }

  function changeLibrary(key: string, expected: string | undefined, next?: Deck) {
    const { raw, root } = readLibrary();
    const { decks, corruptCount } = validateLibrary(root);
    if (revisionOf(root, key) !== expected) {
      restoreLibrary(root, decks);
      throw Error(deckConflict);
    }
    if (corruptCount > 0 && raw !== null && !backupCorruptPayload(raw)) throw Error(corruptBackupFailed);

    // Preserve newer unrelated entries and their raw data, including fields unknown to this editor.
    const records = Object.fromEntries(Object.entries(root.decks).filter(([id]) => Object.hasOwn(decks, id)));
    const revisions = isRecord(root.revisions) ? { ...root.revisions } : {};
    if (next) {
      records[key] = next;
      decks[key] = next;
      revisions[key] = crypto.randomUUID();
    } else {
      delete records[key];
      delete decks[key];
      delete revisions[key];
    }
    const selected = next ? key : root.selected === key ? (Object.keys(decks)[0] ?? '') : root.selected;
    const updated: Library = { ...root, version: 1, decks: records, revisions, selected };
    localStorage.setItem(STORAGE, JSON.stringify(updated));
    restoreLibrary(updated, decks);
    error.value = '';
  }

  async function save() {
    try {
      assertLibraryReady();
      if (!deck.value.name.trim()) throw Error('请填写卡组名称后再保存。');
      const next = DeckSchema.parse(deck.value);
      const previousContent = JSON.stringify(deck.value);
      const savedContent = JSON.stringify(next);
      const selected = selectedKey.value;
      const generation = draftGeneration.value;
      const expected = selected ? openedRevision : undefined;
      await writeLibrary(() => {
        if (generation !== draftGeneration.value || selected !== selectedKey.value) {
          throw Error('当前卡组已切换，请重新保存。');
        }
        const key = selected || crypto.randomUUID();
        changeLibrary(key, expected, next);
        selectedKey.value = key;
        openedRevision = revisionOf(librarySnapshot, key);
        if (previousContent !== savedContent && JSON.stringify(deck.value) === previousContent) {
          draft.value = { ...draft.value, deck: cloneDeck(next) };
        }
        baseline.value = savedContent;
      });
    } catch (cause) {
      if (cause instanceof Error) error.value = cause.message;
      throw cause;
    }
  }
  async function deleteDeck(key: string): Promise<boolean> {
    if (!key || !Object.hasOwn(saved.value, key)) return false;
    const expected = selectedKey.value === key ? openedRevision : revisionOf(librarySnapshot, key);
    try {
      await writeLibrary(() => {
        changeLibrary(key, expected);
        if (selectedKey.value === key && openedRevision === expected) {
          // A deleted record can no longer serve as a discard baseline.
          if (dirty.value) {
            draftGeneration.value++;
            selectedKey.value = '';
            openedRevision = undefined;
            baseline.value = '';
          } else {
            const selected = librarySnapshot.selected;
            const fallback = typeof selected === 'string' && Object.hasOwn(saved.value, selected)
              ? selected : Object.keys(saved.value)[0];
            if (fallback) load(saved.value[fallback], fallback);
            else load(emptyDeck());
          }
        }
      });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      error.value = `本地卡组删除失败：${message}`;
      console.warn('[DeckEditor] Could not delete deck', cause);
      return false;
    }
    return true;
  }
  function syncFromStorage(preferredKey?: string): boolean {
    if (!ready.value) return false;
    try {
      const { raw, root } = readLibrary();
      const { decks, corruptCount } = validateLibrary(root);
      restoreLibrary(root, decks);
      if (corruptCount > 0 && raw !== null) {
        error.value = backupCorruptPayload(raw)
          ? '本地卡组记录部分无法读取，损坏记录已隔离备份，其余卡组已恢复保留。'
          : '本地卡组含损坏记录且备份失败。原记录已保留，备份成功前无法写入卡组库。';
      }
      if (!dirty.value) {
        if (preferredKey === '') {
          load(emptyDeck());
        } else if (typeof preferredKey === 'string' && preferredKey && Object.hasOwn(decks, preferredKey)) {
          load(decks[preferredKey], preferredKey);
        } else if (
          preferredKey === undefined &&
          typeof root.selected === 'string' &&
          root.selected &&
          Object.hasOwn(decks, root.selected) &&
          selectedKey.value !== root.selected
        ) {
          load(decks[root.selected], root.selected);
        }
      }
      return true;
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : libraryUnreadable;
      return false;
    }
  }
  function discardDraft() {
    const restored = baseline.value ? cloneDeck(JSON.parse(baseline.value)) : emptyDeck();
    draftGeneration.value++;
    draft.value = { deck: restored, past: [], future: [] };
    baseline.value = JSON.stringify(deck.value);
  }
  return {
    cards,
    banlists,
    samples,
    draft,
    draftGeneration,
    deck,
    saved,
    selectedKey,
    favorites,
    toggleFavorite,
    banName,
    error,
    loading,
    ready,
    past,
    future,
    db,
    ban,
    dirty,
    initialize,
    commit,
    undo,
    redo,
    load,
    syncFromStorage,
    save,
    deleteDeck,
    discardDraft,
    finishes,
    finishFor,
    changeFinish,
    finishError,
    diyPacks,
    diyCardIds,
    diyBusy,
    diyError,
    importDiyFile,
    toggleDiyPack,
    deleteDiyPack,
    getDiyPackCardIds,
  };
});
