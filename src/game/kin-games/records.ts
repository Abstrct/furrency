/** One device record per Paw and game. The original Star Drop keys stay valid. */
type RecordBook={day:number; best:number; today:number; attempts:number};
const scores=new Map<string,RecordBook>();
const valid=(n:unknown,max:number)=>typeof n==='number' && Number.isSafeInteger(n) && n>=0 && n<=max;
export const gameDay = () => Math.floor(Date.now()/86_400_000);

export function recordBook(game:string,limit=999999) {
  const key=(owner:string)=>'furrency.'+game+'.v1.'+owner;

  function read(owner:string,day:number) {
    let current=scores.get(key(owner));
    try {
      const saved=JSON.parse(localStorage.getItem(key(owner))||'null');
      if(saved && valid(saved.day,100_000_000) && valid(saved.attempts,Number.MAX_SAFE_INTEGER) &&
          valid(saved.best,limit) && valid(saved.today,saved.best) && (!current || saved.day>current.day ||
            (saved.day===current.day && saved.attempts>=current.attempts)))current=saved;
    }catch{ /* Play remains available without storage. */ }
    return current?.day===day?{...current}:{day,best:current?.best??0,today:0,attempts:0};
  }

  function finish(owner:string,day:number,score:number) {
    if(!valid(score,limit))throw Error('Invalid score');
    const old=read(owner,day);
    const record={day,best:Math.max(old.best,score),today:Math.max(old.today,score),attempts:old.attempts+1};
    scores.set(key(owner),record);
    let saved=true;
    try{localStorage.setItem(key(owner),JSON.stringify(record));}catch{saved=false;}
    return {old,record,saved};
  }
  return {read,finish};
}
