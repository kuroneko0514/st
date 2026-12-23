import { fieldSoundPlayer } from './FieldSoundPlayer';

const windowSounds = {
  detail: { show: 'SE_DECK_WINDOW_OPEN', hide: 'SE_MENU_CANCEL' },
  expand: { show: 'SE_CARDEXPAND_DISPLAY', hide: 'SE_CARDEXPAND_CLOSE' },
} as const;
export type SourceCardInfoSound = typeof windowSounds[keyof typeof windowSounds][keyof typeof windowSounds.detail]
  | 'SE_CARDEXPAND_ZOOMIN' | 'SE_CARDEXPAND_ZOOMOUT';
export type SourceCardInfoPlay = (
  name: SourceCardInfoSound, volumeScale: number, isCurrent: () => boolean,
) => Promise<boolean>;

/** One owner per mounted window. The UI retains the original transition/input gates. */
export class SourceCardInfoAudio {
  private showing = false;
  private expanded = false;
  private disposed = false;
  private revision = 0;
  private kind: keyof typeof windowSounds;
  private playSound: SourceCardInfoPlay;

  constructor(kind: keyof typeof windowSounds, playSound: SourceCardInfoPlay = (...args) => fieldSoundPlayer.playSound(...args)) {
    this.kind = kind;
    this.playSound = playSound;
  }

  show(): Promise<boolean> {
    if (this.disposed || this.showing) return Promise.resolve(false);
    this.showing = true;
    this.expanded = false;
    return this.request(windowSounds[this.kind].show);
  }

  hide(): Promise<boolean> {
    if (this.disposed || !this.showing) return Promise.resolve(false);
    this.showing = false;
    this.expanded = false;
    return this.request(windowSounds[this.kind].hide);
  }

  zoom(expanded: boolean): Promise<boolean> {
    if (this.disposed || !this.showing || this.kind !== 'expand' || this.expanded === expanded) return Promise.resolve(false);
    this.expanded = expanded;
    return this.request(expanded ? 'SE_CARDEXPAND_ZOOMIN' : 'SE_CARDEXPAND_ZOOMOUT');
  }

  dispose(): void {
    this.disposed = true;
    this.showing = false;
    this.expanded = false;
    this.revision++;
  }

  private request(name: SourceCardInfoSound): Promise<boolean> {
    const revision = ++this.revision;
    // FieldSoundPlayer rechecks this after unlock/decode/play; retain its 0.1s throttle.
    return this.playSound(name, 1, () => !this.disposed && this.revision === revision);
  }
}
