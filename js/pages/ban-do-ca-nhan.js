// Bản đồ cá nhân (#/ban-do-cua-toi): người dùng tự gắn các điểm cần lưu ý, đính kèm 1 ảnh, đồng bộ tài khoản (nếu đã đăng nhập và có personal_pins.sql) và chia sẻ 1 chạm vào Nhóm.
import { t } from '../core/i18n.js';
import { html, raw, star, setInvalid } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { areaName, isDemo, hasFeature } from '../core/config.js';
import { formatDate, formatDistance as away } from '../core/format.js';
import { buildHash, parseHash, replaceRoute } from '../core/router.js';
import { inMacao, metres } from '../services/bus.js';
import { getUser } from '../services/session.js';
import { PIN_KINDS, MAX_LOCAL_PINS, MAX_TITLE, MAX_NOTE, isPinKind, pinKind, filterMyPins, pinToMapItem } from '../core/ban-do-ca-nhan.js';
import { loadPins, savePin, removePin, mergeLocalPins } from '../services/personal-map.js';
import { listGroups, shareGroupPin } from '../services/groups.js';
import { groupCat } from '../core/nhom.js';
import { createMap, preloadMap } from '../ui/map-view.js';
import { mapTabs } from '../ui/map-tabs.js';
import { pinBox, mountPin } from '../ui/pin-box.js';
import { photoPicker, mountPhotos } from '../ui/photos.js';
import { openDirections } from '../ui/directions.js';
import { openGate } from '../ui/auth.js';
import { openSheet, closeSheet, toast } from '../ui/overlay.js';
import { emptyState, notice } from '../ui/components.js';

const PATH = '/ban-do-cua-toi';
let here = null; // vị trí tạm của máy trong phiên mở app, không lưu, không gửi đi đâu

const kindLabel = (id) => t(`pm.kind.${id}`);
const farOf = (p) => (here ? metres(here, p) : null);

const pinBadge = (p) => {
  if (p.photo) return html`<img class="pm-thumb" src="${p.photo}" alt="${p.title}" loading="lazy">`;
  const k = pinKind(p.kind);
  return html`<span class="vm-nophoto is-${k.tone}"><span class="pm-face" aria-hidden="true">${k.face}</span></span>`;
};

const pinMeta = (p) => {
  const far = farOf(p);
  return html`<span class="vm-kind">${kindLabel(p.kind)}</span>
    <span class="vm-where">${icon('map-pin')}${areaName(p.area)}${far !== null && html` · ${away(far)}`}</span>
    ${p.remindOn && html`<span class="pm-remind">${icon('calendar')}${t('pm.remindOn', { date: formatDate(p.remindOn) })}</span>`}
    ${p.note && html`<p class="pm-note">${p.note}</p>`}`;
};

const shareBtn = (p) => hasFeature('nhom') && html`<button class="btn btn-small btn-quiet" data-share-group="${p.id}">${icon('share-2')}${t('pm.shareGroup')}</button>`;

const pinCard = (p, active) => html`<article class="card vm-card pm-card ${active ? 'is-on' : ''}" data-pin-card="${p.id}">
  <button class="vm-main" data-pick="${p.id}"><span class="vm-photo">${pinBadge(p)}</span>
    <span class="vm-text"><span class="pm-title-row"><b class="vm-name">${p.title}</b><span class="pm-lock">${icon('lock')}${t('pm.private')}</span></span>${pinMeta(p)}<span class="sr-only">${t('vm.showOnMap')}</span></span></button>
  <div class="vm-actions pm-actions">
    <button class="btn btn-small btn-primary" data-go="${p.id}">${icon('navigation')}${t('contact.directions')}</button>
    <button class="btn btn-small btn-quiet" data-edit="${p.id}">${icon('pencil')}${t('pm.edit')}</button>
    ${shareBtn(p)}
    <button class="btn btn-small btn-quiet" data-drop="${p.id}" aria-label="${t('pm.dropLabel', { name: p.title })}">${icon('trash-2')}${t('pm.drop')}</button>
  </div></article>`;

