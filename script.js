/* 대한세라믹스 홈페이지 공통 스크립트
   - 상단 메뉴(스크롤 시 유리 배경, 모바일 메뉴)
   - 첫 화면 사진·영상 감지(hero--media)
   - 스크롤 등장, 숫자 카운트업, 대형 사진 패럴랙스
   - 사진 확대 보기(이전·다음), 갤러리 분류
*/
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 첫 화면 등장 */
  requestAnimationFrame(function () { doc.classList.add('is-ready'); });

  /* 표: 휴대폰에서 카드 모양으로 보일 때 칸마다 항목 이름 붙이기 */
  document.querySelectorAll('.table-wrap table').forEach(function (t) {
    var heads = Array.prototype.map.call(t.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    t.querySelectorAll('tbody tr').forEach(function (tr) {
      Array.prototype.forEach.call(tr.children, function (td, i) { if (heads[i]) td.setAttribute('data-l', heads[i]); });
    });
  });

  /* 상단 메뉴 */
  var header = document.querySelector('.site-header');
  function onScrollHeader() { if (header) header.classList.toggle('is-scrolled', window.scrollY > 16); }
  onScrollHeader();
  window.addEventListener('scroll', onScrollHeader, { passive: true });

  var toggle = document.querySelector('.nav-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var open = document.body.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    });
    document.querySelectorAll('.nav a').forEach(function (a) {
      a.addEventListener('click', function () { document.body.classList.remove('nav-open'); toggle.setAttribute('aria-expanded', 'false'); });
    });
  }

  /* 첫 화면: 사진·영상 파일이 실제로 있으면 hero--media */
  var hero = document.querySelector('.hero');
  if (hero) {
    var hImg = hero.querySelector('.hero-media img');
    var hVid = hero.querySelector('.hero-media video');
    var on = function () { hero.classList.add('hero--media'); };
    if (hImg) {
      if (hImg.complete && hImg.naturalWidth > 0) on();
      else hImg.addEventListener('load', on);
    }
    if (hVid) {
      hVid.addEventListener('loadeddata', function () { on(); hero.classList.add('hero--video'); if (!reduce) { var p = hVid.play(); if (p && p.catch) p.catch(function () {}); } });
      hVid.addEventListener('error', function () { hVid.remove(); });
      if (reduce) hVid.removeAttribute('autoplay');
    }
  }

  /* 첫 화면 사진 슬라이드: 7초마다 넘김, 마우스를 올리거나 버튼에 초점이 있으면 멈춤 */
  var sHero = document.querySelector('.hero--slides');
  if (sHero && sHero.querySelector(".hs-slide")) {
    var slides = sHero.querySelectorAll('.hs-slide');
    var bars = sHero.querySelectorAll('.hs-bars button');
    var countEl = sHero.querySelector('.hs-count b');
    var cur = 0, timer = null, DELAY = 7000;
    var show = function (n) {
      cur = (n + slides.length) % slides.length;
      for (var i = 0; i < slides.length; i++) {
        slides[i].classList.toggle('is-active', i === cur);
        if (bars[i]) { bars[i].classList.toggle('is-active', i === cur); bars[i].setAttribute('aria-selected', i === cur ? 'true' : 'false'); }
      }
      var im = slides[cur].querySelector('img'); if (im) im.loading = 'eager';
      if (countEl) countEl.textContent = (cur < 9 ? '0' : '') + (cur + 1);
    };
    var stop = function () { clearInterval(timer); timer = null; sHero.classList.add('hs-paused'); };
    var play = function () { if (reduce) return; clearInterval(timer); sHero.classList.remove('hs-paused'); timer = setInterval(function () { show(cur + 1); }, DELAY); };
    sHero.querySelectorAll('.hs-arrow').forEach(function (b) {
      b.addEventListener('click', function () { show(cur + parseInt(b.getAttribute('data-dir'), 10)); play(); });
    });
    bars.forEach(function (b, i) { b.addEventListener('click', function () { show(i); play(); }); });
    sHero.addEventListener('mouseenter', stop);
    sHero.addEventListener('mouseleave', play);
    sHero.addEventListener('focusin', stop);
    sHero.addEventListener('focusout', play);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else play(); });
    if (reduce) sHero.classList.add('hs-paused');
    play();
  }

  /* 사진 자리: 이미 실패한 이미지도 빈 자리 틀로 */
  document.querySelectorAll('.ph img').forEach(function (img) {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) img.closest('.ph').classList.add('ph--empty');
  });

  /* 스크롤 등장 + 카드 차례로 */
  document.querySelectorAll('.stagger').forEach(function (group) {
    Array.prototype.forEach.call(group.children, function (el, i) {
      el.classList.add('reveal');
      el.style.transitionDelay = (i * 0.08) + 's';
    });
  });
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* 숫자 카운트업 (입력된 실제 숫자만) */
  var counters = document.querySelectorAll('[data-count]');
  function fmt(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function run(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    if (reduce) { el.textContent = fmt(target); return; }
    var start = null, dur = 1400;
    function step(t) {
      if (!start) start = t;
      var p = Math.min((t - start) / dur, 1);
      el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { run(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.4 });
    counters.forEach(function (el) { cio.observe(el); });
  } else {
    counters.forEach(run);
  }

  /* 대형 사진 패럴랙스 (데스크톱만) */
  var bleeds = document.querySelectorAll('.bleed .ph img');
  if (bleeds.length && !reduce && window.matchMedia('(min-width: 861px)').matches) {
    var ticking = false;
    var update = function () {
      var vh = window.innerHeight;
      bleeds.forEach(function (img) {
        var r = img.closest('.bleed').getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        var p = (r.top + r.height / 2 - vh / 2) / vh;
        img.style.transform = 'translate3d(0,' + (p * -60).toFixed(1) + 'px,0)';
      });
      ticking = false;
    };
    window.addEventListener('scroll', function () { if (!ticking) { requestAnimationFrame(update); ticking = true; } }, { passive: true });
    update();
  }

  /* 제품명 띠: 스크롤할 때만 옆으로 흐름 */
  var mq = document.querySelector('.marquee-track');
  if (mq && !reduce) {
    var mqBox = mq.parentElement, mqTick = false;
    var mqUpdate = function () {
      var r = mqBox.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) {
        var half = mq.scrollWidth / 2;
        var shift = ((window.innerHeight - r.top) * 0.5) % half;
        mq.style.transform = 'translate3d(' + (-shift).toFixed(1) + 'px,0,0)';
      }
      mqTick = false;
    };
    window.addEventListener('scroll', function () { if (!mqTick) { requestAnimationFrame(mqUpdate); mqTick = true; } }, { passive: true });
    mqUpdate();
  }

  /* 제품 카드 가로 슬라이드 버튼 */
  document.querySelectorAll('[data-rail]').forEach(function (nav) {
    var rail = document.getElementById(nav.getAttribute('data-rail'));
    if (!rail) return;
    nav.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        var dir = b.getAttribute('data-dir') === 'prev' ? -1 : 1;
        var card = rail.firstElementChild;
        var w = card ? card.getBoundingClientRect().width + 24 : 320;
        rail.scrollBy({ left: dir * w, behavior: reduce ? 'auto' : 'smooth' });
      });
    });
  });

  /* 문의 양식: 입력 내용으로 메일 창 열기 (서버 없이 작동) */
  var form = document.querySelector('form.inquiry');
  if (form) {
    form.addEventListener('reset', function () {
      var err = form.querySelector('.form-error'); if (err) err.hidden = true;
      [].forEach.call(form.querySelectorAll('[aria-invalid]'), function (f) { f.removeAttribute('aria-invalid'); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = form.querySelector('.form-error');
      var ok = true;
      ['company', 'name', 'email'].forEach(function (n) {
        var f = form.elements[n];
        var bad = !f.value.trim() || (n === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.value.trim()));
        f.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad) ok = false;
      });
      if (!ok) { err.hidden = false; form.querySelector('[aria-invalid="true"]').focus(); return; }
      err.hidden = true;
      var v = function (n) { return (form.elements[n].value || '').trim(); };
      var type = form.querySelector('input[name="type"]:checked').value;
      var subject = '[' + type + '] ' + v('product') + ' - ' + v('company');
      var body = [
        '요청 종류: ' + type,
        '관심 제품: ' + v('product'),
        '회사명: ' + v('company'),
        '성함: ' + v('name'),
        '회신 메일: ' + v('email'),
        '연락처: ' + (v('phone') || '-'),
        '',
        '용도·조건:',
        v('message') || '-'
      ].join('\n');
      window.location.href = 'mailto:' + form.getAttribute('data-mailto') +
        '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
  }

  /* 갤러리 분류 */
  var filter = document.querySelector('.filter');
  if (filter) {
    filter.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var cat = btn.getAttribute('data-filter');
      filter.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      document.querySelectorAll('.g-item').forEach(function (it) {
        it.hidden = !(cat === 'all' || it.getAttribute('data-cat') === cat);
      });
    });
  }

  /* 확대 보기 (사진을 누르면 크게, 이전·다음) */
  var items = [];
  var lb, lbImg, lbCap, idx = 0, lastFocus = null;
  function visibleItems() {
    return Array.prototype.filter.call(document.querySelectorAll('[data-lb]'), function (el) {
      var ph = el.closest('.ph');
      return !(ph && ph.classList.contains('ph--empty')) && !el.closest('[hidden]');
    });
  }
  function build() {
    lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', '사진 크게 보기');
    lb.innerHTML =
      '<figure><img alt=""><figcaption></figcaption></figure>' +
      '<button class="lb-close" type="button" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<button class="lb-prev" type="button" aria-label="이전 사진"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<button class="lb-next" type="button" aria-label="다음 사진"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>';
    document.body.appendChild(lb);
    lbImg = lb.querySelector('img');
    lbCap = lb.querySelector('figcaption');
    lb.querySelector('.lb-close').addEventListener('click', close);
    lb.querySelector('.lb-prev').addEventListener('click', function () { show(idx - 1); });
    lb.querySelector('.lb-next').addEventListener('click', function () { show(idx + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    /* 손가락으로 밀어 이전·다음 사진 */
    var tx = 0, ty = 0;
    lb.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(dx < 0 ? idx + 1 : idx - 1);
    }, { passive: true });
  }
  function show(i) {
    idx = (i + items.length) % items.length;
    var el = items[idx];
    lbImg.src = el.getAttribute('src');
    lbImg.alt = el.getAttribute('alt') || '';
    lbCap.textContent = el.getAttribute('data-caption') || el.getAttribute('alt') || '';
  }
  function open(el) {
    items = visibleItems();
    if (!items.length) return;
    if (!lb) build();
    lastFocus = document.activeElement;
    show(Math.max(0, items.indexOf(el)));
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
    lb.querySelector('.lb-close').focus();
  }
  function close() {
    lb.classList.remove('open');
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  document.addEventListener('click', function (e) {
    var img = e.target.closest('[data-lb]');
    if (img && !img.closest('.ph--empty')) open(img);
  });
  document.querySelectorAll('[data-lb]').forEach(function (img) {
    img.setAttribute('tabindex', '0');
    img.setAttribute('role', 'button');
    img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); } });
  });
  document.addEventListener('keydown', function (e) {
    if (!lb || !lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') show(idx + 1);
    if (e.key === 'ArrowLeft') show(idx - 1);
  });
})();

