(function () {
  const STORAGE_KEY = 'ctm_lang_v15';
  const DICT = {
    en: {
      'Trang chủ': 'Home',
      'Bản đồ': 'Map',
      'Đăng tin': 'Post',
      'Bản tin': 'Bulletin',
      'Cá nhân': 'Profile',
      'Đang mở cửa': 'Open now',
      'Đã đóng cửa': 'Closed',
      'Còn hàng': 'In stock',
      'Hết hàng': 'Sold out',
      'Nền tối': 'Dark mode',
      'Nền sáng': 'Light mode',
      'Đã sao chép': 'Copied',
      'Chuyển tiền': 'Remittance',
      'Thanh lý đồ cũ': 'Secondhand',
      'Ẩm thực Việt': 'Vietnamese Food',
      'Phòng trọ': 'Rooms'
    },
    zh: {
      'Trang chủ': '首页',
      'Bản đồ': '地图',
      'Đăng tin': '发布',
      'Bản tin': '快讯',
      'Cá nhân': '我的',
      'Đang mở cửa': '营业中',
      'Đã đóng cửa': '已打烊',
      'Còn hàng': '有货',
      'Hết hàng': '售罄',
      'Nền tối': '深色模式',
      'Nền sáng': '浅色模式',
      'Đã sao chép': '已复制',
      'Chuyển tiền': '汇款服务',
      'Thanh lý đồ cũ': '二手闲置',
      'Ẩm thực Việt': '越南美食',
      'Phòng trọ': '租房信息'
    }
  };

  function getLang() {
    try {
      return localStorage.getItem(STORAGE_KEY) || 'vi';
    } catch (e) {
      return 'vi';
    }
  }

  function setLang(lang) {
    const norm = ['vi', 'en', 'zh'].includes(lang) ? lang : 'vi';
    try { localStorage.setItem(STORAGE_KEY, norm); } catch (e) {}
    document.documentElement.setAttribute('lang', norm === 'zh' ? 'zh-HK' : norm);
    translateTree(document.body, norm);
  }

  function translateText(text, lang) {
    if (!text || lang === 'vi') return text;
    const dict = DICT[lang] || {};
    const trimmed = text.trim();
    if (dict[trimmed]) return text.replace(trimmed, dict[trimmed]);
    return text;
  }

  function translateTree(root, lang) {
    if (!root || lang === 'vi') return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        const tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'INPUT' || tag === 'TEXTAREA') {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) nodes.push(n);
    for (const node of nodes) {
      const next = translateText(node.nodeValue, lang);
      if (next !== node.nodeValue) node.nodeValue = next;
    }
  }

  const observer = new MutationObserver((mutations) => {
    const lang = getLang();
    if (lang === 'vi') return;
    for (const m of mutations) {
      for (const added of m.addedNodes) {
        if (added.nodeType === Node.TEXT_NODE) {
          const next = translateText(added.nodeValue, lang);
          if (next !== added.nodeValue) added.nodeValue = next;
        } else if (added.nodeType === Node.ELEMENT_NODE) {
          translateTree(added, lang);
        }
      }
    }
  });

  window.CTM_I18N = { getLang, setLang, STORAGE_KEY };

  document.addEventListener('DOMContentLoaded', () => {
    const lang = getLang();
    if (lang !== 'vi') setLang(lang);
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  });
})();