const pickCard = (p) => html`<button class="vm-x" data-unpick aria-label="${t('action.close')}">${icon('x')}</button>
  <div class="vm-pick-main">${pinBadge(p)}<div class="vm-text"><span class="pm-title-row"><b class="vm-name">${p.title}</b><span class="pm-lock">${icon('lock')}${t('pm.private')}</span></span>${pinMeta(p)}</div></div>
  <div class="vm-actions pm-actions">
    <button class="btn btn-small btn-primary" data-go="${p.id}">${icon('navigation')}${t('contact.directions')}</button>
    <button class="btn btn-small btn-quiet" data-edit="${p.id}">${icon('pencil')}${t('pm.edit')}</button>
    ${shareBtn(p)}
    ${p.sourceRef ? html`<a class="btn btn-small btn-quiet" href="${p.sourceRef}">${t('vm.details')}</a>`
      : html`<button class="btn btn-small btn-quiet" data-drop="${p.id}" aria-label="${t('pm.dropLabel', { name: p.title })}">${icon('trash-2')}${t('pm.drop')}</button>`}
  </div>`;

const syncBanner = (state) => {
  if (state.mode === 'cloud') {
    return html`${notice(t('pm.syncedNote', { max: state.max }))}
      ${state.pendingMergeCount > 0 && html`<div class="notice notice-warn pm-merge" data-merge-box>${icon('info')}<span>${t('pm.mergeAsk', { n: state.pendingMergeCount })}</span><button type="button" class="btn btn-small btn-primary" data-merge-pins>${t('pm.mergeBtn')}</button></div>`}`;
  }
  if (state.isDemo) return notice(t('pm.demoNote'));
  return html`${notice(t('pm.onlyHere'))}
    ${hasFeature('banDoDongBo') && !getUser() && html`<div class="pm-sync-bar"><button type="button" class="btn btn-small btn-quiet" data-action="login">${icon('log-in')}${t('pm.signInSync')}</button></div>`}`;
};

