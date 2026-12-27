/** Pass an immutable print canvas. Keep it available until the encoding
 * finishes, so a browser that blocks workers can still save the picture. */
export async function printPNG(paper: HTMLCanvasElement): Promise<Blob | null> {
  if (typeof Worker !== 'undefined' && typeof createImageBitmap === 'function' &&
      typeof OffscreenCanvas !== 'undefined' && typeof OffscreenCanvas.prototype.convertToBlob === 'function') {
    let worker: Worker | undefined, frame: ImageBitmap | undefined, timer = 0;
    try {
      frame = await createImageBitmap(paper);
      const encoder = worker = new Worker(new URL('./png.worker.ts', import.meta.url), {type:'module'});
      const result = new Promise<Blob | null>(resolve => {
        encoder.onmessage = e => resolve(e.data);
        encoder.onmessageerror = () => resolve(null);
        encoder.onerror = e => { e.preventDefault(); resolve(null); };
        timer = window.setTimeout(() => resolve(null), 5000);
      });
      encoder.postMessage(frame, [frame]);
      const file = await result;
      if (file instanceof Blob && file.type === 'image/png' && file.size) return file;
    } catch { /* Use the browser's built-in export below. */ }
    finally {
      clearTimeout(timer);
      worker?.terminate();
      frame?.close();
    }
  }
  return new Promise(resolve => paper.toBlob(resolve, 'image/png'));
}
