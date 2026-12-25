import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { getMode } from '../core/mode.js';

export const modeSwitch = () => html`<div class="mode-switch" role="group" aria-label="${t('mode.label')}">${['basic', 'advanced'].map((m) => html`<button type="button" data-action="mode" data-id="${m}" aria-pressed="${String(getMode() === m)}">${t(`mode.${m}`)}</button>`)}</div>`;
