// Interactive controls, page loader, section transitions, and scroll reveals.

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!prefersReducedMotion) {
  document.documentElement.classList.add('motion-ready');
}

document.addEventListener('DOMContentLoaded', () => {
  initPageLoader(() => {
    initScrollReveals();
  });
  initPageTransitions();
  initAnchorSectionTransitions();
  initMobileMenu();
  initSermonFilter();
  initSermonDialogs();
  initCalendar();
  initCoordinatorDialogs();
});

function initPageLoader(onRevealReady) {
  const curtain = document.getElementById('page-curtain');
  let started = false;
  const startReveals = () => {
    if (started) return;
    started = true;
    onRevealReady?.();
  };

  if (!curtain || prefersReducedMotion) {
    curtain?.classList.add('is-done');
    startReveals();
    return;
  }

  const finish = () => {
    curtain.classList.remove('is-leaving');
    curtain.classList.add('is-done');
    window.setTimeout(startReveals, 160);
  };

  window.setTimeout(finish, 420);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) finish();
  });
}

function initPageTransitions() {
  const curtain = document.getElementById('page-curtain');
  if (!curtain || prefersReducedMotion) return;

  document.querySelectorAll('a[href]').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (link.target === '_blank' || link.hasAttribute('download')) return;

      const rawHref = link.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) return;

      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.hash) return;

      e.preventDefault();
      curtain.classList.remove('is-done');
      curtain.classList.add('is-leaving');
      window.setTimeout(() => {
        window.location.href = url.href;
      }, 240);
    });
  });
}

function initScrollReveals() {
  const items = Array.from(document.querySelectorAll('.reveal'));
  if (!items.length) return;

  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const revealEl = (el, observer) => {
    if (el.classList.contains('is-visible')) return;
    el.classList.add('is-visible');
    observer?.unobserve(el);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          revealEl(entry.target, observer);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -22% 0px' }
  );

  items.forEach((el) => observer.observe(el));

  window.requestAnimationFrame(() => {
    items.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.78 && rect.bottom > 0) {
        revealEl(el, observer);
      }
    });
  });

  // Safety check so elements near the very bottom of the page always reveal.
  const onBottomScroll = () => {
    const nearBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
    if (!nearBottom) return;
    items.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight) {
        revealEl(el, observer);
      }
    });
    window.removeEventListener('scroll', onBottomScroll);
  };
  window.addEventListener('scroll', onBottomScroll, { passive: true });
}

function initAnchorSectionTransitions() {
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      const id = (link.getAttribute('href') || '').slice(1);
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;

      target.classList.add('section-transition-target');
      target.classList.remove('is-highlighted');
      void target.offsetWidth;
      target.classList.add('is-highlighted');

      window.setTimeout(() => {
        target.classList.remove('is-highlighted');
      }, 1100);
    });
  });
}

function initMobileMenu() {
  const toggleBtn = document.getElementById('mobile-menu-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  const iconOpen = document.getElementById('icon-menu-open');
  const iconClose = document.getElementById('icon-menu-close');
  if (!toggleBtn || !mobileMenu) return;

  const setOpen = (open) => {
    toggleBtn.setAttribute('aria-expanded', String(open));
    toggleBtn.setAttribute('aria-label', open ? 'Tutup menu navigasi' : 'Buka menu navigasi');
    mobileMenu.classList.toggle('hidden', !open);
    iconOpen?.classList.toggle('hidden', open);
    iconClose?.classList.toggle('hidden', !open);
    if (open) {
      mobileMenu.querySelector('a')?.focus();
    }
  };

  toggleBtn.addEventListener('click', () => {
    setOpen(toggleBtn.getAttribute('aria-expanded') !== 'true');
  });

  mobileMenu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && toggleBtn.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggleBtn.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1024) setOpen(false);
  });
}

