const params = new URLSearchParams(location.search);
const entry = params.get('entry');
const sectionKey = entry?.startsWith('shot') ? 'snapshots' : /^photo\d$/.test(entry) ? 'photos' : entry === 'double' ? 'maths' : entry;
const target = document.getElementById(sectionKey);
const current = target?.closest('section');
if (current) {
  document.querySelectorAll('main > section').forEach(s => { s.hidden = s !== current });
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    if (link.hash === '#top') link.onclick = e => {e.preventDefault(); parent.postMessage('close-portfolio','*')};
    else link.onclick = e => {
      e.preventDefault();
      params.set('entry',link.hash.slice(1));
      params.set('theme',document.body.classList.contains('theme-dark')?'red':'white');
      location.search=params;
    };
  });
  document.querySelector('.nav-links a[href="#'+current.id+'"]')?.classList.add('active');
  requestAnimationFrame(() => {
    if (target !== current) target.scrollIntoView({block:'center',behavior:'instant'});
    if (entry === 'double') document.querySelector('[aria-label="Add a vertex"]').click();
    if (/^photo\d$/.test(entry)) document.querySelectorAll('.photo-card a')[Number(entry.at(-1))]?.click();
    if (/^shot\d$/.test(entry)) stepReel(Number(entry.at(-1)));
  });
}
window.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !document.querySelector('dialog[open]')) parent.postMessage('close-portfolio','*');
});
