import {createBrowserHost} from './web-shell.mjs';

window.desktop = createBrowserHost();
document.body.dataset.platform = 'browser';
document.querySelector('#monitor').value = 'dec-vt100';

const heading = document.createElement('div');
heading.id = 'web-heading';
heading.innerHTML = '<h1>Afterlight</h1><span>Browser terminal demo</span>';
document.body.prepend(heading);

const footer = document.createElement('footer');
footer.id = 'web-help';
footer.innerHTML = `
  <div class="web-commands" aria-label="Example commands">
    <span>Try</span>
    <button type="button" data-command="ls">ls</button>
    <button type="button" data-command="cd ~/demos">cd ~/demos</button>
    <button type="button" data-command="cat ~/readme.txt">cat ~/readme.txt</button>
  </div>
  <div class="web-links">
    <span>Simulated shell</span>
    <button type="button" id="web-type">Type a command</button>
    <a href="https://github.com/jokkebk/afterlight">Source</a>
    <a href="https://codeandlife.com/2026/12/26/i-put-my-terminal-inside-a-crt/">Write-up</a>
  </div>`;
document.body.append(footer);

const deck = document.querySelector('#deck');
const measure = () => {
  const size = element => Math.ceil(element.getBoundingClientRect().height);
  const height = size(heading)+size(deck)+size(footer);
  const css = document.body.style;
  const reservation = height+'px';
  if(css.getPropertyValue('--web-reserved')===reservation)return;
  css.setProperty('--web-reserved',reservation);
  css.setProperty('--web-panel-top',size(heading)+size(deck)+8+'px');
  window.dispatchEvent(new Event('resize'));
};
const observer = new ResizeObserver(measure);
for(const element of [heading,deck,footer])observer.observe(element);
measure();

try {
  const terminal = await import('./terminal.mjs');
  footer.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    terminal.term.focus();
    if(button.dataset.command)terminal.term.input('\x15'+button.dataset.command+'\r',true);
  });
} catch (error) {
  heading.insertAdjacentText('beforeend',' · Demo could not start. Try reloading.');
  throw error;
}
