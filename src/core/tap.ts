/** A menu interaction should never wait for the audio device. Prepare a tiny
 * mono tap in memory and let the media element open its output asynchronously.
 * Once gameplay has a running Web Audio graph the usual sounds take over. */
export type Tap='tap'|'pop'|'stamp';
const clips=new Map<Tap,HTMLAudioElement>();
let current:HTMLAudioElement|undefined;
let expiry:number|undefined;

function synthesize(sound:Tap) {
  const rate=22050;
  const [start,end,duration,volume]=sound==='pop'?[420,900,.12,.22]:
    sound==='stamp'?[155,56,.18,.32]:[760,760,.05,.1];
  const count=Math.round(duration*rate);
  let phase=0;
  return waveFile(rate,count,i=>{
    const t=i/count;
    const attack=Math.min(1,i/(rate*.008));
    const wave=sound==='tap'?2/Math.PI*Math.asin(Math.sin(phase)):Math.sin(phase);
    const envelope=volume*attack*Math.exp(-6*t)*(1-t);
    phase+=2*Math.PI*start*(end/start)**t/rate;
    return wave*envelope;
  });
}

function waveFile(rate:number,count:number,sample:(i:number)=>number) {
  const bytes=new Uint8Array(44+count*2);
  const view=new DataView(bytes.buffer);
  const tag=(offset:number,text:string)=>{
    for(let i=0;i<text.length;i++)bytes[offset+i]=text.charCodeAt(i);
  };
  tag(0,'RIFF');view.setUint32(4,bytes.length-8,true);tag(8,'WAVEfmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);
  view.setUint16(32,2,true);view.setUint16(34,16,true);
  tag(36,'data');view.setUint32(40,count*2,true);
  for(let i=0;i<count;i++) {
    const value=Math.min(1,Math.max(-1,sample(i)));
    view.setInt16(44+2*i,Math.round(value*32767),true);
  }
  let raw='';
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return 'data:audio/wav;base64,'+btoa(raw);
}

function stopTap() {
  clearTimeout(expiry);
  current?.pause();
  current=undefined;
}

function allowed() {
  return typeof Audio!=='undefined'&&!document.hidden&&navigator.userActivation?.hasBeenActive!==false;
}

export function playTap(sound:Tap) {
  if(!allowed())return;
  try {
    let clip=clips.get(sound);
    if(!clip) {
      clip=new Audio(synthesize(sound));
      clips.set(sound,clip);
    }
    stopTap();
    current=clip;
    clip.currentTime=0;
    // Do not let a late audio device play a click long after navigation.
    expiry=window.setTimeout(stopTap,350);
    void clip.play().catch(()=>{ /* The browser may decline incidental sounds. */ });
  } catch { /* Navigation works without an audio device. */ }
}

// A browser can block for seconds opening its first live AudioContext. With
// music off, render the same short game effects in memory, once per sound.
// Keep a bounded cache for games whose pitch changes with a scoring streak.
const effects=new Map<string,HTMLAudioElement>();
const playing=new Map<HTMLAudioElement,number>();
const pending=new Set<string>();
let generation=0;
function release(clip:HTMLAudioElement) {
  clearTimeout(playing.get(clip));
  clip.pause();
  playing.delete(clip);
}

export function stopEffects() {
  generation++;
  stopTap();
  playing.forEach((_,clip)=>release(clip));
}

export async function playEffect(key:string,duration:number,draw:(c:BaseAudioContext)=>void) {
  if(!allowed()||pending.has(key))return;
  const token=generation;
  const start=performance.now();
  try {
    let clip=effects.get(key);
    if(!clip) {
      if(pending.size>=3)return;
      pending.add(key);
      try {
        const rate=24000;
        const ctx=new OfflineAudioContext(1,Math.ceil(duration*rate),rate);
        draw(ctx);
        const data=(await ctx.startRendering()).getChannelData(0);
        if(token!==generation||!allowed())return;
        clip=new Audio(waveFile(rate,data.length,i=>data[i]));
        const media=clip;
        media.onended=media.onerror=()=>release(media);
        if(effects.size===16)effects.delete(effects.keys().next().value!);
      } finally {
        pending.delete(key);
      }
    }
    effects.delete(key);
    effects.set(key,clip);
    if(performance.now()-start>250)return;
    if(playing.has(clip))release(clip);
    if(playing.size>=3)release(playing.keys().next().value!);
    clip.currentTime=0;
    const sound=clip;
    const late=window.setTimeout(()=>release(sound),350);
    playing.set(sound,late);
    // Another play of the same clip can reject the earlier play promise.
    try {
      await sound.play();
      if(playing.get(sound)===late) {
        clearTimeout(late);
        // A stalled device can accept playback and then stop advancing its clock.
        playing.set(sound,window.setTimeout(()=>release(sound),duration*1000+250));
      }
    } catch {
      if(playing.get(sound)===late)release(sound);
    }
  } catch { /* A declined sound must never prevent a turn. */ }
}
