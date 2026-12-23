import type { DuelCardInput } from './DuelCardRuntime';
import { sourceCardPosition } from './SourceCardMotion';

/** OcgCore.HandOffset uses screen pixels; Main.unity's Canvas scales by height. */
export class SourceHandLayout {
  private cards: DuelCardInput[] = [];
  private height = 1080;
  private fov = 30;
  private mobile = false;
  private offset = 0;
  private committed = 0;
  private press: { x: number; count: number; id: string } | null = null;
  private dragging = false;
  private suppressClick = false;
  private hidden = [false, false];
  private selection = '';
  setCards(cards: DuelCardInput[], fov: number) {
    if (cards === this.cards && fov === this.fov) return false;
    this.cards = cards;
    this.fov = fov;
    const count = cards.filter(c => c.controller === 0 && c.location === 2 && !c.temporary).length;
    if (count <= 10) {
      this.cancel();
      this.offset = this.committed = 0;
    } else if (this.press && (count !== this.press.count || !cards.some(c => c.id === this.press!.id && c.location === 2 && c.controller === 0 && !c.temporary))) {
      this.cancel();
    }
    return true;
  }
  setViewport(height: number, mobile = false) {
    if (!(height > 0)) return;
    this.cancel();
    this.height = height;
    this.mobile = mobile;
    this.hidden[0] = false; // RefreshHandCardPositionInstant, OcgCore.cs:1843.
  }
  begin(card: DuelCardInput | null, x: number): boolean {
    this.suppressClick = false;
    const count = this.cards.filter(c => c.controller === 0 && c.location === 2 && !c.temporary).length;
    if (!card || card.controller !== 0 || card.location !== 2 || count <= 10) return false;
    this.press = { x, count, id: card.id };
    return true;
  }
  move(x: number) {
    if (!this.press) return;
    const limit = this.press.count * 30 * this.height / 1080;
    this.offset = Math.max(-limit, Math.min(limit, this.committed + x - this.press.x));
    this.dragging ||= Math.abs(this.offset - this.committed) > 10;
  }
  end(x: number) {
    if (!this.press) return;
    this.move(x);
    // GameCard's click gate is any changed offset, separate from the 10 px pose gate.
    this.suppressClick = this.offset !== this.committed;
    this.committed = this.offset;
    this.press = null;
    if (this.dragging) this.hidden[0] = false;
    this.dragging = false;
  }
  cancel() {
    this.suppressClick ||= !!this.press;
    this.offset = this.committed;
    this.press = null;
    this.dragging = false;
  }
  consumeClick(): boolean {
    const result = this.suppressClick;
    this.suppressClick = false;
    return result;
  }
  setSelectableZones(zones: string[], response?: string | null) {
    const key = `${response ?? ''}:${[...zones].sort().join(',')}`;
    if (key === this.selection) return;
    this.selection = key;
    // SelectPlace deliberately prefers my spell candidates when both sides exist.
    this.hidden = [zones.some(z => /^near_(spell_\d|field_spell)$/.test(z)), false];
    this.hidden[1] = !this.hidden[0] && zones.some(z => /^far_(spell_\d|field_spell)$/.test(z));
  }
  selectZone(zone: string) {
    this.hidden = [/^near_(spell_\d|field_spell)$/.test(zone), /^far_(spell_\d|field_spell)$/.test(zone)];
  }
  reveal(controller: number) {
    this.hidden[controller] = false; // GameCard.LateUpdate clears on any card hover.
  }
  position(card: DuelCardInput, count = this.cards.filter(c => c.controller === card.controller && c.location === 2 && !c.temporary).length) {
    return sourceCardPosition(card, count, this.fov, 0, {
      offset: this.offset * 0.038 * 1080 / this.height,
      hidden: this.hidden[card.controller],
      mobile: this.mobile,
    });
  }
  reset() {
    this.suppressClick ||= this.pressing;
    this.cancel();
    this.offset = this.committed = 0;
    this.hidden = [false, false];
    this.selection = '';
  }
  get pressing() { return !!this.press; }
  get isDragging() { return this.dragging; }
  inspect() {
    return { offset: this.offset, committed: this.committed, pressing: this.pressing,
      dragging: this.dragging, suppressClick: this.suppressClick, hidden: [...this.hidden], height: this.height,
      worldOffset: this.offset * 0.038 * 1080 / this.height };
  }
}