export async function myMapPage() {
  const title = t('pm.title');
  preloadMap();
  const initial = await loadPins();
  const readState = () => {
    const { loai = '', q = '', chon = '' } = parseHash().query;
    return { kind: isPinKind(loai) ? loai : '', q: q.slice(0, 60).trim(), chon };
  };
  const init = readState();

  return {
    title, nav: 'living',
    body: html`<div class="vm is-my-map"><h1 class="sr-only">${title}</h1>
      <section class="vm-stage" aria-label="${title}">
        <div class="vm-mapbox">
          <div class="vm-map" data-map><p class="vm-wait" role="status">${t('state.loading')}</p></div>
          <div class="vm-tools">
            <button data-here>${icon('locate-fixed')}<span>${t('vm.nearMe')}</span></button>
            <button data-whole aria-label="${t('area.all')}">${icon('map-pin')}<span>${t('area.all')}</span></button>
            <button class="pm-fab" data-add>${icon('plus')}<span>${t('pm.add')}</span></button>
          </div>
          <div class="vm-bad" data-bad role="status" hidden></div>
          <div class="vm-pick" data-chosen aria-live="polite" hidden></div>
        </div>
        <div class="vm-bar">
          <button class="icon-btn vm-back" data-action="back" data-fallback="#/ban-do" aria-label="${t('action.back')}">${icon('chevron-left')}</button>
          <form class="searchbar vm-search" role="search" data-pm-search>${icon('search')}<input type="search" name="q" value="${init.q}" placeholder="${t('pm.search')}" aria-label="${t('pm.search')}" autocomplete="off" maxlength="60"><button type="button" class="vm-x" data-x aria-label="${t('vm.clear')}" ${init.q ? '' : raw('hidden')}>${icon('x')}</button></form>
        </div>
        <div class="vm-tabs-row">${mapTabs('mine')}</div>
        <nav class="vm-groups vm-chips" aria-label="${t('pm.filter')}" data-pm-chips></nav>
        <p class="notice notice-warn vm-note" data-note role="status" hidden></p>
      </section>
      <div class="vm-sheet">
        <section class="vm-side">
          <div class="vm-head pm-head"><p class="bus-hint" data-count role="status"></p><button class="btn btn-small btn-primary" data-add>${icon('plus')}${t('pm.add')}</button></div>
          <div data-sync>${syncBanner(initial)}</div>
          <div data-list></div>
        </section>
      </div>
    </div>`,
    mount(root, signal) {
      const $ = (s) => root.querySelector(s);
      const mapBox = $('.vm-mapbox');
      const stage = $('.vm-stage');
      const bad = $('[data-bad]');
      const note = $('[data-note]');
      const chosenBox = $('[data-chosen]');
      const chipsBox = $('[data-pm-chips]');
      const listBox = $('[data-list]');
      const syncBox = $('[data-sync]');
      const countBox = $('[data-count]');
      const form = $('[data-pm-search]');
      const clearX = $('[data-x]');

      let view = null;
      let mapSeq = 0;
      let mode = initial.mode;
      let maxPins = initial.max || MAX_LOCAL_PINS;
      let pendingMergeCount = initial.pendingMergeCount || 0;
      let pins = initial.pins;
      let found = [];
      let chosen = init.chon;

      const saveQuery = (more) => {
        const s = { ...readState(), ...more };
        replaceRoute(buildHash(PATH, { loai: s.kind, q: s.q, chon: s.chon }));
      };

      const say = (text) => {
        note.hidden = !text;
        note.innerHTML = text ? String(html`${icon('alert')}<span>${text}</span><button class="vm-x" data-close-note aria-label="${t('action.close')}">${icon('x')}</button>`) : '';
      };

      const paintSync = () => {
        syncBox.innerHTML = String(syncBanner({ mode, max: maxPins, pendingMergeCount, isDemo }));
      };

      const room = () => ({ top: 120, bottom: chosenBox.hidden ? 60 : Math.min(200, chosenBox.offsetHeight + 50), left: 0 });

      const paintChips = () => {
        const { kind } = readState();
        const counts = Object.fromEntries(PIN_KINDS.map((k) => [k.id, pins.filter((p) => p.kind === k.id).length]));
        chipsBox.innerHTML = String(html`<button class="vm-group" data-kind="" aria-pressed="${String(!kind)}"><b>${t('pm.all', { n: pins.length })}</b></button>
          ${PIN_KINDS.map((k) => html`<button class="vm-group is-${k.tone}" data-kind="${k.id}" aria-pressed="${String(kind === k.id)}"><i aria-hidden="true">${k.face}</i><b>${kindLabel(k.id)}${counts[k.id] > 0 ? ` (${counts[k.id]})` : ''}</b></button>`)}`);
      };

      const paintChosen = () => {
        const p = found.find((x) => x.id === chosen);
        chosenBox.hidden = !p;
        stage.classList.toggle('has-pick', Boolean(p));
        chosenBox.innerHTML = p ? String(pickCard(p)) : '';
      };

      const paintList = () => {
        const { kind, q } = readState();
        countBox.textContent = t('pm.count', { n: found.length, max: maxPins });
        if (!pins.length) {
          listBox.innerHTML = String(emptyState({ iconName: 'map-pin', title: t('pm.empty'), text: t('pm.emptyText'), action: html`<button class="btn btn-primary" data-add>${icon('plus')}${t('pm.add')}</button>` }));
          return;
        }
        if (!found.length) {
          listBox.innerHTML = String(emptyState({ iconName: 'search', title: t('vm.noMatch'), text: t('pm.noMatch'), action: html`<button class="btn btn-quiet" data-clear>${t('vm.clearAll')}</button>` }));
          return;
        }
        listBox.innerHTML = String(html`<div class="vm-list pm-list">${found.map((p) => pinCard(p, p.id === chosen))}</div>`);
        if (kind || q) countBox.textContent = t('pm.filtered', { n: found.length, total: pins.length });
      };

      const update = ({ fit = false } = {}) => {
        const { kind, q } = readState();
        found = filterMyPins(pins, { kind, q });
        if (chosen && !found.some((p) => p.id === chosen)) { chosen = ''; saveQuery({ chon: '' }); }
        paintSync();
        paintChips();
        paintChosen();
        paintList();
        if (view) {
          view.show(found.map(pinToMapItem), [], { q, pins: true });
          if (chosen) view.pick(chosen, { move: fit });
          else if (fit && found.length) view.fit();
        }
      };

      const reloadPins = async ({ fit = false } = {}) => {
        const loaded = await loadPins();
        if (!mapBox.isConnected || signal.aborted) return;
        mode = loaded.mode;
        maxPins = loaded.max;
        pendingMergeCount = loaded.pendingMergeCount || 0;
        pins = loaded.pins;
        update({ fit });
      };

      const pick = (id, move = false) => {
        chosen = id && found.some((p) => p.id === id) ? id : '';
        saveQuery({ chon: chosen });
        paintChosen();
        paintList();
        view?.pick(chosen || null, { move });
      };

      const tiles = (ok) => {
        bad.hidden = ok;
        bad.innerHTML = ok ? '' : String(html`${icon('wifi-off')}<span>${t(view ? 'vm.tilesBad' : 'vm.mapBad')}</span><button class="btn btn-small btn-quiet" data-map-retry>${t('action.retry')}</button>`);
      };

      async function start() {
        const seq = (mapSeq += 1);
        try {
          const made = await createMap($('[data-map]'), {
            onPick: (id) => pick(id),
            onTiles: tiles,
            room,
          });
          if (!made || !mapBox.isConnected || signal.aborted || seq !== mapSeq) return;
          view = made;
          $('.vm-wait')?.remove();
          view.show(found.map(pinToMapItem), [], { q: readState().q, pins: true });
          if (here) view.here(here);
          if (chosen) view.pick(chosen, { move: true });
          else if (found.length) view.fit();
        } catch (error) { console.error(error); if (mapBox.isConnected && seq === mapSeq) tiles(false); }
      }

      const openPinForm = (existing = null) => {
        if (!existing && pins.length >= maxPins) {
          toast(t(mode === 'cloud' ? 'pm.err.fullCloud' : 'pm.err.full', { max: maxPins }), 'error');
          return;
        }
        const startAt = existing ? { lat: existing.lat, lng: existing.lng } : here ? { lat: here.lat, lng: here.lng } : null;
        const pickedKind = existing?.kind ?? (readState().kind || 'luu-y');
        const sheet = openSheet(t(existing ? 'pm.editTitle' : 'pm.addTitle'), html`<form class="form pm-form" novalidate data-pin-form>
          <div class="field" data-field="pin" role="group" aria-label="${t('pm.location')}">
            <span>${t('pm.location')}${star(t('form.required'))}</span>
            <small>${t('pm.locationHint')}</small>
            ${pinBox()}
            <em class="error"></em>
          </div>
          <label class="field" data-field="title">
            <span>${t('pm.name')}${star(t('form.required'))}</span>
            <input name="title" maxlength="${MAX_TITLE}" autocomplete="off" value="${existing?.title ?? ''}" placeholder="${t('pm.namePh')}">
            <em class="error"></em>
          </label>
          <div class="field" data-field="kind" role="group" aria-label="${t('pm.kindLabel')}">
            <span>${t('pm.kindLabel')}</span>
            <div class="pick-grid pm-kinds">${PIN_KINDS.map((k) => html`<label><input type="radio" name="kind" value="${k.id}" ${k.id === pickedKind ? 'checked' : ''}><span><i aria-hidden="true">${k.face}</i>${kindLabel(k.id)}</span></label>`)}</div>
            <em class="error"></em>
          </div>
          <label class="field" data-field="note">
            <span>${t('pm.note')}</span>
            <textarea name="note" rows="3" maxlength="${MAX_NOTE}" placeholder="${t('pm.notePh')}">${existing?.note ?? ''}</textarea>
            <em class="error"></em>
          </label>
          <div class="field" data-field="photo">
            <span>${t('pm.photo')}</span>
            ${photoPicker(t('pm.addPhoto'))}
            <small>${t(mode === 'cloud' ? 'pm.photoHintCloud' : 'pm.photoHintLocal')}</small>
          </div>
          <label class="field" data-field="date">
            <span>${t('pm.remind')}</span>
            <input type="date" name="remindOn" value="${existing?.remindOn ?? ''}">
            <em class="error"></em>
          </label>
          <p class="notice pm-privacy">${icon('lock')}<span><b>${t('pm.private')}.</b> ${t(mode === 'cloud' ? 'pm.privateHintCloud' : 'pm.privateHint')}</span></p>
          <em class="error" role="alert" data-problem></em>
          <div class="btn-row sheet-stick">
            <button type="button" class="btn btn-quiet" data-action="close-sheet">${t('action.close')}</button>
            <button type="submit" class="btn btn-primary" data-submit>${t(existing ? 'pm.saveEdit' : 'pm.save')}</button>
          </div>
        </form>`);

        // mountPin dùng cùng createMap nên sẽ hủy bản đồ nền hiện tại; xóa tham chiếu view trước và dựng lại khi đóng bảng.
        mapSeq += 1;
        view = null;
        sheet.addEventListener('close', () => {
          if (mapBox.isConnected && !signal.aborted) start();
        }, { once: true });

        const f = sheet.querySelector('[data-pin-form]');
        const submitBtn = f.querySelector('[data-submit]');
        const media = mountPhotos(f, existing?.photo ? [existing.photo] : [], {
          max: 1,
          maxSide: mode === 'cloud' ? 1000 : 480,
          button: submitBtn,
        });
        const setErr = (name, text = '') => {
          const box = f.querySelector(`[data-field=${name}]`);
          if (!box) return;
          const errEl = box.querySelector('.error');
          if (errEl) errEl.textContent = text;
          const ctl = box.querySelector('input, textarea');
          if (ctl) setInvalid(ctl, Boolean(text));
        };
        const pin = mountPin(f, {
          at: startAt,
          onPut: () => setErr('pin'),
          onError: (text) => setErr('pin', text),
        });
        f.querySelector('[name=title]').addEventListener('input', () => setErr('title'));
        f.querySelector('[name=remindOn]').addEventListener('input', () => setErr('date'));

        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (submitBtn.disabled) return;
          const data = new FormData(f);
          const spot = pin.at();
          const titleVal = String(data.get('title') ?? '').trim();
          const remindOn = String(data.get('remindOn') ?? '').trim();
          setErr('pin'); setErr('title'); setErr('date');
          f.querySelector('[data-problem]').textContent = '';

          if (!spot) { setErr('pin', t('pm.err.pin')); return; }
          if (!titleVal) { setErr('title', t('pm.err.title')); f.querySelector('[name=title]').focus(); return; }

          const chosenPhoto = media.length ? (media[0].startsWith('data:') ? media[0] : undefined) : '';
          submitBtn.disabled = true;
          const saved = await savePin({
            id: existing?.id,
            title: titleVal,
            kind: String(data.get('kind') ?? 'luu-y'),
            note: String(data.get('note') ?? ''),
            lat: spot.lat,
            lng: spot.lng,
            remindOn,
            sourceRef: existing?.sourceRef ?? '',
            photo: chosenPhoto,
          }, existing);
          submitBtn.disabled = false;
          if (!saved.ok) {
            if (saved.error === 'title') setErr('title', t('pm.err.title'));
            else if (saved.error === 'pin') setErr('pin', t('pm.err.pin'));
            else if (saved.error === 'date') setErr('date', t('pm.err.date'));
            else if (saved.error === 'full') f.querySelector('[data-problem]').textContent = t(saved.mode === 'cloud' ? 'pm.err.fullCloud' : 'pm.err.full', { max: saved.max });
            else f.querySelector('[data-problem]').textContent = saved.message || t('pm.err.storage');
            return;
          }
          mode = saved.mode;
          maxPins = saved.max;
          pins = existing ? pins.map((p) => (p.id === saved.pin.id ? saved.pin : p)) : [saved.pin, ...pins];
          chosen = saved.pin.id;
          if (readState().kind && readState().kind !== saved.pin.kind) saveQuery({ kind: '', chon: chosen });
          else saveQuery({ chon: chosen });
          update();
          closeSheet();
          toast(t(existing ? 'pm.updated' : 'pm.saved'));
        });
      };

      const openShareToGroup = async (p) => {
        if (!isDemo && !getUser()) { openGate(t('grp.signInShare')); return; }
        const { items } = await listGroups({ mine: true }).catch(() => ({ items: [] }));
        const joined = items.filter((g) => g.my_status === 'active');
        if (!joined.length) {
          openSheet(t('pm.shareGroupTitle'), html`<p class="sheet-text">${t('pm.shareNoGroup')}</p>
            <div class="btn-row"><button type="button" class="btn btn-quiet" data-action="close-sheet">${t('action.close')}</button><a class="btn btn-primary" href="#/nhom" data-action="close-sheet">${t('pm.goGroups')}</a></div>`);
          return;
        }
        const sheet = openSheet(t('pm.shareGroupTitle'), html`<form class="form" novalidate data-share-form>
          <p class="sheet-text">${t('pm.shareGroupHint', { name: p.title })}</p>
          <label class="field"><span>${t('pm.pickGroup')}</span>
            <select name="groupId">${joined.map((g) => html`<option value="${g.id}">${groupCat(g.category).face} ${g.name}</option>`)}</select></label>
          <label class="field"><span>${t('pm.note')}</span>
            <textarea name="note" rows="2" maxlength="${MAX_NOTE}">${p.note ?? ''}</textarea></label>
          <div class="btn-row"><button type="button" class="btn btn-quiet" data-action="close-sheet">${t('action.close')}</button><button type="submit" class="btn btn-primary" data-send>${icon('share-2')}${t('pm.shareConfirm')}</button></div>
        </form>`);
        const f = sheet.querySelector('[data-share-form]');
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = f.querySelector('[data-send]');
          btn.disabled = true;
          const groupId = f.elements.groupId.value;
          try {
            await shareGroupPin(groupId, { title: p.title, kind: p.kind, note: f.elements.note.value, lat: p.lat, lng: p.lng, area: p.area });
            closeSheet();
            toast(t('pm.sharedToGroup'));
          } catch (error) {
            btn.disabled = false;
            toast(error?.message || t('error.generic'), 'error');
          }
        });
      };

      const askDelete = (p) => {
        const sheet = openSheet(t('pm.dropQ'), html`<p class="sheet-text">${t('pm.dropText', { name: p.title })}</p>
          <div class="btn-row"><button type="button" class="btn btn-quiet" data-action="close-sheet">${t('action.keep')}</button><button type="button" class="btn btn-danger" data-yes>${t('pm.drop')}</button></div>`);
        sheet.querySelector('[data-yes]').addEventListener('click', async () => {
          const res = await removePin(p);
          if (!res.ok) { toast(t('error.generic'), 'error'); return; }
          pins = pins.filter((x) => x.id !== p.id);
          if (chosen === p.id) chosen = '';
          saveQuery({ chon: chosen });
          closeSheet();
          update();
          toast(t('pm.dropped'));
        });
      };

      let timer;
      const runSearch = () => {
        const q = form.elements.q.value.trim();
        clearX.hidden = !q;
        saveQuery({ q });
        update({ fit: Boolean(q) });
      };
      form.elements.q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(runSearch, 180); });
      form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); runSearch(); form.elements.q.blur(); });
      clearX.addEventListener('click', () => { form.elements.q.value = ''; runSearch(); form.elements.q.focus(); });

      $('[data-here]').addEventListener('click', (e) => {
        const b = e.currentTarget;
        const fail = (key) => { b.disabled = false; say(t(key)); };
        if (!navigator.geolocation) { fail('vm.noGeo'); return; }
        b.disabled = true;
        navigator.geolocation.getCurrentPosition(({ coords }) => {
          b.disabled = false;
          if (!mapBox.isConnected) return;
          const at = { lat: coords.latitude, lng: coords.longitude };
          if (!inMacao(at)) { fail('vm.outside'); return; }
          here = at;
          say('');
          view?.here(at);
          paintChosen();
          paintList();
        }, (error) => fail(error.code === 1 ? 'vm.denied' : 'vm.geoFailed'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
      });

      $('[data-whole]').addEventListener('click', () => { pick(null); view?.home(); });

      $('.vm').addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if ('add' in b.dataset) openPinForm(null);
        else if ('mergePins' in b.dataset) {
          b.disabled = true;
          const res = await mergeLocalPins();
          if (!res.ok) { b.disabled = false; toast(res.message || t('error.generic'), 'error'); return; }
          pendingMergeCount = 0;
          pins = res.pins;
          update({ fit: true });
          toast(t('pm.merged', { n: res.added }));
        } else if ('kind' in b.dataset) { saveQuery({ kind: b.dataset.kind, chon: '' }); chosen = ''; update({ fit: true }); }
        else if (b.dataset.pick) { pick(b.dataset.pick, true); window.scrollTo({ top: 0, behavior: 'instant' }); }
        else if (b.dataset.go) { const p = pins.find((x) => x.id === b.dataset.go); if (p) openDirections({ lat: p.lat, lng: p.lng, name: p.title }); }
        else if (b.dataset.edit) { const p = pins.find((x) => x.id === b.dataset.edit); if (p) openPinForm(p); }
        else if (b.dataset.shareGroup) { const p = pins.find((x) => x.id === b.dataset.shareGroup); if (p) openShareToGroup(p); }
        else if (b.dataset.drop) { const p = pins.find((x) => x.id === b.dataset.drop); if (p) askDelete(p); }
        else if ('unpick' in b.dataset) pick(null);
        else if ('clear' in b.dataset) { form.elements.q.value = ''; clearX.hidden = true; saveQuery({ kind: '', q: '', chon: '' }); chosen = ''; update({ fit: true }); }
        else if ('closeNote' in b.dataset) say('');
        else if ('mapRetry' in b.dataset) { bad.hidden = true; if (view) view.retry(); else start(); }
      });

      update();
      start();
      void reloadPins;
    },
  };
}
