/* js/main.js
   Updated: adds `date`-aware rendering, sorts by date (newest first),
   groups publications into three categories: 2025 / 2024 / before 2023,
   and provides a click-to-toggle (collapse/expand) per category.
   Expects data/publications.json entries with fields:
     id, date (optional), year, authors, title, journal, rest
*/

document.addEventListener('DOMContentLoaded', () => {
  // --- Smooth scrolling for navigation links ---
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const href = this.getAttribute('href');
      if (href && href.startsWith('#')) {
        const target = document.querySelector(href);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  });

  // --- Navbar background change on scroll ---
  const navbar = document.querySelector('.navbar');
  window.addEventListener('scroll', function() {
    if (!navbar) return;
    if (window.scrollY > 50) {
      navbar.style.background = 'rgba(44, 62, 80, 0.98)';
    } else {
      navbar.style.background = 'rgba(44, 62, 80, 0.95)';
    }
  });

  // --- Intersection Observer for animations ---
  const observerOptions = { threshold: 0.1, rootMargin: '0px 0px -50px 0px' };
  const observer = new IntersectionObserver(function(entries) {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
      }
    });
  }, observerOptions);

  // initialize existing fadeInUp elements
  document.querySelectorAll('.fadeInUp').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(30px)';
    el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    observer.observe(el);
  });

  // --- Counter animation ---
  function animateCounters() {
    const counters = document.querySelectorAll('.fact-number');
    counters.forEach(counter => {
      const raw = counter.textContent || '';
      const target = parseInt(raw.replace('+', ''), 10) || 0;
      const increment = Math.max(1, Math.floor(target / 100));
      let current = 0;
      const timer = setInterval(() => {
        current += increment;
        if (current >= target) {
          counter.textContent = target + (raw.includes('+') ? '+' : '');
          clearInterval(timer);
        } else {
          counter.textContent = Math.floor(current) + (raw.includes('+') ? '+' : '');
        }
      }, 20);
    });
  }

  const factsSection = document.querySelector('.facts-section');
  if (factsSection) {
    const factsObserver = new IntersectionObserver(function(entries) {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          animateCounters();
          factsObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    factsObserver.observe(factsSection);
  }

  // --- Publications: load JSON and render grouped/togglable lists ---
  const pubsContainer = document.getElementById('publications-list');
  if (pubsContainer) {
    fetch('data/publications.json')
      .then(response => {
        if (!response.ok) throw new Error('Failed to load publications.json');
        return response.json();
      })
      .then(data => {
        renderPublicationsGrouped(data, pubsContainer);
      })
      .catch(err => {
        pubsContainer.innerHTML = '<p style="color:#e74c3c">无法加载 publications（请确认 data/publications.json 是否存在并为结构化格式）。</p>';
        console.error(err);
      });
  }

  // Helper: escape HTML
  function esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  // Build and render groups: 2025, 2024, before 2023 (i.e., year <= 2023)
  function renderPublicationsGrouped(list, container) {
    if (!Array.isArray(list) || list.length === 0) {
      container.innerHTML = '<p class="muted">No publications found.</p>';
      return;
    }

    // Normalize: ensure date exists; fallback to year-end if missing
    const normalized = list.map(item => {
      const dateStr = item.date || (item.year ? `${String(item.year)}-12-31` : '1900-01-01');
      const dateObj = new Date(dateStr);
      return {
        id: item.id,
        date: dateObj,
        dateRaw: dateStr,
        year: item.year || (isFinite(dateObj.getFullYear()) ? dateObj.getFullYear() : 0),
        authors: item.authors || '',
        title: item.title || '',
        journal: item.journal || '',
        rest: item.rest || ''
      };
    });

    // Sort by date descending (newest first), then year desc, then id asc
    normalized.sort((a, b) => {
      if (a.date.getTime() !== b.date.getTime()) return b.date - a.date;
      if (b.year !== a.year) return b.year - a.year;
      const ai = Number(a.id), bi = Number(b.id);
      if (!isNaN(ai) && !isNaN(bi)) return ai - bi;
      return String(a.id).localeCompare(String(b.id));
    });

    // Group into three buckets
    const groups = {
      '2025': normalized.filter(p => p.year === 2025),
      '2024': normalized.filter(p => p.year === 2024),
      'before-2023': normalized.filter(p => p.year <= 2023)
    };

    // Build DOM fragment
    const frag = document.createDocumentFragment();

    // helper to create group DOM
    const buildGroup = (key, items, label) => {
      const group = document.createElement('div');
      group.className = 'pub-group';
      group.dataset.groupKey = key;

      // header (clickable)
      const header = document.createElement('div');
      header.className = 'group-header';
      header.tabIndex = 0;
      header.setAttribute('role', 'button');
      header.setAttribute('aria-expanded', 'true');

      const titleEl = document.createElement('h3');
      titleEl.textContent = label;
      header.appendChild(titleEl);

      const rightWrap = document.createElement('div');
      rightWrap.style.display = 'flex';
      rightWrap.style.alignItems = 'center';

      const countEl = document.createElement('div');
      countEl.className = 'group-count';
      countEl.textContent = `(${items.length})`;
      rightWrap.appendChild(countEl);

      const spacer = document.createElement('div');
      spacer.style.width = '12px';
      rightWrap.appendChild(spacer);

      const indicator = document.createElement('div');
      indicator.className = 'group-toggle-indicator';
      indicator.innerHTML = '▾';
      rightWrap.appendChild(indicator);

      header.appendChild(rightWrap);

      // content
      const content = document.createElement('div');
      content.className = 'group-content';
      // initially expanded: set maxHeight to none
      content.style.maxHeight = 'none';
      content.style.opacity = '1';

      // inside content, group further by year (for before-2023 there are multiple years)
      const mapByYear = {};
      items.forEach(it => {
        const y = it.year || 0;
        if (!mapByYear[y]) mapByYear[y] = [];
        mapByYear[y].push(it);
      });
      const yearsSorted = Object.keys(mapByYear).map(Number).sort((a,b) => b - a);
      if (yearsSorted.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'muted';
        empty.textContent = 'No publications in this category.';
        content.appendChild(empty);
      } else {
        yearsSorted.forEach(y => {
          const yearHeader = document.createElement('div');
          yearHeader.className = 'publication-year';
          yearHeader.textContent = y;
          content.appendChild(yearHeader);

          mapByYear[y].forEach(pub => {
            const itemDiv = document.createElement('div');
            itemDiv.className = 'publication-item fadeInUp';
            // build safe HTML with pub-journal span
            const authorsPart = esc((pub.id ? pub.id + '. ' : '') + (pub.authors ? pub.authors + '. ' : ''));
            const titlePart = esc(pub.title ? pub.title + '. ' : '');
            const journalPart = pub.journal ? `<span class="pub-journal">${esc(pub.journal)}</span>` : '';
            const restPart = esc(pub.rest ? ' ' + pub.rest : '');
            itemDiv.innerHTML = `<p>${authorsPart}${titlePart}${journalPart}${restPart}</p>`;

            // animation init
            itemDiv.style.opacity = '0';
            itemDiv.style.transform = 'translateY(30px)';
            itemDiv.style.transition = 'opacity 0.6s ease, transform 0.6s ease';

            content.appendChild(itemDiv);
            observer.observe(itemDiv);
          });
        });
      }

      // toggle logic
      const toggle = () => {
        const collapsed = group.classList.toggle('group-collapsed');
        header.setAttribute('aria-expanded', !collapsed);
        if (collapsed) {
          // collapse: animate maxHeight -> 0
          // set explicit maxHeight to current scrollHeight to allow transition
          const current = content.scrollHeight;
          content.style.maxHeight = current + 'px';
          // force reflow then animate to 0
          requestAnimationFrame(() => {
            content.style.transition = 'max-height .35s ease, opacity .35s ease, padding .35s ease';
            content.style.maxHeight = '0px';
            content.style.opacity = '0';
          });
          indicator.style.transform = 'rotate(-90deg)';
        } else {
          // expand
          // remove maxHeight restriction after transition
          content.style.transition = 'max-height .35s ease, opacity .35s ease, padding .35s ease';
          const autoHeight = calculateAutoHeight(content);
          content.style.maxHeight = autoHeight + 'px';
          content.style.opacity = '1';
          indicator.style.transform = 'rotate(0deg)';
          // after transition, set to none so it can grow dynamically
          const onEnd = () => {
            content.style.maxHeight = 'none';
            content.removeEventListener('transitionend', onEnd);
          };
          content.addEventListener('transitionend', onEnd);
        }
      };

      // keyboard support
      header.addEventListener('click', toggle);
      header.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      });

      group.appendChild(header);
      group.appendChild(content);

      return group;
    };

    // helper to compute full content height (since maxHeight none cannot be read)
    const calculateAutoHeight = (el) => {
      // temporarily set maxHeight to none and get scrollHeight
      const prevMax = el.style.maxHeight;
      el.style.maxHeight = 'none';
      const h = el.scrollHeight;
      el.style.maxHeight = prevMax || 'none';
      return h;
    };

    // Clear container and append groups in order: 2025, 2024, before-2023
    container.innerHTML = '';
    const order = [
      { key: '2025', label: 'Publications — 2025' },
      { key: '2024', label: 'Publications — 2024' },
      { key: 'before-2023', label: 'Publications — 2023 and earlier' }
    ];

    order.forEach(o => {
      const items = groups[o.key] || [];
      const grpEl = buildGroup(o.key, items, o.label);
      container.appendChild(grpEl);
    });
  }
});