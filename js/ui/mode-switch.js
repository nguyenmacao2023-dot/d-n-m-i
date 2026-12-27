import { t } from '../core/i18n.js';
import { html } from '../core/html.js';
import { CHOICES, themeChoice } from '../core/theme.js';

export const themeSwitch = () => html`<div class="mode-switch" role="group" aria-label="${t('theme.label')}">${CHOICES.map((c) => html`<button type="button" data-action="theme" data-id="${c}" aria-pressed="${String(themeChoice() === c)}">${t(`theme.${c}`)}</button>`)}</div>`;
