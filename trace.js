const $ = id => document.getElementById(id);
const fmt = n => String(+n.toFixed(3));
const vec = a => `[${a.map(fmt).join(', ')}]`;
const percent = n => (100*n).toFixed(1)+'%';
const words = ['the','sky','is','blue'];
const x = [[1,1,0]], z = [[0,1,0],[1,0,1],[0,-1,0],[-1,1,1]];
const Wq = [[1,1],[1,-1],[0,1]], Wk = [[1,0],[0,1],[1,0]], Wv = [[1,0],[0,1],[0,1]];
const dot = (u,v) => u.reduce((s,n,i)=>s+n*v[i],0);
const transpose = a => a[0].map((_,j)=>a.map(row=>row[j]));
const mul = (a,b) => a.map(r=>transpose(b).map(c=>dot(r,c)));
const q=mul(x,Wq)[0];
function softmax(row){
  const max=Math.max(...row), e=row.map(v=>Math.exp(v-max));
  const sum=e.reduce((a,b)=>a+b);
  return e.map(v=>v/sum);
}
function matrix(name,m,col=-1,sky=false){
  return `<div class="matrix"><small>${name}</small><table aria-label="${name}">${m.map((r,i)=>`<tr>${r.map((n,j)=>`<td class="${j===col||sky&&i===1?'selected':''}">${fmt(n)}</td>`).join('')}</tr>`).join('')}</table></div>`;
}
function column(j){
  $('project').innerHTML=matrix('le · X',x)+' × '+matrix('WQ',Wq,j)+' = '+matrix('Query',[q],j);
  $('calculation').textContent=x[0].map((n,i)=>`${n} × (${Wq[i][j]})`).join(' + ')+` = ${q[j]}`;
  for(let i=0;i<2;i++)$('col'+i).setAttribute('aria-pressed',i===j);
}
$('col0').onclick=()=>column(0);$('col1').onclick=()=>column(1);column(0);
function diagram(weights,hero=false){
  const cx=[64,192,320,448], ink=hero?'white':'#1d1d1f';
  const colors=hero?['#82dfff','#1a9eff','#67e1cf','#ffb46b']:['#768a9b','#0071e3','#768a9b','#768a9b'];
  const svg=words.map((word,i)=>{
    const a=weights[i], pos=cx[i];
    return `<path d="M${pos} 66 C${pos} 143 256 107 256 186" fill="none" stroke="${colors[i]}" opacity="${0.42+a*0.58}" stroke-width="${1.2+a*23}"/><rect x="${pos-49}" y="4" width="98" height="38" rx="19" fill="${hero?'#222a32':i===1?'#dcedff':'#eeeef0'}"/><text x="${pos}" y="30" fill="${ink}" font-weight="600">${word}</text><text x="${pos}" y="62" font-size="17" fill="${hero?colors[i]:ink}">${percent(a)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 512 235" role="img" aria-label="Cross-attention into le: ${words.map((w,i)=>w+' '+percent(weights[i])).join(', ')}" text-anchor="middle" font-size="21">${svg}<rect x="168" y="185" width="176" height="44" rx="22" fill="${hero?'#fff':'#1d1d1f'}"/><text x="256" y="214" font-weight="600" fill="${hero?'#1d1d1f':'white'}">le · query</text></svg>`;
}
function experiment(){
  const k=mul(z,Wk), v=mul(z,Wv);
  k[1][0]=+$('key').value;v[1][0]=+$('value').value;
  $('kout').textContent=k[1][0];$('vout').textContent=v[1][0];
  const scores=k.map(r=>dot(q,r)/Math.sqrt(q.length)),a=softmax(scores),y=mul([a],v)[0];
  $('routes').innerHTML=diagram(a);
  if(!$('heroGraph').children.length)$('heroGraph').innerHTML=diagram(a,true)+'<div>One query. Four source words. One weighted sum.</div>';
  $('mix').innerHTML=`<div><small>Weight on sky</small><strong>${percent(a[1])}</strong></div><div><small>Output vector Y</small><strong>${vec(y)}</strong></div>`;
  $('why').textContent=`The key ${vec(k[1])} gives sky a score of ${fmt(scores[1])}. Its contribution to the first output coordinate is ${fmt(a[1])} × ${v[1][0]} ≈ ${fmt(a[1]*v[1][0])}. Blue contributes ${fmt(-a[3])}; the other two contribute zero.`;
  $('matrices').innerHTML=matrix('Z',z,-1,true)+matrix('WK',Wk)+matrix('WV',Wv)+matrix('K',k,-1,true)+matrix('V',v,-1,true);
  $('mathRow').innerHTML=`<div class="eq">Scores = ${vec(scores)}<br>A = ${vec(a)}<br>Y = ${a.map((w,j)=>`${fmt(w)} × ${vec(v[j])}`).join(' + ')}<br>≈ ${vec(y)}</div>`;
}
$('key').oninput=$('value').oninput=experiment;
$('resetHead').onclick=()=>{$('key').value=2;$('value').value=1;experiment()};experiment();
function masks(){
  const causal=$('causal').checked,padding=$('padding').checked;
  const logits=[0,1,2,3].map(i=>causal&&i>0||padding&&i>1?-Infinity:0);
  const a=softmax(logits);
  $('maskplot').innerHTML=['le','ciel','PAD','PAD'].map((w,i)=>`<div class="${a[i]?'on':''}"><div><span style="height:${100*a[i]}%"></span></div><strong>${w}</strong>${a[i]?percent(a[i]):'Hidden'}</div>`).join('');
  $('verdict').textContent=causal?(padding?'Only “le” is visible. The target answer and both filler slots are blocked.':'No change here. Both PAD slots are already to the right of “le”, so causality hides them too.'):padding?'The padding is gone, but “le” can still see its answer, “ciel”. This visibility is fine for an encoder, not for next-token training.':'Half the weight goes to filler. Another quarter goes straight to the answer. Both problems are visible now.';
  $('maskmath').textContent=`softmax([${logits.map(n=>n===0?'0':'−∞').join(', ')}]) = ${vec(a)}`;
}
$('causal').onchange=$('padding').onchange=masks;masks();
function timeline(){
  const n=+$('step').value;
  const words=['est','bleu','.','〈EOS〉'];
  const name=['Encode','Prefill','Decode 1','Decode 2','Decode 3'][n];
  const input=['the · sky · is · blue','〈BOS〉 · le · ciel',...words.slice(0,3)][n];
  const rows=n===1?3:1, total=n+2;
  const body=n===0?'Build four source memory rows and project cross K/V. No target tokens have been processed.':
    `Per head: self scores ${rows} × ${total}; cross scores ${rows} × 4. Self cache: ${total} positions. Cross cache: 4 positions.`;
  const output=n===4?'Select 〈EOS〉 and stop. The end marker does not need a forward pass.':n?`Select “${words[n-1]}” from the final row.`:'Ready for the decoder.';
  const strip=(label,tokens,count,old)=>`<small>${label}</small><div class="strip">${tokens.map((word,i)=>`<span class="${i>=count?'empty':i<old?'kept':'fresh'}">${i<count?word:'·'}</span>`).join('')}</div>`;
  $('timeline').innerHTML=`<h3>${name}</h3><p>Input: <strong>${input}</strong></p>`+strip('Cross K/V',['the','sky','is','blue'],4,n?4:0)+strip('Self K/V',['BOS','le','ciel','est','bleu','.'],n?total:0,n>1?total-1:0)+`<div class="meta">Blue = computed now · Gray = reused</div><p>${body}</p><p>${output}</p>`;
  $('prev').disabled=n===0;$('next').disabled=n===4;
}
$('step').oninput=timeline;
$('prev').onclick=()=>{$('step').stepDown();timeline()};$('next').onclick=()=>{$('step').stepUp();timeline()};timeline();
function visibility(change=false){
  const call=$('call').value, target=['BOS','le','ciel'];
  const queries=call==='encoder'?words:target, keys=call==='self'?target:words;
  if(change){const previous=Math.min(queries.length-1,Number($('query').value||1));
    $('query').replaceChildren(...queries.map((word,i)=>new Option(word,i)));$('query').value=previous;}
  const row=+$('query').value;
  const visible=(i,j)=>call!=='self'||j<=i;
  $('visibility').innerHTML='<table><thead><tr><th>Q ↓</th>'+keys.map(w=>`<th>${w}</th>`).join('')+'</tr></thead><tbody>'+queries.map((w,i)=>`<tr class="${row===i?'focus':''}"><th>${w}</th>${keys.map((_,j)=>`<td>${visible(i,j)?'●':'×'}</td>`).join('')}</tr>`).join('')+'</tbody></table>';
  $('visibleText').textContent=`${queries.length} × ${keys.length} scores. “${queries[row]}” can read ${keys.filter((_,j)=>visible(row,j)).join(', ')}.`;
}
$('call').onchange=()=>visibility(true);$('query').onchange=()=>visibility();visibility(true);
function prefix(){
  const early=$('layoutChoice').value==='early';
  const blocks=[['Policy',200],['Tools',1800],['Task',400],['Screen',600]];
  const boundary=early?1:3;blocks.splice(boundary,0,['Clock',1]);
  const sum=list=>list.reduce((s,item)=>s+item[1],0);
  const kept=sum(blocks.slice(0,boundary)),total=sum(blocks);
  $('promptMap').innerHTML='<div class="blocks">'+blocks.map(([name,count],i)=>`<span class="${i<boundary?'cached':''}">${name}<br>${count}</span>`).join('')+`</div><progress max="${total}" value="${kept}" aria-label="Reusable tokens"></progress>`;
  $('savings').textContent=`${kept} of ${total} positions reusable (${percent(kept/total)}). Prefill ${total-kept} positions again.`;
}
$('layoutChoice').onchange=prefix;prefix();
const links=[...document.querySelectorAll('nav a')];
function track(){let current=links[0];for(const a of links)if($(a.hash.slice(1)).getBoundingClientRect().top<145)current=a;for(const a of links)a.classList.toggle('active',a===current)}
window.addEventListener('scroll',track,{passive:true});track();
