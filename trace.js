const $ = id => document.getElementById(id);
const target = [[1,0,1],[0,1,1],[1,1,0]];
const source = [[1,0,0],[0,1,0],[1,1,1],[0,0,1]];
const memory = [[1,1,0],[0,1,1],[1,0,-1],[1,-1,1]];
const Wq = [[1,0],[0,1],[1,1]], Wk = [[1,1],[0,1],[1,0]], Wv = [[1,0],[-1,1],[0,1]];
const transpose = a => a[0].map((_,j)=>a.map(row=>row[j]));
const dot = (u,v) => u.reduce((s,x,i)=>s+x*v[i],0);
const multiply = (a,b) => {const columns=transpose(b);return a.map(row=>columns.map(col=>dot(row,col)))};
function softmax(row){
  const max=Math.max(...row), e=row.map(x=>Math.exp(x-max));
  const sum=e.reduce((a,b)=>a+b);
  return e.map(x=>x/sum);
}
const fmt = x => x===-Infinity?'−∞':Number(x.toFixed(3)).toString();
function matrix(name,m,active=-1){
  return `<div><small>${name} · ${m.length}×${m[0].length}</small><table aria-label="${name}">${m.map((row,i)=>`<tr class="${i===active?'selected':''}">${row.map(v=>`<td>${fmt(v)}</td>`).join('')}</tr>`).join('')}</table></div>`;
}
function trace(){
  const mode=$('mode').value, i=+$('row').value;
  const x=mode==='encoder'?source:target, z=mode==='cross'?memory:x;
  const q=multiply(x,Wq), k=multiply(z,Wk), v=multiply(z,Wv);
  const scores=multiply(q,transpose(k)).map((row,r)=>row.map((s,j)=>mode==='self'&&j>r?-Infinity:s/Math.sqrt(2)));
  const a=scores.map(softmax), y=multiply(a,v);
  $('inputs').innerHTML=matrix(x===z?'X = Z':'X',x,i)+(x===z?'':matrix('Z',z));
  $('projections').innerHTML=matrix('WQ',Wq)+matrix('WK',Wk)+matrix('WV',Wv)+matrix('Q',q,i)+matrix('K',k)+matrix('V',v);
  $('dot').textContent=`Query ${i}: [${x[i]}] × WQ = [${q[i]}]. Against key 0: [${q[i]}] · [${k[0]}] / √2 = ${fmt(scores[i][0])}.`;
  $('scores').innerHTML=matrix('Masked logits',scores,i)+matrix('A',a,i);
  $('values').innerHTML=matrix('Y = AV',y,i);
  $('readout').textContent=`Row ${i}: `+a[i].map((w,j)=>`${fmt(w)} × [${v[j]}]`).join(' + ')+` ≈ [${y[i].map(fmt)}].`;
}
function setMode(){
  const old=$('row').value||'1';
  $('row').replaceChildren(...($('mode').value==='encoder'?source:target).map((_,i)=>new Option(i,i)));
  $('row').value=String(Math.min(+old,$('row').options.length-1));trace();
}
$('mode').onchange=setMode;$('row').onchange=trace;setMode();
function timeline(){
  const n=+$('step').value;
  const words=['est','bleu','.','〈EOS〉'];
  const name=['Encode','Prefill','Decode 1','Decode 2','Decode 3'][n];
  const input=['the · sky · is · blue','〈BOS〉 · le · ciel',...words.slice(0,3)][n];
  const rows=n===1?3:1, total=n+2;
  const body=n===0?'Build four source memory rows and project cross K/V. No target tokens have been processed.':
    `Per head: self scores ${rows} × ${total}; cross scores ${rows} × 4. Self cache: ${total} positions. Cross cache: 4 positions.`;
  const output=n===4?'Select 〈EOS〉 and stop. The end marker does not need a forward pass.':n?`Select “${words[n-1]}” from the final row.`:'Ready for the decoder.';
  $('timeline').innerHTML=`<h3>${name}</h3><p>Input: <strong>${input}</strong></p><p>${body}</p><p>${output}</p>`;
  $('prev').disabled=n===0;$('next').disabled=n===4;
}
$('step').oninput=timeline;
$('prev').onclick=()=>{$('step').stepDown();timeline()};$('next').onclick=()=>{$('step').stepUp();timeline()};timeline();
const links=[...document.querySelectorAll('nav a')];
function track(){let current=links[0];for(const a of links)if($(a.hash.slice(1)).getBoundingClientRect().top<145)current=a;for(const a of links)a.classList.toggle('active',a===current)}
window.addEventListener('scroll',track,{passive:true});track();
