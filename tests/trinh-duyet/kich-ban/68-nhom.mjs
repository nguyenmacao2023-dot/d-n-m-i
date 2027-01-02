// Nhóm tương trợ (#/nhom, #/nhom/:id): tạo nhóm mở/duyệt, bài viết, hẹn gặp, chia tiền, liên thông Bản đồ cá nhân, chế độ chạy thử khi chưa có SQL và bố cục 320px/360px năm ngôn ngữ.
import { WHO } from '../may-chu-gia.mjs';
import { LIVE } from '../khung.mjs';

const slides = (page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const smallTargets = (page) => page.evaluate(() => [...document.querySelectorAll('.grp-page button, .grp-page a, .grp-detail button, .grp-detail a')]
  .filter((el) => {
    if (el.closest('.leaflet-control-attribution, .maplibregl-ctrl-attrib')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && Math.round(r.height) < 44;
  })
  .map((el) => `${el.tagName}:${el.innerText.trim().slice(0, 20)}:${Math.round(el.getBoundingClientRect().height)}`));

export default [
  ['Nhóm mở: đi từ Cộng đồng sang Nhóm, tạo nhóm, tham gia, ghim bài, tạo kèo có bản đồ, điểm danh và sang Chia tiền; liên thông 2 chiều với Bản đồ cá nhân', async (x) => {
    const lan = await x.open('#/kham-pha?tab=cong-dong', { user: WHO.lan, width: 390 });
    await lan.locator('.feed-kinds [data-groups-tab]').click();
    await lan.waitForFunction(() => location.hash.startsWith('#/nhom'));
    await lan.locator('.grp-head [data-create-group]').click();
    const createForm = lan.locator('#sheet[open] [data-grp-create]');
    await createForm.waitFor();
    await createForm.locator('[name=name]').fill('Hội nhậu Taipa cuối tuần');
    await createForm.locator('input[name=category][value=nhau]').check({ force: true });
    await createForm.locator('[name=join_mode]').selectOption('open');
    await createForm.locator('[name=description]').fill('Cuối tuần làm vài chai ăn lẩu');
    await createForm.locator('[data-submit]').click();
    await x.toast(lan, x.t('grp.created'));
    await lan.waitForFunction(() => /^#\/nhom\/[0-9a-f-]+$/i.test(location.hash));
    const groupId = await lan.evaluate(() => location.hash.split('/')[2].split('?')[0]);

    // Minh tham gia nhóm mở.
    const minh = await x.open(`#/nhom/${groupId}`, { user: WHO.minh, width: 390 });
    await minh.locator('[data-join-grp]').click();
    await x.toast(minh, x.t('grp.joinedToast'));
    await minh.locator('[data-post-form]').waitFor();

    // Lan đăng bài rồi ghim lên đầu.
    await lan.locator('[data-post-form] [name=content]').fill('Tối thứ 7 ai rảnh đi ăn lẩu?');
    await lan.locator('[data-post-form] [data-submit]').click();
    await x.toast(lan, x.t('grp.posted'));
    await lan.locator('[data-grp-post]').getByText('Tối thứ 7 ai rảnh đi ăn lẩu?').waitFor();
    await lan.locator('[data-pin-post]').first().click();
    await x.toast(lan, x.t('grp.pinnedToast'));
    await lan.locator('[data-grp-post].is-pinned').getByText(x.t('grp.pinned')).waitFor();

    // Minh tạo kèo hẹn gặp có ghim bản đồ.
    await minh.context().grantPermissions(['geolocation']);
    await minh.context().setGeolocation({ latitude: 22.1552, longitude: 113.5581, accuracy: 10 });
    await x.go(minh, `#/nhom/${groupId}?tab=hen-gap`);
    await minh.locator('[data-new-meetup]').click();
    const mForm = minh.locator('#sheet[open] [data-meetup-form]');
    await mForm.waitFor();
    await mForm.locator('[name=title]').fill('Lẩu cay Taipa');
    await mForm.locator('[name=maxPeople]').fill('4');
    await mForm.locator('[name=placeName]').fill('Quán Lẩu 68');
    await mForm.locator('.vm-pinbox .vm-wait').waitFor({ state: 'detached' });
    await mForm.locator('[data-here]').click();
    await mForm.locator('[data-at]').getByText(x.t('sug.placed')).waitFor();
    await mForm.locator('[data-submit]').click();
    await x.toast(minh, x.t('grp.meetupCreated'));
    await minh.locator('[data-meetup]').getByText('Lẩu cay Taipa').waitFor();

    // Lan điểm danh tham gia -> đủ 2 người -> bấm Chia tiền sang #/chia-tien?nguoi=2.
    await x.go(lan, `#/nhom/${groupId}?tab=hen-gap`);
    await lan.locator('[data-meetup] [data-rsvp]').click();
    await x.toast(lan, x.t('grp.rsvpJoined'));
    await lan.locator('[data-meetup]').getByText(x.t('grp.goingOf', { n: 2, max: 4 })).waitFor();
    await lan.locator('[data-meetup] a[href="#/chia-tien?nguoi=2"]').click();
    await lan.waitForFunction(() => location.hash === '#/chia-tien?nguoi=2');
    await lan.locator('[data-person]').first().waitFor();
    x.same(await lan.locator('[data-person]').count(), 2, 'Chia tiền phải mở đúng 2 người');

    // Liên thông 2 chiều: Lan chia sẻ ghim từ Bản đồ cá nhân vào nhóm.
    await x.s.rpc('save_personal_pin', {
      p_id: null,
      p: { title: 'Quán trà sữa ruột', kind: 'quan-quen', note: 'Ít đường ngon', lat: 22.156, lng: 113.559, area: 'taipa' },
    }, WHO.lan);
    await x.go(lan, '#/ban-do-cua-toi');
    await lan.locator('#main [data-pin-card]').getByText('Quán trà sữa ruột').waitFor();
    await lan.locator('#main [data-pin-card] [data-share-group]').first().click();
    const sForm = lan.locator('#sheet[open] [data-share-form]');
    await sForm.waitFor();
    await sForm.locator('[data-send]').click();
    await x.toast(lan, x.t('pm.sharedToGroup'));

    // Minh mở Bản đồ nhóm thấy cả ghim đã chia sẻ lẫn kèo hẹn gặp, rồi lưu về Bản đồ cá nhân.
    await x.go(minh, `#/nhom/${groupId}?tab=ban-do`);
    await minh.locator('.grp-map-wrap').getByText(x.t('grp.mapCount', { pins: 1, meetups: 1 })).waitFor();
    await minh.locator('[data-grp-pin]').getByText('Quán trà sữa ruột').waitFor();
    await minh.locator('[data-grp-pin] [data-save-to-mine]').first().click();
    await x.toast(minh, x.t('pm.savedPlace'));
    await x.go(minh, '#/ban-do-cua-toi');
    await minh.locator('#main [data-pin-card]').getByText('Quán trà sữa ruột').waitFor();
  }],
  ['Nhóm cần duyệt: khách bị khóa nội dung, Hoa xin vào chờ duyệt, Lan duyệt xong Hoa đăng bài được', async (x) => {
    const created = await x.s.rpc('group_create', {
      p: { name: 'Nhóm bạn thân Cotai', category: 'ban-be', area: 'cotai', join_mode: 'approval', description: 'Nhóm riêng cần duyệt' },
    }, WHO.lan);

    const guest = await x.open(`#/nhom/${created.id}`, { width: 390 });
    await guest.locator('[data-grp-locked]').waitFor();

    const hoa = await x.open(`#/nhom/${created.id}`, { user: WHO.hoa, width: 390 });
    await hoa.locator('[data-join-grp]').click();
    await x.toast(hoa, x.t('grp.joinRequested'));
    await hoa.locator('[data-grp-locked]').getByText(x.t('grp.lockedPending')).waitFor();

    const lan = await x.open(`#/nhom/${created.id}`, { user: WHO.lan, width: 390 });
    await lan.locator('[data-pending-box]').waitFor();
    await lan.locator('[data-decide="approve"]').click();
    await x.toast(lan, x.t('grp.approved'));
    await lan.locator('[data-pending-box]').waitFor({ state: 'detached' });

    await hoa.reload();
    await hoa.locator('[data-post-form] [name=content]').fill('Chào cả nhóm nhé!');
    await hoa.locator('[data-post-form] [data-submit]').click();
    await x.toast(hoa, x.t('grp.posted'));
    await hoa.locator('[data-grp-post]').getByText('Chào cả nhóm nhé!').waitFor();
  }],
  ['Nhóm: khi máy chủ chưa chạy groups.sql thì tự rơi về bản chạy thử kèm nhóm mẫu', async (x) => {
    x.allow(/group_list|PGRST202|404/);
    x.s.state.hasGroups = false;
    const page = await x.open('#/nhom', { user: WHO.lan, width: 390 });
    await page.getByText(x.t('grp.localPreview')).waitFor();
    x.ok((await page.locator('[data-grp-card]').count()) >= 3, 'Phải hiện các nhóm mẫu chạy thử');
  }],
  ['Web chính: nhom đã bật nên hiện mục Nhóm ở Cộng đồng và mở được đường dẫn', async (x) => {
    const page = await x.open('#/kham-pha?tab=cong-dong', { host: LIVE, width: 390 });
    await page.locator('.feed-kinds a').first().waitFor();
    x.same(await page.locator('.feed-kinds [data-groups-tab]').count(), 1, 'Web chính đã hiện mục Nhóm');
    await x.go(page, '#/nhom');
    await page.locator('#main .grp-page').waitFor();
    x.same(await page.locator('#main .grp-page').count(), 1, 'Đường dẫn mở được trên web chính');
  }],
  ['Nhóm: 320px/360px, nền tối, cỡ chữ Rất to, năm ngôn ngữ ở chế độ Xem thử: không tràn ngang, không lọt khóa, nút chạm đủ 44px', async (x) => {
    for (const lang of ['vi', 'zh-CN', 'en', 'id', 'tl']) {
      for (const width of [320, 360]) {
        const page = await x.open('#/nhom', { lang, width, store: { demo: true, theme: 'dark', textSize: 'rat-to' } });
        await page.locator('[data-grp-card]').first().waitFor();
        x.same(await slides(page), false, `${lang} ${width} #/nhom: tràn ngang`);
        x.same(await smallTargets(page), [], `${lang} ${width} #/nhom: nút nhỏ hơn 44px`);
        const listText = await page.locator('#main').innerText();
        x.ok(!/\b(pm|grp|mt)\.[a-zA-Z]/.test(listText), `${lang} ${width} #/nhom: lọt khóa từ điển`);

        for (const tab of ['bai-viet', 'hen-gap', 'ban-do']) {
          await x.go(page, `#/nhom/demo-grp-nhau?tab=${tab}`);
          await page.locator('.grp-tabs a[aria-current=true]').waitFor();
          x.same(await slides(page), false, `${lang} ${width} ${tab}: tràn ngang`);
          x.same(await smallTargets(page), [], `${lang} ${width} ${tab}: nút nhỏ hơn 44px`);
          const tabText = await page.locator('#main').innerText();
          x.ok(!/\b(pm|grp|mt)\.[a-zA-Z]/.test(tabText), `${lang} ${width} ${tab}: lọt khóa từ điển`);
        }
        await page.context().close();
      }
    }
  }],
];
