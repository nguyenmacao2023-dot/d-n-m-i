import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { getMode } from '../core/mode.js';
import { CHOICES, themeChoice } from '../core/theme.js';

export const modeSwitch = () => html`<div class="mode-switch" role="group" aria-label="${t('mode.label')}">${['basic', 'advanced'].map((m) => html`<button type="button" data-action="mode" data-id="${m}" aria-pressed="${String(getMode() === m)}">${t(`mode.${m}`)}</button>`)}</div>`;

export const themeSwitch = () => html`<div class="mode-switch" role="group" aria-label="${t('theme.label')}">${CHOICES.map((c) => html`<button type="button" data-action="theme" data-id="${c}" aria-pressed="${String(themeChoice() === c)}">${t(`theme.${c}`)}</button>`)}</div>`;