/* ── AI 제품 상담창 ──
   Claude 아티팩트(시험 주소)에서만 나타납니다. 내 컴퓨터나 일반 서버에서는 claude.use가 없어서 숨겨진 채로 둡니다.
   답의 근거는 이 홈페이지 페이지들의 본문뿐입니다. */
(function () {
  if (!window.claude || typeof window.claude.use !== 'function') return;
  var MAIL = 'dhcera@dh-c.co.kr';
  var PAGES = ['index.html', 'products.html', 'thermal-filler.html', 'battery-separator.html', 'electronic-materials.html',
    'refractory.html', 'abrasive.html', 'technology.html', 'about.html', 'faq.html', 'contact.html'];
  var sample = null, kb = null, history = [], busy = false, ctrl = null;
  var EN = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
  var T = EN ? {
    fab: 'Ask Claude', title: 'AI product assistant', sub: 'Answers from the content of this website',
    close: 'Close chat', hi: 'Hello. Ask us about DAEHAN CERAMICS alumina products, samples and TDS.',
    chips: ['Which spherical alumina grades do you have?', 'How do I get a free sample?', 'Do you supply overseas?'],
    ph: 'Type your question', q: 'Question', send: 'Send', foot1: 'AI answers can be wrong. Please confirm specs and quotes at ', foot2: '.',
    wait: 'Looking for the answer…', none: 'Could not create an answer. Please email ' + MAIL + '.',
    denied: 'The assistant is not available. Please email ' + MAIL + '.', busy: 'Too many questions right now. Please try again in a minute or two.',
    fail: 'Could not get an answer. Please try again later or email ' + MAIL + '.'
  } : {
    fab: 'Ask Claude', title: 'AI 제품 상담', sub: '홈페이지에 공개된 내용으로 답합니다',
    close: '상담창 닫기', hi: '안녕하세요. 대한세라믹스 알루미나 제품, 샘플, TDS에 대해 물어보세요.',
    chips: ['방열 필러용 구형 알루미나 등급은?', '샘플은 어떻게 받나요?', '분리막용 알루미나가 있나요?'],
    ph: '질문을 입력하세요', q: '질문', send: '보내기', foot1: 'AI 답변은 틀릴 수 있습니다. 정확한 스펙·견적은 ', foot2: '로 확인해 주세요.',
    wait: '답을 찾는 중입니다…', none: '답을 만들지 못했습니다. 메일(' + MAIL + ')로 문의해 주세요.',
    denied: '상담 기능을 쓸 수 없는 상태입니다. 메일(' + MAIL + ')로 문의해 주세요.', busy: '질문이 많아 잠시 쉬고 있습니다. 1~2분 뒤 다시 물어 주세요.',
    fail: '답을 가져오지 못했습니다. 잠시 뒤 다시 시도하시거나 메일(' + MAIL + ')로 문의해 주세요.'
  };
  if (EN) PAGES = ['en.html'].concat(PAGES);

  function loadKb() {
    if (kb) return kb;
    kb = Promise.all(PAGES.map(function (p) {
      return fetch(p).then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
        if (!html) return '';
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var main = doc.querySelector('main');
        if (!main) return '';
        main.querySelectorAll('script, style, svg, noscript').forEach(function (n) { n.remove(); });
        var t = main.textContent.replace(/\s+/g, ' ').trim().slice(0, 9000);
        return '### ' + p + '\n' + t;
      }).catch(function () { return ''; });
    })).then(function (parts) {
      parts = parts.filter(Boolean);
      var full = parts.length === PAGES.length;
      if (!parts.length) {
        // 다른 페이지를 불러오지 못하면 지금 보고 있는 페이지 본문이라도 근거로 씁니다.
        var cur = document.querySelector('main');
        if (cur) {
          var c = cur.cloneNode(true);
          c.querySelectorAll('script, style, svg, noscript').forEach(function (n) { n.remove(); });
          parts.push('### ' + (location.pathname.split('/').pop() || 'index.html') + '\n' + c.textContent.replace(/\s+/g, ' ').trim().slice(0, 9000));
        }
      }
      if (!full) kb = null; // 일부만 불러왔으면 다음 질문 때 다시 시도
      return parts.join('\n\n');
    });
    return kb;
  }

  function rules(text) {
    return '당신은 ㈜대한세라믹스(DAEHAN CERAMICS, 전남 영암 대불산단의 알루미나 소재 제조사) 홈페이지의 제품 상담 도우미입니다.\n' +
      '규칙:\n' +
      '1. 아래 [홈페이지 본문]에 적힌 사실만 근거로 답합니다. 본문에 없는 수치·가격·납기·인증·고객사·특허는 추측하지 말고 "홈페이지에 나와 있지 않아 메일(' + MAIL + ')로 문의해 주시면 담당자가 답해 드립니다"라고 안내합니다.\n' +
      '2. 경쟁사(일본·해외 업체 포함)와의 비교, 경쟁사 이름, 비교 수치는 말하지 않습니다. 물으면 "비교 자료는 공개하지 않고, 저희 제품 TDS와 무상 샘플로 직접 확인하실 수 있습니다"라고 답합니다.\n' +
      '3. ALPHERIX(나노 알루미나) 제품은 이름과 특징만 말하고 수치는 말하지 않습니다.\n' +
      '4. 고순도 알루미나(HPA)는 "2공장 공정 가동이 중지된 상태이며, Alpha HPA와 협력해 생산할 예정"이라고만 말합니다.\n' +
      '5. "최고, 1위, 유일, 완벽, 100%" 같은 과장 표현을 쓰지 않습니다.\n' +
      '6. "저희"를 주어로, 쉽고 친절한 존댓말로 답합니다. 3~6문장 안팎으로 짧게, 마크다운 기호(#, *, |) 없이 일반 문장과 "· " 목록만 씁니다.\n' +
      '7. 샘플·TDS·견적이 필요해 보이면 마지막에 메일(' + MAIL + ') 문의를 한 번 권합니다. 샘플은 무상이며 요청 후 7일 이내 발송, 업무 시간은 평일 08:30~17:30입니다.\n' +
      '8. 질문한 언어로 답합니다(영어 질문에는 영어로).\n\n' +
      '[홈페이지 본문]\n' + text;
  }

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>';
  var wrap, panel, log, form, input, sendBtn;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  function build() {
    wrap = el('div', 'chat');
    var fab = el('button', 'chat-fab');
    fab.type = 'button';
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-controls', 'chat-panel');
    fab.innerHTML = ICON + '<span>' + T.fab + '</span>';
    panel = el('section', 'chat-panel');
    panel.id = 'chat-panel';
    panel.setAttribute('aria-label', T.title);
    panel.hidden = true;
    var head = el('div', 'chat-head');
    var ht = el('div');
    ht.appendChild(el('strong', null, T.title));
    ht.appendChild(el('p', null, T.sub));
    var x = el('button', 'chat-x', '×');
    x.type = 'button';
    x.setAttribute('aria-label', T.close);
    head.appendChild(ht); head.appendChild(x);
    log = el('div', 'chat-log');
    log.setAttribute('aria-live', 'polite');
    var hi = el('div', 'chat-msg bot', T.hi);
    log.appendChild(hi);
    var chips = el('div', 'chat-chips');
    T.chips.forEach(function (q) {
      var c = el('button', 'chat-chip', q); c.type = 'button';
      c.addEventListener('click', function () { ask(q); });
      chips.appendChild(c);
    });
    log.appendChild(chips);
    form = el('form', 'chat-form');
    input = el('textarea');
    input.rows = 1;
    input.placeholder = T.ph;
    input.setAttribute('aria-label', T.q);
    input.maxLength = 600;
    sendBtn = el('button', 'chat-send', T.send);
    sendBtn.type = 'submit';
    form.appendChild(input); form.appendChild(sendBtn);
    var foot = el('p', 'chat-foot');
    foot.appendChild(document.createTextNode(T.foot1));
    var a = el('a', null, MAIL); a.href = 'mailto:' + MAIL;
    foot.appendChild(a);
    foot.appendChild(document.createTextNode(T.foot2));
    panel.appendChild(head); panel.appendChild(log); panel.appendChild(form); panel.appendChild(foot);
    wrap.appendChild(panel); wrap.appendChild(fab);
    document.body.appendChild(wrap);

    function toggle(open) {
      panel.hidden = !open;
      wrap.classList.toggle('open', open);
      fab.setAttribute('aria-expanded', String(open));
      if (open) { loadKb(); input.focus(); } else fab.focus();
    }
    fab.addEventListener('click', function () { toggle(panel.hidden); });
    x.addEventListener('click', function () { toggle(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) toggle(false); });
    form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
    });
  }

  function add(cls, text) { var m = el('div', 'chat-msg ' + cls, text); log.appendChild(m); log.scrollTop = log.scrollHeight; return m; }

  function ask(q) {
    q = (q || '').trim();
    if (!q || busy) return;
    busy = true; sendBtn.disabled = true; input.value = '';
    var chips = log.querySelector('.chat-chips'); if (chips) chips.remove();
    add('me', q);
    var out = add('bot pending', T.wait);
    loadKb().then(function (text) {
      var msgs = history.slice(-8);
      msgs.push({ role: 'user', content: q });
      msgs[0] = { role: 'user', content: rules(text) + '\n\n[질문]\n' + msgs[0].content };
      ctrl = new AbortController();
      return sample(msgs, {
        cache: false, signal: ctrl.signal, modelTier: 'quick',
        onText: function (p) { if (p.text) { out.classList.remove('pending'); out.textContent = p.text; log.scrollTop = log.scrollHeight; } }
      });
    }).then(function (r) {
      out.classList.remove('pending');
      out.textContent = r.text || T.none;
      history.push({ role: 'user', content: q }, { role: 'assistant', content: out.textContent });
    }).catch(function (err) {
      out.classList.remove('pending');
      if (err && err.code === 'not_granted') { out.textContent = T.denied; return; }
      if (err && err.code === 'rate_limited') { out.textContent = T.busy; return; }
      out.textContent = (err && err.text) ? err.text : T.fail;
    }).then(function () { busy = false; sendBtn.disabled = false; });
  }

  window.claude.use('sample').then(function (s) {
    if (!s) return;
    sample = s;
    build();
  }).catch(function () {});
})();

