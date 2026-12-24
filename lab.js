const $ = id => document.getElementById(id);
function mask(){
  const p=+$('p').value,t=+$('t').value;
  $('pv').value=p; $('tv').value=t;
  const grid=$('grid');grid.replaceChildren();
  grid.style.gridTemplateColumns=`repeat(${1+p+t}, minmax(0,1fr))`;
  function cell(label, cls){const x=document.createElement(cls?'i':'span');x.className=cls||'';x.textContent=label;grid.append(x)}
  cell('');for(let j=0;j<p+t;j++)cell(j);
  for(let i=0;i<t;i++){
    cell(p+i);
    for(let j=0;j<p+t;j++)cell('',j>p+i?'off':j>i?'lost':'ok');
  }
  $('pairs').textContent=`${p*t} of ${p*t+t*(t+1)/2} valid pairs lost per head.`;
}
function budget(){
  const heads=+$('headsCount').value, batch=+$('batch').value, length=+$('length').value;
  const bytes=2*32*heads*128*2;
  $('bytes').value=`${bytes*length*batch/2**30} GiB total · ${bytes/1024} KiB per token per sequence`;
}
for(const id of ['p','t']) $(id).oninput=mask;
for(const id of ['headsCount','batch','length']) $(id).onchange=budget;
mask();budget();
function add(id,...values){const row=$(id).insertRow();for(const v of values)row.insertCell().textContent=v}
const faults={mask:'Upper-left mask',position:'Reset RoPE',stale:'Reused edited prefix'};
for(const [k,v] of Object.entries(measurements.errors))add('errors',faults[k]||k,v.toExponential(2));
const ms=([median,iqr])=>`${(median/1000).toFixed(2)} (${(iqr/1000).toFixed(2)})`;
for(const [p,f,c] of measurements.times)add('times',p,ms(f),ms(c),(f[0]/c[0]).toFixed(1)+'×');
$('env').textContent=`Intel Core Ultra 5 125H · PyTorch ${measurements.torch} · FP32 · one CPU thread · batch 1 · blocked_autorange ≥ 1 s per case. Frozen run, not timed in your browser.`;
const links=[...document.querySelectorAll('nav a')];
function track(){let active=links[0];for(const a of links)if($(a.hash.slice(1)).getBoundingClientRect().top<145)active=a;for(const a of links)a.classList.toggle('active',a===active)}
window.addEventListener('scroll',track,{passive:true});track();
