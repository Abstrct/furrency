/** Encode a single finished frame. A dedicated worker avoids waiting for
 * idle slices in the page while the player is still using the controls. */
self.onmessage = async ({data: frame}: MessageEvent<ImageBitmap>) => {
  try {
    const paper = new OffscreenCanvas(frame.width, frame.height);
    const bitmap = paper.getContext('bitmaprenderer');
    if (!bitmap) throw Error('No bitmap renderer');
    bitmap.transferFromImageBitmap(frame);
    self.postMessage(await paper.convertToBlob({type:'image/png'}));
  } catch {
    self.postMessage(null);
  } finally {
    frame.close();
  }
};

export {};