/* 모든 버튼(.btn)에 '아래에서 올라오며 바뀌는' 움직임 적용 (첫 화면 주 버튼과 같은 효과)
   - 버튼 글자를 복사해 덮개 면(bf-sweep)을 만들고, 원래 글자는 bf-face로 감쌉니다.
   - 링크·전화·메일 연결은 그대로 유지됩니다. 덮개 면은 화면 읽기 프로그램이 읽지 않습니다. */
(function () {
  var list = document.querySelectorAll('.btn');
  for (var i = 0; i < list.length; i++) {
    var b = list[i];
    if (b.classList.contains('btn-flip') || b.querySelector('.bf-sweep')) continue;
    var face = document.createElement('span');
    face.className = 'bf-face';
    while (b.firstChild) face.appendChild(b.firstChild);
    var sweep = document.createElement('span');
    sweep.className = 'bf-sweep';
    sweep.setAttribute('aria-hidden', 'true');
    sweep.innerHTML = face.innerHTML;
    b.appendChild(face);
    b.appendChild(sweep);
    b.classList.add('btn-fx');
    if (b.closest('.section--dark, .bleed, .hero, .cta-band, .page-hero--dark, .site-footer, .chat-panel')) b.classList.add('btn-fx--dark');
  }
})();

/* ---------- 첫 화면 배경: 빛의 고속도로 (Hyperspeed) ----------
   다른 사이트의 React+three.js 부품을, 설치 없이 돌아가도록 일반 캔버스 그림으로 다시 만든 것입니다.
   옵션 값은 붙여 주신 코드의 값을 그대로 옮겼고, 색만 홈페이지의 골드·흰색·남색으로 바꿨습니다.
   마우스를 누르고 있으면(휴대폰은 손가락으로 누르고 있으면) 빨라지고 시야가 넓어집니다. */
