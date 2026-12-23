import type { NativeCard } from './NativeDuelClient';
import { nativeCardFaces } from './NativeCardFaces';
import rawLayout from '../../../assets/card-picture-save/layout.json' with { type: 'json' };

interface SaveNode {
  id: string; class: number; position: { x: number; y: number }; size: { x: number; y: number };
  anchor: { x: number; y: number }; anchorMax: { x: number; y: number }; pivot: { x: number; y: number };
  sprite: string | null; color?: { r: number; g: number; b: number; a: number }; imageType?: number;
  active: number; children: string[]; text?: { value: string; font: string; size: number };
  layout?: { m_Padding: { m_Left: number; m_Right: number; m_Top: number; m_Bottom: number }; m_Spacing: number };
}
export const cardPictureSaveLayout = rawLayout as unknown as {
  nodes: Record<string, SaveNode>;
  textures: Record<string, { width: number; height: number; border: { x: number; y: number; z: number; w: number } }>;
};
export const cardPictureSaveArea = 'Window/ButtonArea';
export const cardPictureSaveButton = cardPictureSaveArea + '/SavePictureButton';
/** Desktop class224 rectangle; the component owns ButtonArea's original vertical layout. */
export function cardPictureSaveRect(path: string, unit = 1): Record<string, string> {
  const n = cardPictureSaveLayout.nodes[path];
  return { position: 'absolute', left: `calc(${n.anchor.x * 100}% + ${(n.position.x - n.size.x * n.pivot.x) * unit}px)`,
    top: `calc(${(1 - n.anchorMax.y) * 100}% + ${(-n.position.y - n.size.y * (1 - n.pivot.y)) * unit}px)`,
    width: `calc(${(n.anchorMax.x - n.anchor.x) * 100}% + ${n.size.x * unit}px)`,
    height: `calc(${(n.anchorMax.y - n.anchor.y) * 100}% + ${n.size.y * unit}px)` };
}
export interface SourceCardPictureSaveTexture {
  code: number; image: CanvasImageSource; width: number; height: number; flipY: boolean; complete: boolean;
}
export interface SourceCardPictureSaveOptions {
  format?: string; size?: readonly number[]; currentTexture?: SourceCardPictureSaveTexture | null;
}
export interface SourceCardPictureSaveReceipt { filename: string; mime: string; width: number; height: number }
export interface SourceCardPictureSavePorts {
  render: (code: number) => Promise<HTMLCanvasElement>;
  canvas: () => HTMLCanvasElement;
  createURL: (blob: Blob) => string;
  revokeURL: (url: string) => void;
  download: (url: string, filename: string) => void;
  schedule: (release: () => void) => ReturnType<typeof setTimeout>;
  unschedule: (timer: ReturnType<typeof setTimeout>) => void;
}
/** SettingData defaults; no browser global setting is invented. */
export const sourceCardPictureSaveDefaults = Object.freeze({ format: '.jpg', size: Object.freeze([704, 1024]), quality: 0.85 });
const defaultPorts: SourceCardPictureSavePorts = {
  // get() intentionally flips the texture for the field. Save the upright print instead.
  render: async code => {
    const print = await nativeCardFaces.render(code);
    if (!nativeCardFaces.isCompletePrint(print)) throw Error('当前卡图插图缺失或渲染未完成，无法保存。');
    return print;
  }, canvas: () => document.createElement('canvas'),
  createURL: blob => URL.createObjectURL(blob), revokeURL: url => URL.revokeObjectURL(url),
  download: (url, filename) => {
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = filename; anchor.hidden = true;
    document.body.appendChild(anchor);
    try { anchor.click(); } finally { anchor.remove(); }
  },
  // Leave time for the browser to consume the URL; dispose still releases every live URL.
  schedule: release => setTimeout(release, 30_000), unschedule: timer => clearTimeout(timer),
};

