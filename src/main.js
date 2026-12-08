import { createApp } from './core/app.js';

const canvas = document.getElementById('scene');
const boot = document.getElementById('boot');
const label = document.getElementById('boot-label');
const bar = document.getElementById('boot-bar');

createApp(canvas, {
  progress(text, fraction) {
    if (text) label.textContent = text;
    bar.style.width = `${Math.round(fraction * 100)}%`;
  },
}).then(() => {
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 1000);
}).catch((err) => {
  console.error(err);
  boot.classList.add('failed');
  label.textContent = err && err.unsupported ? `This scene needs WebGL 2 with floating point render targets. ${err.message || ''}` : 'The scene could not start.';
  bar.parentElement.style.display = 'none';
});
