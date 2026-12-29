import {choices,drawer} from '../ui/controls.mjs';
// Keep the timing renderer independent while giving its controls the same shell.
const main=document.querySelector('main'),panel=document.createElement('aside');panel.id='tweaks';panel.setAttribute('aria-label','Timing study controls');panel.innerHTML='<div class="drawer-head"><strong>Light in motion.</strong><button id="pin" aria-pressed="false">Pin open</button><button id="close-panel" aria-label="Close controls">×</button></div>';
for(const selector of ['nav','.transport','.controls','details','.footnote'])panel.append(document.querySelector(selector));
document.body.append(panel);const trigger=document.createElement('button');trigger.id='reveal';trigger.textContent='Tune the motion';trigger.setAttribute('aria-controls','tweaks');document.body.append(trigger);document.body.classList.add('motion-studio');
for(const s of panel.querySelectorAll('select'))s.dataset.choices='';
const header=document.querySelector('header');header.innerHTML='<a class="wordmark" href="../cabinet-lab/">afterlight<span> / timing study</span></a><a href="../reader/">Reading room ↗</a>';
choices();drawer();
