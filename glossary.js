(()=>{
  const lesson=location.pathname.endsWith('lesson-00.html')?'00':'01';
  const storage='falco.glossary.v1';
  let key='',entries=[],timer,selected,revision=0;
  try{key=sessionStorage.getItem(storage)||localStorage.getItem(storage)||''}catch{}
  const box=document.createElement('div');box.className='gl-box';
  box.innerHTML=`<button id="gl-open" type="button">Glossary ↗</button>
    <form id="gl-ask"><input required maxlength="500" id="gl-term" aria-label="Ask about a term" placeholder="Term or question…" autocomplete="off"><button aria-label="Ask and save">↵</button></form>
    <span id="gl-line" role="status">Enter to ask · GPT-6.2 Sol high</span>`;
  document.querySelector('aside').prepend(box);
  const panel=document.createElement('dialog');panel.id='gl-panel';panel.setAttribute('aria-labelledby','gl-title');
  panel.innerHTML=`<div class="gl-head"><h2 id="gl-title">Glossary</h2><button id="gl-close" aria-label="Close glossary">×</button></div>
    <form id="gl-pair"><label>Private pairing code<input id="gl-code" required type="password" autocomplete="off" placeholder="Paste your pairing code"></label>
    <p>Use the code in <code>%USERPROFILE%\\.falco-lab\\pairing-code.txt</code> on your Falco computer. Keep it private. Any paired device can read and submit questions.</p>
    <label><input type="checkbox" id="gl-remember"> Remember on this trusted device</label><button>Connect</button></form>
    <div id="gl-tools"><input type="search" id="gl-search" placeholder="Search questions and explanations" aria-label="Search glossary"><button id="gl-lock">Disconnect</button></div>
    <p id="gl-status" role="status"></p><div id="gl-items"></div>`;
  document.body.append(panel);
  const el=id=>document.getElementById('gl-'+id);
  const status=text=>{el('status').textContent=text};
  const show=()=>{if(!panel.open)panel.showModal()};
  function lock(){
    revision++;clearTimeout(timer);key='';entries=[];selected=null;
    try{sessionStorage.removeItem(storage);localStorage.removeItem(storage)}catch{}
    el('open').textContent='Glossary ↗';
    el('items').replaceChildren();el('search').value='';el('pair').hidden=false;el('tools').hidden=true;
    el('line').textContent='Enter to ask · GPT-6.2 Sol high';status('');
  }
  async function api(route,data={}){
    const rev=revision;
    const res=await fetch('https://falco-glossary-1278.pages.dev/'+route,{method:'POST',credentials:'omit',redirect:'error',headers:{authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
    if(rev!==revision)throw Error('Disconnected');
    if(res.status===401){lock();throw Error('Check the pairing code.')}
    if(!res.ok)throw Error('Service unavailable. Please try again.');
    return res.json();
  }
  function render(){
    const query=el('search').value.trim().toLowerCase();
    const root=el('items');
    const expanded=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.entry));
    root.replaceChildren();
    const matches=entries.filter(e=>(e.term+' '+(e.answer||'')).toLowerCase().includes(query));
    if(!matches.length)root.textContent=entries.length?'No matches.':'Ask a question from the lesson sidebar to start your glossary.';
    matches.sort((a,b)=>Number(b.id===selected)-Number(a.id===selected));
    for(const item of matches){
      const card=document.createElement('details');card.dataset.entry=String(item.id);card.open=item.id===selected||expanded.has(String(item.id));
      const title=document.createElement('summary');title.textContent=item.term;
      const meta=document.createElement('small');meta.textContent=`Lesson ${item.lesson} · ${item.state} · GPT-6.2 Sol high`;
      const answer=document.createElement('p');answer.textContent=item.answer||({queued:'Saved. Waiting for the Falco computer to pick up this question.',working:'Writing an explanation…',failed:'No answer was returned. Retry when the runner is online.'})[item.state];
      card.append(title,meta,answer);
      for(const action of (item.state==='failed'?['retry','remove']:['remove'])){
        const button=document.createElement('button');button.textContent=action==='retry'?'Retry':'Delete';
        button.onclick=async()=>{
          if(action==='remove'&&!confirm('Delete this question and explanation from all devices?'))return;
          try{await api(action,{id:item.id});await refresh()}catch{status('Update failed. Reopen the glossary to retry.')}
        };card.append(button);
      }
      root.append(card);
    }
  }
  async function refresh(){
    clearTimeout(timer);const rev=revision;
    const rows=await api('list');if(rev!==revision)return;
    entries=rows;el('pair').hidden=true;el('tools').hidden=false;
    const pending=rows.filter(e=>['queued','working'].includes(e.state)).length;
    el('open').textContent=`Glossary · ${rows.length} ↗`;
    el('line').textContent=pending?`${pending} pending · tap Glossary to check`:'Enter to ask · GPT-6.2 Sol high';
    status(pending?`${pending} pending · saved across devices`:'');render();
    if(pending&&panel.open)timer=setTimeout(()=>refresh().catch(()=>status('Connection interrupted. Reopen to refresh.')),5000);
  }
  async function submit(){
    const term=el('term').value.trim();if(!term)return;
    status('Saving…');el('term').disabled=true;
    try{
      const item=await api('add',{term,lesson});selected=item.id;el('term').value='';el('search').value='';
      await refresh();panel.scrollTop=0;
    }catch(err){status(err.message==='Check the pairing code.'?err.message:'Could not confirm save. Reopen or submit again; duplicates are merged.')}
    finally{el('term').disabled=false}
  }
  el('pair').onsubmit=async e=>{
    e.preventDefault();key=el('code').value.trim();el('code').value='';status('Connecting…');
    try{await refresh()}catch{lock();status('Could not connect. Check your code and network.');return}
    try{(el('remember').checked?localStorage:sessionStorage).setItem(storage,key)}catch{}
    if(el('term').value.trim())await submit();
  };
  el('ask').onsubmit=e=>{e.preventDefault();show();if(key)submit();else el('code').focus()};
  el('open').onclick=()=>{show();if(key)refresh().catch(()=>status('Check your connection or pairing code.'))};
  el('close').onclick=()=>panel.close();panel.onclose=()=>{clearTimeout(timer);el('code').value=''};
  el('lock').onclick=()=>{lock();el('open').textContent='Glossary ↗'};
  el('search').oninput=render;
  el('pair').hidden=!!key;el('tools').hidden=!key;
})();