(function () {
  var host = document.querySelector('.hs-speed');
  if (!host) return;
  var O = {
    curvature: 1, speed: 1, boost: 3, fov: 90, boostFov: 130, lanes: 3, roadWidth: 10, medianWidth: 2,
    density: 40, trailLength: 1, lightSize: 1, poles: 20, dust: 100, glow: 0.6, roadOpacity: 0.1, steer: 0.35,
    tailColors: ['#F59E0B', '#FBBF24', '#D97706'],   // 멀어지는 차의 뒷불: 골드
    headColors: ['#F8FAFC', '#FFFBEB', '#CBD5E1'],   // 다가오는 차의 앞불: 흰색 계열
    poleColor: '#F59E0B', roadColor: '#020617', lineColor: 'rgba(248, 250, 252, 0.16)'
  };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cv = document.createElement('canvas');
  host.appendChild(cv);
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, dpr = 1, small = false;
  var MAXZ = 300, NEAR = 1.2, CLIP = 6, CAMH = 5.5;
  var half = O.medianWidth / 2, RW = O.roadWidth;
  var camX = half + RW * 0.45, camTarget = camX;
  var boostAmt = 0, boosting = false, t = 0, travel = 0;
  var cars = [], poles = [], dust = [];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function laneX(side, lane) { // side 1: 오른쪽(멀어짐) / -1: 왼쪽(다가옴)
    var lw = RW / O.lanes;
    return side * (half + lw * (lane + 0.5));
  }
  function makeCar(side, z) {
    return { side: side, lane: (Math.random() * O.lanes) | 0, z: z, v: rnd(60, 110), len: rnd(12, 40) * O.trailLength,
      color: pick(side > 0 ? O.tailColors : O.headColors), jitter: rnd(-0.4, 0.4) };
  }
  function build() {
    cars = []; poles = []; dust = [];
    var n = small ? Math.round(O.density * 0.6) : O.density;
    for (var i = 0; i < n; i++) { cars.push(makeCar(1, rnd(NEAR, MAXZ))); cars.push(makeCar(-1, rnd(NEAR, MAXZ))); }
    for (var p = 0; p < O.poles; p++) poles.push({ z: (p / O.poles) * MAXZ + NEAR });
    var d = small ? Math.round(O.dust * 0.5) : O.dust;
    for (var k = 0; k < d; k++) dust.push({ x: rnd(-40, 40), y: rnd(0.2, 14), z: rnd(NEAR, MAXZ) });
  }
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = host.clientWidth; H = host.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var was = small; small = W < 860;
    if (!cars.length || was !== small) build();
  }
  // 굽은 도로: 멀수록 크게 휘어짐 (winding)
  function bend(z) {
    var k = Math.pow(Math.min(z / MAXZ, 1), 1.6);
    return O.curvature * k * (Math.sin(z * 0.012 + t * 0.35) * 7 + Math.sin(z * 0.005 - t * 0.21) * 10);
  }
  var F = 1, HY = 0, CX = 0;
  function proj(x, y, z) {
    var s = F / z;
    return { x: CX + (x + bend(z) - camX) * s, y: HY + (CAMH - y) * s, s: s };
  }
  function fog(z) { var a = 1 - Math.pow(z / MAXZ, 1.4); return a < 0 ? 0 : a; }

  function drawRoad() {
    // 하늘·바닥 배경 (남색)
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#020617'); g.addColorStop(0.45, '#0B1430'); g.addColorStop(1, O.roadColor);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 소실점의 은은한 골드 빛
    var vp = proj(camX - bend(MAXZ) + bend(MAXZ), 0, MAXZ);
    var rg = ctx.createRadialGradient(vp.x, HY, 0, vp.x, HY, Math.max(W, H) * 0.55);
    rg.addColorStop(0, 'rgba(245, 158, 11, ' + (0.16 * O.glow / 0.6) + ')'); rg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    // 도로 두 개 (왼쪽·오른쪽) 면
    var sides = [[-half - RW, -half], [half, half + RW]];
    for (var s = 0; s < 2; s++) {
      ctx.beginPath();
      var z, p, steps = 40;
      for (var i = 0; i <= steps; i++) { z = NEAR + Math.pow(i / steps, 2) * MAXZ; p = proj(sides[s][0], 0, z); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
      for (i = steps; i >= 0; i--) { z = NEAR + Math.pow(i / steps, 2) * MAXZ; p = proj(sides[s][1], 0, z); ctx.lineTo(p.x, p.y); }
      ctx.closePath();
      ctx.fillStyle = 'rgba(248, 250, 252, ' + (O.roadOpacity * 0.35) + ')';
      ctx.fill();
    }
    // 차선 점선 (다가오며 흐름)
    ctx.strokeStyle = O.lineColor;
    var dash = 6, gap = 10, cyc = dash + gap, off = travel % cyc;
    for (s = 0; s < 2; s++) {
      for (var l = 1; l < O.lanes; l++) {
        var x = (s ? 1 : -1) * (half + (RW / O.lanes) * l);
        for (var zz = CLIP + cyc - off; zz < MAXZ * 0.7; zz += cyc) {
          var a = proj(x, 0, zz), b = proj(x, 0, zz + dash);
          ctx.globalAlpha = fog(zz); ctx.lineWidth = Math.min(3, Math.max(0.5, 0.12 * a.s));
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  function streak(x, z, len, color, width) {
    if (z + len < CLIP) return;
    var z0 = Math.max(z, CLIP), z1 = Math.max(z + len, CLIP + 0.1);
    var a = proj(x, 0.6, z0), b = proj(x, 0.6, z1);
    var w = Math.min(3.4, Math.max(0.9, width * a.s)), f = fog(z0) * Math.min(1, (z0 - CLIP) / 45);
    if (f <= 0.01) return;
    ctx.strokeStyle = color;
    ctx.globalAlpha = f * 0.3 * (O.glow / 0.6); ctx.lineWidth = Math.min(14, w * 4.5);          // 번짐
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.globalAlpha = f; ctx.lineWidth = w;                                          // 심지
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  function frame(dt) {
    t += dt;
    boostAmt += ((boosting ? 1 : 0) - boostAmt) * Math.min(1, dt * 3);
    camX += (camTarget - camX) * Math.min(1, dt * 2);
    var speedMul = O.speed * (1 + (O.boost - 1) * boostAmt);
    var fov = O.fov + (O.boostFov - O.fov) * boostAmt;
    F = (H * 0.5) / Math.tan((fov * Math.PI / 180) / 2);
    HY = H * 0.36; CX = W * 0.56;
    var base = 70 * speedMul;
    travel += base * dt;

    drawRoad();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    // 전봇대 빛 (도로 바깥쪽)
    for (var i = 0; i < poles.length; i++) {
      var pz = poles[i];
      pz.z -= base * dt; if (pz.z < NEAR) pz.z += MAXZ;
      var f = fog(pz.z); if (f < 0.02) continue;
      for (var sd = -1; sd <= 1; sd += 2) {
        var px = sd * (half + RW + 1.2), a = proj(px, 0, pz.z), b = proj(px, 0.25 * O.lightSize + 0.15, pz.z);
        ctx.fillStyle = O.poleColor; ctx.globalAlpha = f * 0.9;
        if (pz.z < CLIP) continue;
        var r = Math.min(4, Math.max(0.8, 0.22 * O.lightSize * a.s));
        ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = f * 0.18; ctx.beginPath(); ctx.arc(b.x, b.y, r * 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // 차량 불빛 줄기
    for (i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.side > 0) { c.z += (c.v * speedMul - base * 0.6) * dt + base * 0.0 * dt; if (c.z > MAXZ) { cars[i] = makeCar(1, NEAR); continue; } }
      else { c.z -= (c.v * speedMul + base) * dt; if (c.z + c.len < NEAR) { cars[i] = makeCar(-1, MAXZ); continue; } }
      var lx = laneX(c.side, c.lane) + c.jitter;
      var w = 0.45 * O.lightSize;
      streak(lx - 0.45, c.z, c.len, c.color, w);
      streak(lx + 0.45, c.z, c.len, c.color, w);
    }
    // 먼지
    ctx.fillStyle = '#F8FAFC';
    for (i = 0; i < dust.length; i++) {
      var d = dust[i];
      d.z -= base * 0.8 * dt; if (d.z < NEAR) { d.z = MAXZ; d.x = rnd(-40, 40); }
      var q = proj(d.x, d.y, d.z), fa = fog(d.z);
      if (d.z < CLIP || q.x < 0 || q.x > W || q.y < 0 || q.y > H) continue;
      ctx.globalAlpha = fa * 0.35; ctx.fillRect(q.x, q.y, Math.max(0.6, 0.05 * q.s), Math.max(0.6, 0.05 * q.s));
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  var last = 0, running = false, visible = true, raf = 0;
  function loop(now) {
    if (!running) return;
    var dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016; last = now;
    frame(dt);
    raf = requestAnimationFrame(loop);
  }
  function start() { if (running || reduce || !visible || document.hidden) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  size();
  frame(0.016);                       // 첫 장면 (움직임 줄이기 설정이면 이 한 장만 보여 줌)
  window.addEventListener('resize', function () { size(); if (!running) frame(0); });
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; visible ? start() : stop(); }).observe(host);
  }
  // 조작: 마우스 위치로 살짝 방향 틀기(steer), 누르고 있으면 가속(boost)
  var hero = host.closest('.hero') || host;
  hero.addEventListener('pointermove', function (e) {
    var r = hero.getBoundingClientRect();
    var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    camTarget = half + RW * 0.45 + nx * O.steer * RW;
  });
  hero.addEventListener('pointerdown', function (e) { if (!e.target.closest('a, button, input, textarea, select')) boosting = true; });
  window.addEventListener('pointerup', function () { boosting = false; });
  window.addEventListener('pointercancel', function () { boosting = false; });
  start();
})();

/* 움직임 줄이기를 켠 방문자에게는 자동 재생 영상을 멈춘 첫 화면으로 보여 줌 */
(function () {
  if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('video[autoplay]').forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); });
})();

/* 공장 영상 아이콘: 누르면 영상을 화면 가운데 크게 띄움 (닫기 버튼·Esc·바깥 누르기로 닫힘) */
(function () {
  var btn = document.querySelector('.film-btn');
  if (!btn) return;
  var modal, vid, last;
  function build() {
    modal = document.createElement('div');
    modal.className = 'film-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', '대한세라믹스 공장 영상');
    modal.innerHTML = '<div class="film-box"><video playsinline muted loop controls preload="none" poster="images/intro-poster.jpg" aria-label="대한세라믹스 영암 공장 항공 전경, 킬른, 용융로, 생산 설비를 차례로 보여 주는 소리 없는 영상"></video>' +
      '<button class="film-close" type="button" aria-label="영상 닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
    document.body.appendChild(modal);
    vid = modal.querySelector('video');
    modal.querySelector('.film-close').addEventListener('click', close);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal.classList.contains('open')) close(); });
  }
  function open() {
    if (!modal) build();
    last = document.activeElement;
    if (!vid.getAttribute('src')) vid.setAttribute('src', btn.getAttribute('data-film'));
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    var p = vid.play(); if (p && p.catch) p.catch(function () {});
    modal.querySelector('.film-close').focus();
  }
  function close() {
    modal.classList.remove('open');
    vid.pause();
    document.body.style.overflow = '';
    if (last) last.focus();
  }
  btn.addEventListener('click', open);
})();

/* 2026-12-21 홈 첫 화면에서는 오른쪽 위 '샘플·TDS 요청' 버튼을 숨김
   (첫 화면 가운데 '무상 샘플·TDS 요청하기'와 같은 버튼이라 겹치지 않게).
   첫 화면을 지나 아래로 내려가면 다시 나타남. 다른 페이지는 그대로 항상 보임. */
(function () {
  var hero = document.querySelector('body.home-night .hero');
  if (!hero) return;
  var body = document.body;
  body.classList.add('js-hero-watch');
  function check() {
    var headerH = (document.querySelector('.site-header') || {}).offsetHeight || 76;
    body.classList.toggle('hero-passed', hero.getBoundingClientRect().bottom <= headerH + 40);
  }
  check();
  window.addEventListener('scroll', check, { passive: true });
  window.addEventListener('resize', check);
})();