function initSermonFilter() {
  const buttons = document.querySelectorAll('[data-sermon-filter]');
  const cards = document.querySelectorAll('.sermon-card');
  const countLabel = document.getElementById('sermon-count');
  const subContainer = document.getElementById('sermon-subfilters');
  const searchInput = document.getElementById('sermon-search');
  const emptyState = document.getElementById('sermon-empty-state');
  const resetBtn = document.getElementById('sermon-reset');
  if (!buttons.length || !cards.length) return;

  let activeCat = 'semua';
  let activeSub = 'semua';
  let query = '';

  const subOptions = {
    seri: ['Semua Seri', 'Seri Eksposisi A', 'Seri Eksposisi B', 'Seri Katekisasi'],
    topik: ['Semua Topik', 'Anugerah & Keselamatan', 'Keluarga', 'Doa & Pengudusan', 'Pelayanan']
  };

  function renderSub() {
    if (!subContainer) return;
    const list = subOptions[activeCat];
    if (!list) {
      subContainer.innerHTML = '';
      subContainer.classList.add('hidden');
      return;
    }

    subContainer.classList.remove('hidden');
    subContainer.innerHTML = list.map((label, idx) => {
      const value = idx === 0 ? 'semua' : label;
      const isSelected = activeSub === value;
      return `
        <button
          type="button"
          data-subfilter="${value}"
          aria-pressed="${isSelected}"
          class="min-h-[44px] px-4 text-xs uppercase tracking-[0.7px] font-medium border transition-colors ${
            isSelected
              ? 'bg-[#5C1BA8] text-white border-[#5C1BA8]'
              : 'bg-white text-[#111111] border-[#D6D5D1] hover:border-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white'
          }"
        >
          ${label}
        </button>
      `;
    }).join('');

    subContainer.querySelectorAll('[data-subfilter]').forEach((b) => {
      b.addEventListener('click', () => {
        activeSub = b.getAttribute('data-subfilter') || 'semua';
        renderSub();
        apply();
      });
    });
  }

  function apply() {
    let shown = 0;
    cards.forEach((card) => {
      const cat = card.getAttribute('data-category') || '';
      const series = card.getAttribute('data-series') || '';
      const topic = card.getAttribute('data-topic') || '';
      const text = card.textContent.toLowerCase();

      const okCat = activeCat === 'semua' || cat === activeCat;
      const okSub =
        activeSub === 'semua' ||
        (activeCat === 'seri' && series === activeSub) ||
        (activeCat === 'topik' && topic === activeSub);
      const okSearch = !query || text.includes(query);

      const visible = okCat && okSub && okSearch;
      card.classList.toggle('is-hidden', !visible);
      if (visible) {
        shown++;
        card.classList.add('is-visible');
      }
    });

    if (countLabel) {
      countLabel.textContent = `${shown} rekaman ditampilkan`;
    }
    if (emptyState) {
      emptyState.classList.toggle('hidden', shown > 0);
    }
  }

  function resetAll() {
    activeCat = 'semua';
    activeSub = 'semua';
    query = '';
    if (searchInput) searchInput.value = '';
    buttons.forEach((b) => {
      const isAll = b.getAttribute('data-sermon-filter') === 'semua';
      b.setAttribute('aria-pressed', String(isAll));
    });
    renderSub();
    apply();
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCat = btn.getAttribute('data-sermon-filter') || 'semua';
      activeSub = 'semua';
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      renderSub();
      apply();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      query = e.target.value.trim().toLowerCase();
      apply();
    });
  }

  resetBtn?.addEventListener('click', resetAll);
  apply();
}

