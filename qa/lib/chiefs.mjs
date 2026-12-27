// Reuse the running game's module instances, including Vite's version query.
// All replacements are discarded with this page. No vault or stored orders.
export async function fixtures(attach) {
  const load = async path => {
    const src = performance.getEntriesByType('resource').map(r => new URL(r.name))
      .find(u => u.origin === location.origin && u.pathname.endsWith('/src/' + path + '.ts'));
    if (!src) throw Error('Missing dev module ' + path);
    return import(src.href);
  };
  const { wallet } = await load('wallet/wallet'), { txq } = await load('wallet/queue');
  const { empire } = await load('game/empire'), { enlisting } = await load('game/enlist');
  const { typeOf } = await load('data/catalogue'), { welcomeFestival } = await load('game/lantern');
  if (wallet.active || txq.jobs.length) throw Error('Expected an isolated guest');
  const playerId = '1-11', address = 'qa-only', paw = {index:0,address,label:'Juniper'}, accounts = [];
  let ticket;
  window.orders = window.reads = 0;
  const forbid = () => { window.orders++; throw Error('Unexpected live action'); };
  for (const key of ['createInstant','signMessage','revealPhrase','setAccount','key']) wallet[key] = forbid;
  txq.enqueue = forbid;
  (await load('core/leader')).leader.want = () => {};
  (await load('net/clan')).clan.ready = async () => null;
  (await load('net/roster')).roster.load = async () => null;
  (await load('chain/lcd')).lcd.list = async () => [{id:'0-5'},{id:'0-12'}];
  (await load('pow/pow')).pow.discover = () => {};
  empire.watch = empire.unwatch = empire.sync = () => {};
  empire.refresh = async () => { window.reads++; };
  Object.defineProperties(wallet, {
    accounts:{value:accounts}, state:{get:()=>accounts.length?'unlocked':'empty'},
    unlocked:{get:()=>!!accounts.length && !window.locked}, backedUp:{value:true},
  });
  Object.defineProperties(enlisting, {
    current:{get:()=>ticket}, running:{get:()=>ticket?.status==='running'},
  });
  function chief(n, name) {
    const planetId = '2-'+n, king = {id:'5-'+n,typeId:1,type:typeOf(1),health:6,built:true,online:true,ambit:'land',defenders:[]};
    return {playerId:'1-'+n,name,account:0,planetId,fleetId:'9-'+n,readAt:Date.now(),online:true,
      fleet:{commandStruct:king.id,locationId:planetId,status:'onStation',landSlots:'2'},
      planet:{Planet:{id:planetId,owner:'1-'+n,landSlots:'3'},gridAttributes:{ore:'8'}},
      structs:new Map([[king.id,king]]),ore:n===11?0:4,lastAction:99,readHeight:100,
      capacity:20000000n,connectionCapacity:0n,load:0n,structsLoad:0n,alpha:0n,retained:0n};
  }
  const me = chief(11, 'Juniper'), rival = chief(22, 'Prickle');
  const job = (name,status,extra={}) => ({
    playerId,id:name,label:name,account:0,signer:address,status,updatedAt:Date.now(),
    msgs:[{typeUrl:'/structs.structs.Msg'+name,value:{creator:address,fleetId:me.fleetId}}],...extra,
  });
  window.show = phase => {
    if (!accounts.length) accounts.push(paw);
    txq.jobs = [];
    if (phase==='waiting' || phase==='resumed') {
      ticket = {index:0,status:'running',name:paw.label,guildName:'Cherry',steps:['WAIT CLAN'],resumed:phase==='resumed'};
    } else if (phase==='chief' || phase==='emptyMap') {
      welcomeFestival(playerId);
      paw.playerId = playerId;
      empire.players.set(playerId,{...me,planetId:'',planet:null,fleet:null,structs:new Map()});
    } else if (phase==='miss') {
      ticket.status='done';
      empire.players.delete(playerId);
    } else if (['waitingRoam','signing','pending','success'].includes(phase)) {
      ticket.status='done';
      txq.jobs=[job('PlanetExplore',phase==='waitingRoam'?'queued':phase)];
    } else if (phase==='den') {
      empire.players.set(playerId,me);
      empire.players.set(rival.playerId,rival);
    } else if (phase==='charge' || phase==='beat') {
      txq.jobs=[job('StructBuildInitiate','waiting',{waitReason:phase==='charge'?'charging 2/5':'next bell'})];
    } else if (['failed','unfinished','retreat','defeat','empty','loot'].includes(phase)) {
      const status = {retreat:5,defeat:1,unfinished:2}[phase] ?? 3;
      const events = [{type:'EventRaid',data:{fleetId:me.fleetId,planetId:rival.planetId,status}}];
      if (phase==='loot') events.push({type:'EventOreTheft',data:{thiefPlayerId:playerId,victimPlayerId:rival.playerId,amount:'4'}});
      txq.jobs=[job(phase==='retreat'?'FleetMove':'PlanetRaidComplete',phase==='failed'?'failed':'success',
        {height:phase==='loot'?201:200,events})];
    } else if (phase!=='preview' && phase!=='paw') throw Error('Unknown fixture '+phase);
    wallet.emit();
    txq.emitLocal();
    empire.emit();
  };
  if (attach) await attach({me,rival,paw,job,load,typeOf,txq,empire});
}
