/** One device record per Paw and game. The original Star Drop keys stay valid. */
type RecordBook={day:number; best:number; today:number; attempts:number};
const scores=new Map<string,RecordBook>();
const listeners=new Set<()=>void>();
const valid=(n:unknown,max:number)=>typeof n==='number' && Number.isSafeInteger(n) && n>=0 && n<=max;
const utcDay=86_400_000;
export const gameDay = () => Math.floor(Date.now()/utcDay);

/** The Den also shows daily progress when a round starts from a friend
 * card. Same-tab finishes don't emit a browser storage event. */
export function watchGameScores(changed:()=>void){
  const storage=(e:StorageEvent)=>{
    if(!e.key || e.key.startsWith('furrency.star-drop.') || e.key.startsWith('furrency.kin-game.'))changed();
  };
  const stop=watchGameDay(changed);
  listeners.add(changed);
  window.addEventListener('storage',storage);
  return ()=>{
    listeners.delete(changed);
    window.removeEventListener('storage',storage);
    stop();
  };
}

/** One wake-up at midnight, also catch up when returning from a suspended tab. */
export function watchGameDay(changed:()=>void) {
  let day=gameDay(),timer=0;
  function check(){
    window.clearTimeout(timer);
    const prev=day,now=Date.now();
    day=Math.floor(now/utcDay);
    timer=window.setTimeout(check,(day+1)*utcDay-now);
    if(day!==prev)changed();
  }
  window.addEventListener('focus',check);
  document.addEventListener('visibilitychange',check);
  check();
  return ()=>{
    window.clearTimeout(timer);
    window.removeEventListener('focus',check);
    document.removeEventListener('visibilitychange',check);
  };
}

export function recordBook(game:string,limit=999999) {
  const key=(owner:string)=>'furrency.'+game+'.v1.'+owner;

  function latest(owner:string) {
    let current=scores.get(key(owner));
    try {
      const saved=JSON.parse(localStorage.getItem(key(owner))||'null');
      if(saved && valid(saved.day,100_000_000) && valid(saved.attempts,Number.MAX_SAFE_INTEGER) &&
          valid(saved.best,limit) && valid(saved.today,saved.best)){
        if(!current)return {day:saved.day,best:saved.best,today:saved.today,attempts:saved.attempts} as RecordBook;
        const newer=saved.day>current.day?saved:current;
        current={day:newer.day,best:Math.max(current.best,saved.best),
          today:saved.day===current.day?Math.max(current.today,saved.today):newer.today,
          attempts:saved.day===current.day?Math.max(current.attempts,saved.attempts):newer.attempts};
      }
    }catch{ /* Play remains available without storage. */ }
    return current;
  }

  function forDay(current:RecordBook|undefined,day:number) {
    return current?.day===day?{...current}:{day,best:current?.best??0,today:0,attempts:0};
  }

  function read(owner:string,day:number) {
    return forDay(latest(owner),day);
  }

  function watch(owner:string,changed:()=>void){
    const stop=watchGameDay(changed);
    const storage=(e:StorageEvent)=>{if(e.key===null||e.key===key(owner))changed();};
    window.addEventListener('storage',storage);
    return ()=>{stop();window.removeEventListener('storage',storage);};
  }

  function finish(owner:string,day:number,score:number) {
    if(!valid(score,limit))throw Error('Invalid score');
    const current=latest(owner),old=forDay(current,day),best=Math.max(old.best,score);
    // A challenge stays on the day it began, even across a long pause.
    // If another tab already played a newer day, only the best can change.
    const record=current && current.day>day && current.day<=gameDay() ? {...current,best} :
      {day,best,today:Math.max(old.today,score),attempts:Math.min(Number.MAX_SAFE_INTEGER,old.attempts+1)};
    scores.set(key(owner),record);
    let saved=true;
    try{localStorage.setItem(key(owner),JSON.stringify(record));}catch{saved=false;}
    for(const changed of listeners)changed();
    return {old,record,saved};
  }
  return {read,finish,watch};
}
