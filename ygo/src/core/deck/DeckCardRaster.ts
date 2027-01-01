import { resourceObjectURL } from '../resources/ResourceLoader';
/** Rasterizes the displayed card into MainTex and CardImageLoader's 175px name crop.
 * Browser glyph rasterization is separate from Unity TMP pixel equivalence. */
export async function rasterDeckCard(
  source: SVGSVGElement | (() => SVGSVGElement),
  signal?: AbortSignal,
): Promise<{ face: HTMLCanvasElement; name: HTMLCanvasElement }> {
  const currentSvg = () => typeof source === 'function' ? source() : source;
  signal?.throwIfAborted();
  await document.fonts.ready;
  signal?.throwIfAborted();
  const imageCache = new Map<string, Promise<HTMLImageElement>>();
  const images = new Map<string, HTMLImageElement>();
  // The displayed href can still be pending while verified source bytes load.
  const imageURL = (image: Element) => image.getAttribute('data-resource-url') ?? image.getAttribute('href')!;
  // Another visible copy can supply the SVG if the first one scrolls away during loading.
  function loadImages(svg: SVGSVGElement) {
    for (const image of svg.querySelectorAll('image')) {
      const url = imageURL(image);
      if (imageCache.has(url)) continue;
      imageCache.set(url, resourceObjectURL(url).then(sourceURL => {
        signal?.throwIfAborted();
        return new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          const stop = () => {
            img.onload = img.onerror = null;
            signal?.removeEventListener('abort', abort);
          };
          const abort = () => { stop(); reject(signal?.reason); };
          signal?.addEventListener('abort', abort, { once: true });
          img.crossOrigin = 'anonymous';
          img.onload = () => { stop(); images.set(url, img); resolve(img); };
          img.onerror = () => { stop(); reject(Error(`无法读取卡面 ${url}`)); };
          img.src = sourceURL;
        });
      }));
    }
    return Promise.all(imageCache.values());
  }
  let svg = currentSvg();
  // Copies normally have identical artwork. Recheck if the active copy changed while loading.
  do {
    await loadImages(svg);
    signal?.throwIfAborted();
    svg = currentSvg();
  } while ([...svg.querySelectorAll('image')].some(image => !images.has(imageURL(image))));
  const face=document.createElement('canvas');face.width=724;face.height=1054;
  const ctx=face.getContext('2d')!;
  const name=document.createElement('canvas');name.width=724;name.height=175;
  const nameCtx=name.getContext('2d')!;
  const num=(e:Element,k:string,fallback=0)=>Number(e.getAttribute(k)??fallback);
  for(const element of [...svg.querySelectorAll('image,text,foreignObject')]) {
    if(element.tagName==='image') {
      const img=images.get(imageURL(element))!;
      const x=num(element,'x'),y=num(element,'y'),w=num(element,'width'),h=num(element,'height');
      const opacityAttr=element.getAttribute('opacity');
      const clipAttr=element.getAttribute('data-clip-rect');
      const clipped=!!clipAttr || opacityAttr!==null;
      if(clipped) {
        ctx.save();
        if(clipAttr) {
          const [cx,cy,cw,ch]=clipAttr.split(',').map(Number);
          if(cw>0 && ch>0) { ctx.beginPath(); ctx.rect(cx,cy,cw,ch); ctx.clip(); }
        }
        if(opacityAttr!==null) ctx.globalAlpha=Number(opacityAttr);
      }
      if(element.getAttribute('preserveAspectRatio')?.includes('slice')) {
        const ratio=Math.max(w/img.width,h/img.height),sw=w/ratio,sh=h/ratio;
        ctx.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,x,y,w,h);
      } else ctx.drawImage(img,x,y,w,h);
      if(clipped) ctx.restore();
    } else if(element.tagName==='text') {
      const text=element.textContent?.trim()??'', size=num(element,'font-size',20),style=getComputedStyle(element);
      const stroke=element.getAttribute('stroke'), strokeWidth=num(element,'stroke-width',0);
      const draw=(target:CanvasRenderingContext2D,color:string,outline=false)=>{
        target.save();target.font=`${element.getAttribute('font-weight')??'normal'} ${size}px ${style.fontFamily}`;
        target.fillStyle=color;target.textAlign=element.getAttribute('text-anchor')==='middle'?'center':element.getAttribute('text-anchor')==='end'?'right':'left';
        const tx=num(element,'x'), ty=num(element,'y'), maxW=num(element,'textLength',10000);
        if(outline && stroke && strokeWidth>0) {
          target.strokeStyle=stroke; target.lineWidth=strokeWidth; target.lineJoin='round';
          target.strokeText(text,tx,ty,maxW);
        }
        target.fillText(text,tx,ty,maxW);target.restore();
      };
      draw(ctx,element.getAttribute('fill')??'#000',true);
      if(element.getAttribute('y')==='103') draw(nameCtx,'white');
    } else {
      const div=element.firstElementChild as HTMLElement;if(!div)continue;
      const style=getComputedStyle(div),rect=svg.getBoundingClientRect(),factor=724/rect.width;
      const walker=document.createTreeWalker(div,NodeFilter.SHOW_TEXT);let node:Node|null;
      ctx.save();ctx.beginPath();ctx.rect(num(element,'x'),num(element,'y'),num(element,'width'),num(element,'height'));ctx.clip();
      ctx.font=`${style.fontSize} ${style.fontFamily}`;ctx.fillStyle=style.color;
      const descent=ctx.measureText('国Ag').actualBoundingBoxDescent;
      while((node=walker.nextNode()))for(let i=0;i<(node.textContent?.length??0);i++) {
        const char=node.textContent![i];if(/[\r\n]/.test(char))continue;
        const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+1);const r=range.getBoundingClientRect();
        if(r.width)ctx.fillText(char,(r.left-rect.left)*factor,(r.bottom-rect.top)*factor-descent);
      }
      ctx.restore();
    }
  }
  return {face,name};
}
