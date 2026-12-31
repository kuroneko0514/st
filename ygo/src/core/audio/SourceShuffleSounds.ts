import { fieldSoundPlayer } from './FieldSoundPlayer';
import source from '../../../assets/duel-presentation/deck-shuffle.json' with { type: 'json' };

/** AudioManager.PlayShuffleSE / PlaySEGroup, using each original Ogg length / 2. */
export class SourceShuffleSounds {
  private groups: Array<{ time: number; next: number }> = [];
  private epoch = 0;
  play() { this.groups.push({ time: 0, next: 0 }); this.update(0); }
  update(delta: number) {
    const epoch = this.epoch;
    for (const group of this.groups) {
      group.time += delta;
      while (group.next < source.sounds.length && source.sounds[group.next].at <= group.time + 1e-9)
        void fieldSoundPlayer.playSound(source.sounds[group.next++].name, 1, () => this.epoch === epoch, { scaled: true });
    }
    this.groups = this.groups.filter(g => g.next < source.sounds.length);
  }
  clear() { this.groups = []; this.epoch++; }
}
