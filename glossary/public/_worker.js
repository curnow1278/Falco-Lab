const origin = 'https://curnow1278.github.io';
const headers = {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply=(data,status=200)=>Response.json(data,{headers,status});
const fields='id,term,lesson,state,answer,created';
export default {async fetch(req,env){
  if(req.headers.has('Origin') && req.headers.get('Origin')!==origin) return reply({},403);
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST')return reply({},405);
  const route=new URL(req.url).pathname;
  const bridge=['/claim','/finish'].includes(route);
  const secret=bridge?env.BRIDGE_KEY:env.READER_KEY;
  if(!secret || req.headers.get('Authorization')!==`Bearer ${secret}`)return reply({},401);
  if(Number(req.headers.get('content-length'))>40000)return reply({},413);
  const b=await req.json().catch(()=>null);
  if(!b || typeof b!=='object')return reply({},400);
  const sql=(q,...args)=>args.length?env.DB.prepare(q).bind(...args):env.DB.prepare(q);
  const now=Date.now();
  if(route==='/claim'){
    // Never silently rebill a question after a crashed runner.
    await sql("UPDATE entries SET state='failed',lease=NULL WHERE state='working' AND started<?",now-240000).run();
    const row=await sql(`UPDATE entries SET state='working',started=?,lease=? WHERE id=(SELECT id FROM entries WHERE state='queued' ORDER BY id LIMIT 1) RETURNING id,term,lesson,lease`,now,crypto.randomUUID()).first();
    return reply(row);
  }
  if(route==='/finish'){
    const answer=typeof b.answer==='string'?b.answer.trim().slice(0,8000):'';
    const r=await sql("UPDATE entries SET answer=?,state=?,lease=NULL WHERE id=? AND lease=? AND state='working'",answer,answer?'ready':'failed',b.id,b.lease).run();
    return reply({updated:r.meta.changes});
  }
  if(route==='/list')return reply((await sql(`SELECT ${fields} FROM entries ORDER BY id DESC`).all()).results);
  if(route==='/add'){
    const term=typeof b.term==='string'?b.term.trim():'';
    if(!term || term.length>500 || !['00','01'].includes(b.lesson))return reply({},400);
    const key=term.normalize('NFC').replace(/\s+/g,' ');
    await sql('INSERT OR IGNORE INTO entries(term,normalized,lesson,created) VALUES(?,?,?,?)',term,key,b.lesson,now).run();
    return reply(await sql(`SELECT ${fields} FROM entries WHERE normalized=?`,key).first());
  }
  if(!Number.isSafeInteger(b.id))return reply({},400);
  if(route==='/retry')await sql("UPDATE entries SET state='queued' WHERE state='failed' AND id=?",b.id).run();
  else if(route==='/remove')await sql('DELETE FROM entries WHERE id=?',b.id).run();
  else return reply({},404);
  return reply({ok:true});
}};
