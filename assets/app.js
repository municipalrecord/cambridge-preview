(function () {
  'use strict';

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function highlight(text, query) {
    var safe = esc(text);
    if (!query) return safe;
    var parts = query.trim().split(/\s+/).filter(Boolean).map(function (t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    });
    if (!parts.length) return safe;
    var re = new RegExp('(' + parts.join('|') + ')', 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  }

  // 1. Live Boards & Commissions Directory Finder (/boards/)
  window.filterBoardsView = function () {
    var inp = document.getElementById('boards-finder-q');
    var grid = document.querySelector('.topic-index-grid');
    var countEl = document.getElementById('boards-match-count');
    if (!inp || !grid) return;

    var q = inp.value.trim().toLowerCase();
    var items = grid.querySelectorAll('[data-bitem]');
    var shown = 0;
    items.forEach(function (el) {
      var haystack = (el.getAttribute('data-bname') || el.textContent).toLowerCase();
      var vis = !q || haystack.indexOf(q) !== -1;
      el.style.display = vis ? '' : 'none';
      if (vis) shown++;
    });

    grid.querySelectorAll('.topic-index-col').forEach(function (col) {
      var colItems = Array.prototype.slice.call(col.querySelectorAll('[data-bitem]'));
      var anyMatch = colItems.some(function (el) { return el.style.display !== 'none'; });
      col.style.display = (!q || anyMatch) ? '' : 'none';
    });

    if (countEl) {
      countEl.textContent = q
        ? 'Showing ' + shown + ' of ' + items.length + ' matching bodies'
        : 'Showing ' + items.length + ' bodies across 6 topics';
    }
  };

  // 2. Meeting Page Section Filter Pills (/meetings/<date>/) & Board Year Pills (/boards/<slug>/)
  window.filterSection = function (section, btn) {
    document.querySelectorAll('.filter-pill').forEach(function (b) {
      b.classList.remove('active');
    });
    if (btn) btn.classList.add('active');
    document.querySelectorAll('[data-section]').forEach(function (el) {
      var match = section === 'all' || el.getAttribute('data-section') === section;
      el.style.display = match ? '' : 'none';
    });
  };

  window.filterBoardCases = function () {
    var inp = document.getElementById('board-case-q');
    var countEl = document.getElementById('board-case-count');
    if (!inp) return;
    var q = inp.value.trim().toLowerCase();
    var rows = document.querySelectorAll('[data-citem]');
    var shown = 0;
    rows.forEach(function (el) {
      var vis = !q || el.textContent.toLowerCase().indexOf(q) !== -1;
      el.style.display = vis ? '' : 'none';
      if (vis) shown++;
    });
    if (countEl) {
      countEl.textContent = q
        ? shown + ' matching'
        : countEl.getAttribute('data-default') || '';
    }
  };

  window.showOlderBoardYears = function () {
    document.querySelectorAll('.year-index-row[data-older="1"]').forEach(function (el) {
      el.style.display = '';
    });
    var btn = document.getElementById('board-show-more-btn');
    if (btn) btn.style.display = 'none';
  };

  // 3. Advanced Search Engine (/search/)
  var SITE_BASE = (document.documentElement.getAttribute('data-base') || '').replace(/\/$/, '');
  var searchRoot = document.getElementById('search-app');
  if (!searchRoot) return;

  var records = [];
  var activeEra = 'all';
  var browseAll = false;

  var qInput = document.getElementById('adv-q');
  var sortSelect = document.getElementById('adv-sort');
  var counSelect = document.getElementById('adv-councillor');
  var countEl = document.getElementById('adv-count');
  var chipsEl = document.getElementById('adv-chips');
  var welcomeEl = document.getElementById('adv-welcome');
  var resultsEl = document.getElementById('adv-results');

  function inEra(dateStr, era) {
    if (era === 'all') return true;
    var y = parseInt((dateStr || '').slice(0, 4), 10);
    if (era === '2024-2026') return y >= 2024 && y <= 2026;
    if (era === '2020-2023') return y >= 2020 && y <= 2023;
    if (era === '2014-2019') return y >= 2014 && y <= 2019;
    if (era === '1942-2003') return y >= 1942 && y <= 2003;
    return true;
  }

  window.setEra = function (era, btn) {
    activeEra = era;
    document.querySelectorAll('[data-era]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-era') === era);
    });
    window.runSearch();
  };

  window.resetSearchFilters = function () {
    browseAll = false;
    activeEra = 'all';
    if (qInput) qInput.value = '';
    if (sortSelect) sortSelect.value = 'newest';
    if (counSelect) counSelect.value = 'all';
    document.querySelectorAll('input[name="f-body"][value="all"]').forEach(function (el) { el.checked = true; });
    document.querySelectorAll('input[name="f-type"], input[name="f-proc"], input[name="f-extra"]').forEach(function (el) {
      el.checked = false;
    });
    document.querySelectorAll('[data-era]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-era') === 'all');
    });
    window.runSearch();
  };

  window.quickSearch = function (query, body, type) {
    window.resetSearchFilters();
    if (query && qInput) qInput.value = query;
    if (body) {
      document.querySelectorAll('input[name="f-body"]').forEach(function (el) {
        el.checked = el.value === body;
      });
    }
    if (type) {
      document.querySelectorAll('input[name="f-type"]').forEach(function (el) {
        el.checked = el.value === type;
      });
    }
    window.runSearch();
  };

  window.showAllDemoRecords = function () {
    browseAll = true;
    window.runSearch();
  };

  window.runSearch = function () {
    var q = (qInput ? qInput.value : '').trim();
    var sort = sortSelect ? sortSelect.value : 'newest';
    var checkedBody = document.querySelector('input[name="f-body"]:checked');
    var body = checkedBody ? checkedBody.value : 'all';
    var types = Array.prototype.slice.call(document.querySelectorAll('input[name="f-type"]:checked')).map(function (el) { return el.value; });
    var procs = Array.prototype.slice.call(document.querySelectorAll('input[name="f-proc"]:checked')).map(function (el) { return el.value; });
    var extras = Array.prototype.slice.call(document.querySelectorAll('input[name="f-extra"]:checked')).map(function (el) { return el.value; });
    var councillor = counSelect ? counSelect.value : 'all';

    var hasActive = Boolean(q || browseAll || body !== 'all' || types.length || procs.length || extras.length || councillor !== 'all' || activeEra !== 'all');

    // Render active filter chips
    var chips = [];
    if (q) chips.push('Keyword: "' + esc(q) + '"');
    if (body !== 'all') chips.push('Body: ' + esc(body));
    types.forEach(function (t) { chips.push('Type: ' + esc(t)); });
    if (activeEra !== 'all') chips.push('Era: ' + esc(activeEra));
    procs.forEach(function (p) { chips.push('Outcome: ' + esc(p)); });
    if (councillor !== 'all') chips.push('Councillor: ' + esc(councillor));
    extras.forEach(function (ex) { chips.push('Extra: ' + esc(ex)); });

    if (chipsEl) {
      chipsEl.innerHTML = chips.map(function (c) {
        return '<span class="active-chip" onclick="resetSearchFilters()" title="Clear filters">' + c + ' ×</span>';
      }).join('');
    }

    if (!hasActive) {
      if (welcomeEl) welcomeEl.style.display = '';
      if (resultsEl) resultsEl.innerHTML = '';
      if (countEl) countEl.textContent = 'Start with a keyword, body, or filter';
      return;
    }

    if (welcomeEl) welcomeEl.style.display = 'none';

    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    var matches = records.filter(function (r) {
      if (body !== 'all' && r.body !== body) return false;
      if (types.length && types.indexOf(r.type) === -1) return false;
      if (!inEra(r.date, activeEra)) return false;
      if (procs.length && !procs.some(function (p) { return (r.proc || []).indexOf(p) !== -1; })) return false;
      if (councillor !== 'all') {
        var involved = (r.sponsors || []).concat(r.yeas || [], r.nays || [], r.charterBy || []);
        if (involved.indexOf(councillor) === -1) return false;
      }
      if (extras.indexOf('vote') !== -1 && !r.hasVote) return false;
      if (extras.indexOf('pdfs') !== -1 && !(r.pdfs > 0)) return false;
      if (extras.indexOf('multi') !== -1 && !(r.meetings > 1)) return false;
      if (terms.length) {
        var hay = (r.code + ' ' + r.body + ' ' + r.title + ' ' + r.desc + ' ' + r.status + ' ' + (r.sponsors || []).join(' ')).toLowerCase();
        if (!terms.every(function (t) { return hay.indexOf(t) !== -1; })) return false;
      }
      return true;
    });

    matches.sort(function (a, b) {
      return sort === 'oldest' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date);
    });

    if (countEl) {
      countEl.textContent = matches.length === 1 ? '1 matching record' : matches.length + ' matching records';
    }

    if (!matches.length) {
      resultsEl.innerHTML = '<div style="padding:28px 0;color:var(--muted);font-size:14px">No records match the current filters. <a class="reset-link" onclick="resetSearchFilters()">Reset filters</a></div>';
      return;
    }

    resultsEl.innerHTML = matches.map(function (r) {
      var tone = r.tone || 'neutral';
      var href = r.url || (SITE_BASE + '/meetings/2025-06-16/');
      if (SITE_BASE && href.charAt(0) === '/' && href.indexOf(SITE_BASE + '/') !== 0 && href !== SITE_BASE) {
        href = SITE_BASE + href;
      }
      return (
        '<a class="res-row" href="' + esc(href) + '">' +
          '<div class="res-top">' +
            '<div class="agenda-badges">' +
              '<span class="chip">' + esc(r.code) + '</span>' +
              '<span class="badge ' + esc(tone) + '">' + esc(r.status) + '</span>' +
            '</div>' +
            '<span class="section-meta">' + esc(r.body) + ' · ' + esc(r.dateLabel) + '</span>' +
          '</div>' +
          '<h3 class="res-title">' + highlight(r.title, q) + '</h3>' +
          '<p class="res-sub">' + highlight(r.desc, q) + '</p>' +
        '</a>'
      );
    }).join('');
  };

  // Load search-index.json and apply URL parameters (?q=, ?body=, ?type=, ?councillor=)
  fetch(SITE_BASE + '/assets/search-index.json')
    .then(function (resp) { return resp.json(); })
    .then(function (data) {
      records = Array.isArray(data) ? data : [];
      var params = new URLSearchParams(window.location.search);
      var q = params.get('q') || '';
      var body = params.get('body') || '';
      var type = params.get('type') || '';
      var councillor = params.get('councillor') || '';
      var showAll = params.get('all') === '1';

      if (q && qInput) qInput.value = q;
      if (body) {
        document.querySelectorAll('input[name="f-body"]').forEach(function (el) {
          el.checked = el.value === body;
        });
      }
      if (type) {
        document.querySelectorAll('input[name="f-type"]').forEach(function (el) {
          el.checked = el.value === type;
        });
      }
      if (councillor && counSelect) {
        counSelect.value = councillor;
      }
      if (showAll) browseAll = true;
      window.runSearch();
    })
    .catch(function (err) {
      if (countEl) countEl.textContent = 'Search index unavailable (' + err.message + ')';
    });
})();