function initSermonDialogs() {
  const dialog = document.getElementById('sermon-modal');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  const titleEl = document.getElementById('modal-sermon-title');
  const speakerEl = document.getElementById('modal-sermon-speaker');
  const dateEl = document.getElementById('modal-sermon-date');
  const durationEl = document.getElementById('modal-sermon-duration');
  const tagEl = document.getElementById('modal-sermon-tag');
  const descEl = document.getElementById('modal-sermon-desc');
  const closeBtn = document.getElementById('close-sermon-modal');
  let lastTrigger = null;

  document.querySelectorAll('[data-open-sermon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      lastTrigger = btn;
      if (titleEl) titleEl.textContent = btn.getAttribute('data-title') || '';
      if (speakerEl) speakerEl.textContent = btn.getAttribute('data-speaker') || '';
      if (dateEl) dateEl.textContent = btn.getAttribute('data-date') || '';
      if (durationEl) durationEl.textContent = btn.getAttribute('data-duration') || '';
      if (tagEl) tagEl.textContent = btn.getAttribute('data-tag') || '';
      if (descEl) descEl.textContent = btn.getAttribute('data-desc') || '';
      dialog.showModal();
    });
  });

  closeBtn?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    lastTrigger?.focus();
  });
}

function initCalendar() {
  const grid = document.getElementById('calendar-grid');
  const monthLabel = document.getElementById('calendar-month-label');
  const detailPanel = document.getElementById('event-detail-panel');
  const prevBtn = document.getElementById('cal-prev');
  const nextBtn = document.getElementById('cal-next');
  const upcomingList = document.getElementById('upcoming-events-list');
  if (!grid || !monthLabel || !detailPanel) return;

  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  // Real weekly times provided by the user; other dates are clearly marked example entries.
  const events = [
    {
      date: '2026-12-26',
      short: 'Remaja/Pemuda',
      title: 'Komisi Remaja & Pemuda',
      time: 'Remaja 17.00 WIB | Pemuda 18.00 WIB',
      location: '[Ruang Komisi]',
      category: 'Komisi',
      description: 'Persekutuan dan pembinaan Firman Tuhan rutin hari Sabtu bagi remaja dan pemuda GKIm Saron Cirebon.'
    },
    {
      date: '2026-12-27',
      short: 'Minggu',
      title: 'Kebaktian Hari Minggu',
      time: '07.00 | 10.00 | 16.30 WIB',
      location: 'Gedung Gereja GKIm Saron Cirebon',
      category: 'Kebaktian Umum',
      description: 'Kebaktian Umum 1 (07.00), Sekolah Minggu (07.30), Kebaktian Umum 2 / Kontemporer (10.00), Kebaktian Remaja (10.00), dan Kebaktian Umum 3 (16.30).'
    },
    {
      date: '2026-12-30',
      short: 'Doa Malam',
      title: 'Persekutuan Doa Malam (Contoh Tanggal)',
      time: '[Hari & Jam Menyusul]',
      location: '[Ruang Persekutuan]',
      category: 'Persekutuan Doa',
      description: 'Waktu doa bersama jemaat. Tanggal dan jam pasti akan disesuaikan dengan warta resmi GKIm Saron Cirebon.'
    },
    {
      date: '2027-01-02',
      short: 'Remaja/Pemuda',
      title: 'Komisi Remaja & Pemuda',
      time: 'Remaja 17.00 WIB | Pemuda 18.00 WIB',
      location: '[Ruang Komisi]',
      category: 'Komisi',
      description: 'Persekutuan rutin hari Sabtu untuk Komisi Remaja (17.00 WIB) dan Pemuda (18.00 WIB).'
    },
    {
      date: '2027-01-03',
      short: 'Minggu',
      title: 'Kebaktian Hari Minggu',
      time: '07.00 | 10.00 | 16.30 WIB',
      location: 'Gedung Gereja GKIm Saron Cirebon',
      category: 'Kebaktian Umum',
      description: 'Kebaktian Umum 1 (07.00), Sekolah Minggu (07.30), Kebaktian Umum 2 / Kontemporer (10.00), Kebaktian Remaja (10.00), dan Kebaktian Umum 3 (16.30).'
    }
  ];

  let year = 2026;
  let month = 11;
  let selectedDate = '2026-12-27';

  const pad = (n) => String(n).padStart(2, '0');
  const formatDate = (str) => {
    const [y, m, d] = str.split('-').map(Number);
    return `${d} ${months[m - 1]} ${y}`;
  };
  const eventsOn = (str) => events.filter((e) => e.date === str);
  const eventsInMonth = (y, m) =>
    events.filter((e) => e.date.startsWith(`${y}-${pad(m + 1)}-`)).sort((a, b) => a.date.localeCompare(b.date));

  function renderDetails(dateStr) {
    const list = eventsOn(dateStr);
    if (!list.length) {
      detailPanel.innerHTML = `
        <div class="py-2">
          <p class="text-xs uppercase tracking-[0.7px] font-medium text-[#5C1BA8] pb-3 mb-4 border-b border-[#D6D5D1]">${formatDate(dateStr)}</p>
          <h3 class="font-display text-2xl font-semibold text-[#111111] mb-2">Tidak ada agenda</h3>
          <p class="text-sm text-[#646464] leading-relaxed">
            Tidak ada kegiatan terjadwal pada tanggal ini. Pilih tanggal yang memiliki penanda titik ungu untuk melihat rincian kebaktian atau persekutuan.
          </p>
        </div>
      `;
      return;
    }

    detailPanel.innerHTML = `
      <div>
        <div class="flex items-center justify-between border-b border-[#D6D5D1] pb-3 mb-5">
          <span class="text-xs uppercase tracking-[0.7px] font-medium text-[#5C1BA8]">${formatDate(dateStr)}</span>
          <span class="text-xs text-[#646464]">${list.length} agenda</span>
        </div>
        <div class="space-y-6">
          ${list.map((ev) => `
            <div>
              <p class="text-xs uppercase tracking-[0.7px] text-[#5C1BA8] font-medium mb-1">${ev.category}</p>
              <h3 class="font-display text-2xl font-semibold text-[#111111] leading-snug mb-3">${ev.title}</h3>
              <dl class="text-sm text-[#383838] space-y-1 mb-3">
                <div class="flex gap-3">
                  <dt class="text-[#646464] w-16 shrink-0">Jam</dt>
                  <dd class="font-medium text-[#111111]">${ev.time}</dd>
                </div>
                <div class="flex gap-3">
                  <dt class="text-[#646464] w-16 shrink-0">Lokasi</dt>
                  <dd>${ev.location}</dd>
                </div>
              </dl>
              <p class="text-sm text-[#646464] leading-relaxed">${ev.description}</p>
            </div>
          `).join('')}
        </div>
        <p class="text-xs text-[#646464] mt-6 pt-4 border-t border-[#D6D5D1]">
          Informasi terbuka untuk jemaat. Tidak ada pendaftaran.
        </p>
      </div>
    `;
  }

  function renderUpcoming() {
    if (!upcomingList) return;
    const list = eventsInMonth(year, month);
    const heading = document.getElementById('upcoming-month-heading');
    if (heading) heading.textContent = `Agenda ${months[month]} ${year}`;

    if (!list.length) {
      upcomingList.innerHTML = `
        <div class="border-b border-[#D6D5D1] py-6 text-sm text-[#646464]">
          Belum ada kegiatan khusus pada ${months[month]} ${year}.
        </div>
      `;
      return;
    }

    upcomingList.innerHTML = list.map((ev) => {
      const day = Number(ev.date.split('-')[2]);
      const mon = months[month].slice(0, 3);
      return `
        <button
          type="button"
          data-jump-date="${ev.date}"
          class="w-full text-left border-b border-[#D6D5D1] hover:bg-[#F8F7F4] py-5 px-3 transition-colors grid grid-cols-12 gap-4 items-baseline"
        >
          <div class="col-span-3 sm:col-span-2 flex items-baseline gap-1.5">
            <span class="font-display text-2xl font-semibold text-[#111111] leading-none">${pad(day)}</span>
            <span class="text-xs uppercase tracking-[0.7px] text-[#646464]">${mon}</span>
          </div>
          <div class="col-span-9 sm:col-span-6 min-w-0">
            <h4 class="font-display text-lg sm:text-xl font-semibold text-[#111111] leading-snug">${ev.title}</h4>
            <p class="text-xs text-[#646464] mt-1">${ev.category} · ${ev.location}</p>
          </div>
          <div class="col-span-12 sm:col-span-4 sm:text-right text-sm text-[#383838]">
            ${ev.time}
          </div>
        </button>
      `;
    }).join('');

    upcomingList.querySelectorAll('[data-jump-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDate = btn.getAttribute('data-jump-date');
        render();
        detailPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  function render() {
    monthLabel.textContent = `${months[month]} ${year}`;
    grid.innerHTML = '';

    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((firstDay + totalDays) / 7) * 7;

    for (let i = 0; i < totalCells; i++) {
      const dayNum = i - firstDay + 1;
      if (dayNum < 1 || dayNum > totalDays) {
        const empty = document.createElement('div');
        empty.className = 'cal-cell cal-empty bg-[#F8F7F4]';
        grid.appendChild(empty);
        continue;
      }

      const dateStr = `${year}-${pad(month + 1)}-${pad(dayNum)}`;
      const evs = eventsOn(dateStr);
      const isSelected = dateStr === selectedDate;
      const isToday = dateStr === '2026-12-30';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cal-cell p-2 text-left flex flex-col justify-between bg-white ${
        isSelected ? 'is-selected' : ''
      } ${isToday ? 'is-today' : ''}`;
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.setAttribute('aria-label', `${formatDate(dateStr)}${evs.length ? ' (ada acara)' : ''}`);

      btn.innerHTML = `
        <div class="flex items-center justify-between w-full">
          <span class="text-sm font-medium">${pad(dayNum)}</span>
          ${evs.length ? `<span class="cal-dot w-2 h-2 bg-[#5C1BA8] shrink-0" aria-hidden="true"></span>` : ''}
        </div>
        ${evs.length
          ? `<span class="cal-marker hidden sm:inline-block text-[11px] font-medium px-1.5 py-0.5 bg-[#F8F7F4] text-[#5C1BA8] leading-tight truncate max-w-full">${evs[0].short}</span>`
          : `<span></span>`
        }
      `;

      btn.addEventListener('click', () => {
        selectedDate = dateStr;
        render();
      });

      grid.appendChild(btn);
    }

    renderDetails(selectedDate);
    renderUpcoming();
  }

  prevBtn?.addEventListener('click', () => {
    month--;
    if (month < 0) {
      month = 11;
      year--;
    }
    const first = eventsInMonth(year, month)[0];
    selectedDate = first ? first.date : `${year}-${pad(month + 1)}-01`;
    render();
  });

  nextBtn?.addEventListener('click', () => {
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
    const first = eventsInMonth(year, month)[0];
    selectedDate = first ? first.date : `${year}-${pad(month + 1)}-01`;
    render();
  });

  render();
}

function initCoordinatorDialogs() {
  const dialog = document.getElementById('coordinator-modal');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  const indexEl = document.getElementById('coord-index');
  const divEl = document.getElementById('coord-division');
  const nameEl = document.getElementById('coord-name');
  const contactEl = document.getElementById('coord-contact');
  const descEl = document.getElementById('coord-desc');
  const closeBtn = document.getElementById('close-coord-modal');
  let lastTrigger = null;

  document.querySelectorAll('[data-open-coord]').forEach((btn) => {
    btn.addEventListener('click', () => {
      lastTrigger = btn;
      if (indexEl) indexEl.textContent = btn.getAttribute('data-index') || 'Bidang Pelayanan';
      if (divEl) divEl.textContent = btn.getAttribute('data-division') || '';
      if (nameEl) nameEl.textContent = btn.getAttribute('data-name') || '[Nama Koordinator]';
      if (contactEl) contactEl.textContent = btn.getAttribute('data-contact') || '[Nomor WhatsApp Koordinator]';
      if (descEl) descEl.textContent = btn.getAttribute('data-desc') || '';
      dialog.showModal();
    });
  });

  closeBtn?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    lastTrigger?.focus();
  });
}
