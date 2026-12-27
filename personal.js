let dragStart;
// A touch browser can synthesize mouseleave as the expanding circle covers HI.
// Keep it open until the next tap. Real mouse movement restores hover behavior.
const greeting = document.querySelector('#contact .js-hover');
let touchGreeting = false;
greeting.addEventListener('pointerdown', e => { touchGreeting = e.pointerType === 'touch'; });
greeting.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') touchGreeting = false;
});
greeting.addEventListener('mouseleave', e => {
  if (touchGreeting) e.stopImmediatePropagation();
}, true);
// Leave the contact link to the same click handler used for mouse and keyboard.
document.addEventListener('touchstart', event => {
  if (event.target.closest('#contact [data-panel]')) event.stopPropagation();
}, {capture:true, passive:true});
document.addEventListener('pointerdown', e => {dragStart=[e.clientX,e.clientY]},true);
document.addEventListener('click', e => {
  if (e.detail && e.target.closest('.s-my-way figure') && dragStart &&
    Math.hypot(e.clientX-dragStart[0],e.clientY-dragStart[1])>5) e.stopImmediatePropagation();
},true);
const panel = document.querySelector('#collection');
const frame = panel.querySelector('iframe');
const closePanel = () => panel.close();
panel.querySelector('button').onclick = closePanel;
panel.addEventListener('close', () => frame.removeAttribute('src'));
window.addEventListener('message', e => {
  if (e.source === frame.contentWindow && e.data === 'close-portfolio') closePanel();
});
document.addEventListener('click', e => {
  const link = e.target.closest('[data-panel]');
  if (!link || panel.open) return;
  e.preventDefault();
  e.stopPropagation();
  frame.src = 'collection.html?entry=' + link.dataset.panel +
    (document.documentElement.classList.contains('theme-contrasted') ? '' : '&theme=red');
  panel.showModal();
}, true);
document.addEventListener('keydown', e => {
  if (e.target.matches('[data-panel][role=button]') && ['Enter',' '].includes(e.key)) {
    e.preventDefault();
    e.target.click();
  }
});

const question = greeting.querySelector('.js-button');
question.addEventListener('keydown', event => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  if (greeting.classList.contains('is-active')) greeting.querySelector('[data-panel]').click();
  else greeting.dispatchEvent(new MouseEvent('mouseenter'));
});
