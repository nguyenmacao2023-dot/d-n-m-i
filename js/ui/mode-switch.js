import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { CHOICES, themeChoice } from '../core/theme.js';
import { SIZES, textSize } from '../core/text-size.js';

export const themeSwitch = () => html`<div class="mode-switch" role="group" aria-label="${t('theme.label')}">${CHOICES.map((c) => html`<button type="button" data-action="theme" data-id="${c}" aria-pressed="${String(themeChoice() === c)}">${t(`theme.${c}`)}</button>`)}</div>`;
export const sizeSwitch = () => html`<div class="mode-switch size-switch" role="group" aria-label="${t('size.label')}">${SIZES.map((c) => html`<button type="button" data-action="textSize" data-id="${c}" aria-pressed="${String(textSize() === c)}">${t(`size.${c}`)}</button>`)}</div>`;
