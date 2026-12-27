import {readFile} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';

// Chrome may reserve the final name with an empty file before writing it.
export async function downloadedPNG(path) {
  for(let i=0;i<100;i++) {
    try {
      const bytes=await readFile(path);
      if(bytes.length>=32 && bytes.toString('hex',0,8)==='89504e470d0a1a0a' &&
        bytes.subarray(-12).toString('hex')==='0000000049454e44ae426082') return bytes;
    } catch(error) { if(error.code!=='ENOENT') throw error; }
    await wait(80);
  }
  throw Error('No complete PNG download at '+path);
}