/** One owner per mounted save button. A receipt means download dispatch, never disk write. */
export class SourceCardPictureSave {
  private revision = 0;
  private pending = false;
  private disposed = false;
  private urls = new Map<string, ReturnType<typeof setTimeout>>();
  private ports: SourceCardPictureSavePorts;
  constructor(ports: Partial<SourceCardPictureSavePorts> = {}) { this.ports = { ...defaultPorts, ...ports }; }
  get busy(): boolean { return this.pending; }
  cancel(): void { this.revision++; this.pending = false; }
  dispose(): void {
    this.disposed = true; this.cancel();
    for (const url of this.urls.keys()) this.release(url);
  }
  private release(url: string): void {
    const timer = this.urls.get(url);
    if (timer === undefined) return;
    this.urls.delete(url); this.ports.unschedule(timer); this.ports.revokeURL(url);
  }
  async save(card: Pick<NativeCard, 'code'>, options: SourceCardPictureSaveOptions = {}): Promise<SourceCardPictureSaveReceipt | null> {
    if (this.disposed || this.pending) return null;
    const code = card.code;
    if (!Number.isSafeInteger(code) || code <= 0) throw Error('当前卡片没有可保存的卡号。');
    const format = (options.format ?? sourceCardPictureSaveDefaults.format).toLowerCase() === '.png' ? '.png' : '.jpg';
    const size = [...(options.size ?? sourceCardPictureSaveDefaults.size)];
    const texture = options.currentTexture && { ...options.currentTexture };
    if (texture && texture.code !== code) throw Error('当前卡面与卡号不一致，请重试。');
    const mime = format === '.png' ? 'image/png' : 'image/jpeg', current = ++this.revision;
    const isCurrent = () => !this.disposed && current === this.revision;
    this.pending = true;
    try {
      let source: HTMLCanvasElement;
      if (texture?.complete && [texture.width, texture.height].every(n => Number.isSafeInteger(n) && n > 0)) {
        source = this.ports.canvas(); source.width = texture.width; source.height = texture.height;
        const context = source.getContext('2d');
        if (!context) throw Error('浏览器无法创建卡图画布。');
        context.save();
        try {
          if (texture.flipY) { context.translate(0, texture.height); context.scale(1, -1); }
          context.drawImage(texture.image, 0, 0, texture.width, texture.height);
        } finally { context.restore(); }
      } else source = await this.ports.render(code);
      if (!isCurrent()) return null;
      let working = source;
      if (size.length > 1 && size.slice(0, 2).every(v => Number.isSafeInteger(v) && v > 0)
        && (size[0] !== source.width || size[1] !== source.height)) {
        working = this.ports.canvas(); working.width = size[0]; working.height = size[1];
        const context = working.getContext('2d');
        if (!context) throw Error('浏览器无法创建卡图画布。');
        context.imageSmoothingEnabled = true;
        context.drawImage(source, 0, 0, working.width, working.height);
      }
      const blob = await new Promise<Blob>((resolve, reject) => working.toBlob(
        value => value ? resolve(value) : reject(Error('卡图编码失败，请重试。')), mime,
        format === '.jpg' ? sourceCardPictureSaveDefaults.quality : undefined,
      ));
      if (!isCurrent()) return null;
      if (blob.type !== mime || blob.size === 0) throw Error('浏览器未能生成所选格式的卡图。');
      const filename = `${code}${format}`, url = this.ports.createURL(blob);
      let registered = false;
      try {
        this.urls.set(url, this.ports.schedule(() => this.release(url)));
        registered = true;
        this.ports.download(url, filename);
      } catch (error) {
        if (registered) this.release(url); else this.ports.revokeURL(url);
        throw error;
      }
      return isCurrent() ? { filename, mime, width: working.width, height: working.height } : null;
    } catch (error) {
      if (!isCurrent()) return null;
      throw error;
    } finally { if (current === this.revision) this.pending = false; }
  }
}
