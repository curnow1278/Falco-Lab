const $ = id => document.getElementById(id);
const lessons = [...document.querySelectorAll('[data-title]')];
const done = new Set();
try { for (const l of lessons) if(localStorage.getItem('falco.1.'+l.id)) done.add(l.id); } catch {}
lessons.forEach((l,i)=>{
  l.insertAdjacentHTML('afterbegin',`<b>LESSON 0${i+1} / 04</b><h1>${l.dataset.title}</h1>`);
  l.insertAdjacentHTML('beforeend',`<a class="next" href="#${lessons[i+1]?.id || 'lab'}">Finish & continue →</a>`);
  l.querySelector('.next').onclick=()=>{
    done.add(l.id);
    try { localStorage.setItem('falco.1.'+l.id,'1'); } catch {}
  };
});
function route(){
  const pages=[...document.querySelectorAll('section')];
  const page=pages.find(p=>p.id===location.hash.slice(1)) || $('home');
  for(const p of pages) p.hidden=p!==page;
  for(const a of document.querySelectorAll('nav a')){
    if(a.hash==='#'+(lessons.includes(page)?'home':page.id)) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  $('list').innerHTML=lessons.map((l,i)=>`<a class="card" href="#${l.id}"><i>0${i+1}</i><div><strong>${l.dataset.title}</strong><small>${l.dataset.sub}</small></div><span>${done.has(l.id)?'✓':'›'}</span></a>`).join('');
  $('progress').textContent=`${done.size} / 4 complete`;
  document.title=page.querySelector('h1').textContent+' · Falco Lab';
  window.scrollTo(0,0);
}
window.onhashchange=route;
route();
const vocab=['red','blue','is','the','color','of','?'];
const promptWords=color=>['the','color','is',color,'?'];
for(const word of promptWords('red')){
  const b=document.createElement('button'); b.textContent=word;
  b.onclick=()=>{
    for(const t of $('tokens').children)t.setAttribute('aria-pressed',t===b);
    $('lookup').textContent=`“${word}” → ID ${vocab.indexOf(word)}`;
  };
  $('tokens').append(b);
}
$('tokens').children[3].click();
function lookup(){
  $('matrix').textContent=promptWords($('word').value).map(w=>`${w.padEnd(6)} ID ${vocab.indexOf(w)}   [${['red','blue','?'].map(t=>Number(w===t)).join(', ')}]`).join('\n');
}
$('word').onchange=lookup;lookup();
const softmax=xs=>{const ex=xs.map(Math.exp);const sum=ex.reduce((a,b)=>a+b);return ex.map(x=>x/sum)};
const pct=x=>(100*x).toFixed(1)+'%';
function bars(id,labels,values){
  $(id).innerHTML=labels.map((w,i)=>`<div class="bar"><span>${w}</span><div><i style="width:${pct(values[i])}"></i></div>${pct(values[i])}</div>`).join('');
}
function experiment(){
  const color=$('color').value,q=Number($('q').value);
  const attention=softmax([0,0,0,2*q,0]);
  const logit=4*attention[3];
  const probs=softmax(vocab.map(w=>w===color?logit:0));
  $('strength').textContent=q.toFixed(1);
  bars('positions',promptWords(color),attention);bars('predictions',vocab,probs);
  $('result').textContent=`Greedy choice: ${color} (${pct(Math.max(...probs))}).`;
  $('math').textContent=`The color key is 2, so its score is ${q} × 2 = ${(q*2).toFixed(1)}. The other four scores are zero. After softmax the color gets ${pct(attention[3])} of the attention. Our output layer multiplies that weight by 4, giving a logit of ${logit.toFixed(2)}. The other six logits are zero. A second softmax gives the probabilities above.`;
}
$('q').oninput=$('color').onchange=experiment;
$('reset').onclick=()=>{$('color').value='red';$('q').value=2;experiment()};experiment();
const questions=[
 ['A vocabulary has 10,000 entries. Each embedding has 512 numbers. What shape comes back for 20 tokens?',['10,000 × 512','20 × 512','20 × 10,000'],1,'The lookup selects 20 rows and keeps all 512 columns.'],
 ['How much memory does that full table use in FP32?',['20.48 MB','5.12 MB','40.96 MB'],0,'10,000 × 512 × 4 bytes = 20,480,000 bytes.'],
 ['If “bank” has the same ID in two sentences, when can surrounding words change its representation?',['At the initial token lookup','During contextual attention'],1,'The lookup returns the same row. Attention can read different earlier words.'],
 ['The question mark gives red 93.2% attention. Does that guarantee a 93.2% chance of predicting red?',['Yes','No'],1,'Attention weights positions. Prediction probabilities come from a different softmax over vocabulary logits.'],
 ['When is the first next-token distribution available?',['At the end of prefill','Only after feeding the first generated token back in'],0,'The last prompt row already supplies logits for the first generated token.'],
 ['Append one token to five cached positions. How many keys can its query read?',['Only one','Five','Six'],2,'The cache supplies five keys, and the new position supplies one more.']
];
function review(){
  const solved=new Set();$('quiz').replaceChildren();
  function tally(){$('score').textContent=`${solved.size} / ${questions.length} correct`+(solved.size===questions.length?' · Unit complete!':'')}
  questions.forEach(([question,options,answer,why],i)=>{
    const card=document.createElement('article');card.innerHTML=`<strong>${i+1}. ${question}</strong>`;
    const feedback=document.createElement('p');feedback.setAttribute('role','status');
    options.forEach((text,j)=>{
      const b=document.createElement('button');b.textContent=text;card.append(b);
      b.onclick=()=>{
        for(const other of card.querySelectorAll('button'))other.className='';
        b.className=j===answer?'right':'wrong';
        if(j===answer)solved.add(i);else solved.delete(i);
        feedback.textContent=(j===answer?'Correct. ':'Try again. ')+why;tally();
      };
    });card.append(feedback);$('quiz').append(card);
  });tally();
}
$('again').onclick=()=>{review();window.scrollTo(0,0)};review();
