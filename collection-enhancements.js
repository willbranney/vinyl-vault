/* VinylVault: playback, wantlist and artist-statistics enhancements.
 * Load after app.js and personal.js, before DOMContentLoaded. No data migration.
 */
(() => {
  'use strict';
  if (typeof VinylApp === 'undefined' || typeof VinylPersonal === 'undefined') return;

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const info = item => item.basic_information || item;
  const score = (app, item) => Number(app.personal.record(item).rating10 ?? (app.personal.record(item).rating || 0) * 2) || 0;
  const genre = (app, item) => app.personal.genreLabel(app.personal.record(item).genre || 'Unassigned');
  const nameOf = name => String(name || 'Unknown artist').replace(/ \(\d+\)$/, '');
  const valueByText = (label, fallback) => [...($('format-choice')?.options || [])].find(o => o.textContent.trim().toLowerCase() === label.toLowerCase())?.value ?? fallback;
  const supported = (app, item, value) => app.recordsForFormat([item], value).length > 0;
  const formatOf = (app, item) => {
    if (typeof app.tileFormat === 'function') {
      const classified = app.tileFormat(item);
      if (classified) return classified === '12 Inch' ? '12-inch' : classified;
    }
    const entries = info(item).formats || [];
    const cd = entries.some(f => String(f.name).toLowerCase() === 'cd');
    const single = entries.some(f => String(f.name).toLowerCase() === 'cd' && (f.descriptions || []).some(d => /^(single|maxi-single|mini-single)$/i.test(d)));
    const singleValue = valueByText('CD Single', null);
    if (cd && (singleValue !== null ? supported(app, item, singleValue) : single)) return 'CD Single';
    if (supported(app, item, valueByText('LP', 'vinyl'))) return 'LP';
    if (cd) return 'CD';
    if (supported(app, item, valueByText('12-inch', '12-inch'))) return '12-inch';
    return entries.map(f => f.name).filter(Boolean).join(' / ') || 'Other';
  };
  const ratingMatches = (s, value) => value === 'all' || (value === 'unrated' ? s === 0 : value.endsWith('+') ? s >= Number(value.slice(0, -1)) : s === Number(value));
  const formatMatches = (actual, selected) => selected === 'all' || (selected === 'CD & LP' ? ['CD','LP'].includes(actual) : actual === selected);
  const ratingOptions = (recommendations = false) => [
    ...(recommendations ? [] : [['all','All ratings'], ['unrated','Unrated']]),
    ['7+','7+ / 10'], ['8+','8+ / 10'], ['9+','9+ / 10'],
    ...Array.from({length: recommendations ? 4 : 10}, (_, i) => [String(10-i), (10-i) + ' / 10'])
  ];
  const select = (label, options, selected) => {
    const field = el('label', 'vv-filter');
    field.append(el('span', 'vv-field-label', label));
    const control = el('select', 'vv-select');
    control.setAttribute('aria-label', label);
    for (const [value, caption] of options) {
      const opt = el('option', '', caption);
      opt.value = value;
      control.append(opt);
    }
    control.value = selected;
    if (!control.value) control.selectedIndex = 0;
    field.append(control);
    return [field, control];
  };
  const image = (url, title, cls) => {
    const frame = el('span', cls + ' vv-cover');
    if (/^https?:\/\//i.test(String(url || ''))) {
      const img = el('img');
      img.src = url;
      img.alt = title || '';
      img.loading = 'lazy';
      img.addEventListener('error', () => img.remove(), {once:true});
      frame.append(img);
    }
    return frame;
  };
  const open = (app, item) => {
    if (item) app.openReleaseModal(info(item).id, app.personal.key(item));
  };
  const historyMatch = (app, play) => {
    const copies = app.collection || [];
    const key = play.copyKey || play.personalKey || play.copy;
    return (key && copies.find(i => app.personal.key(i) === key)) ||
      copies.find(i => play.releaseId ? String(info(i).id) === String(play.releaseId) : info(i).title === play.title && nameOf(info(i).artists?.[0]?.name) === nameOf(play.artist));
  };
  const compactRelease = (app, item) => {
    const data = info(item);
    const button = el('button','vv-release-row');
    button.type = 'button';
    button.setAttribute('aria-label', 'Open ' + data.title);
    button.append(image(data.thumb || data.cover_image, '', 'vv-artist-thumb'));
    const copy = el('span', 'vv-release-text');
    copy.append(el('strong', 'vv-release-title', data.title || 'Untitled'));
    copy.append(el('span', 'vv-release-meta', [formatOf(app,item), genre(app,item), data.year || ''].filter(Boolean).join(' · ')));
    button.append(copy, el('span', 'vv-release-rating', score(app,item) ? '★ ' + score(app,item) + '/10' : 'Unrated'));
    button.addEventListener('click', () => open(app,item));
    return button;
  };

  function normalizePlayback() {
    const now = $('currently-playing');
    const history = $('play-history');
    const spin = $('roulette-modal');
    if (!now || !history || !spin) return;
    const section = now.closest('section');
    if (!section || !section.contains(spin) || !section.contains(history)) return;
    section.classList.add('vv-playback');
    let nowPanel = now.closest('details');
    if (!nowPanel) {
      let body = now;
      while (body.parentElement !== section) body = body.parentElement;
      nowPanel = el('details');
      nowPanel.append(el('summary', '', 'Now Playing'));
      body.replaceWith(nowPanel);
      nowPanel.append(body);
    }
    const panels = [nowPanel, spin, history.closest('details')].filter(Boolean);
    panels.forEach((panel, index) => {
      panel.classList.add('vv-playback-panel');
      let summary = panel.querySelector(':scope > summary');
      if (summary) summary.textContent = ['Now Playing','What to Play','Play History'][index];
    });
    nowPanel.classList.add('vv-now-panel');
    spin.classList.add('vv-spin-panel');
    const historyPanel = history.closest('details');
    historyPanel?.classList.add('vv-history-panel');
    const cover = $('now-playing-cover');
    // Preserve the existing album link/click handler and move no interactive nodes.
    if (cover && nowPanel.contains(cover)) {
      let body = cover;
      while (body.parentElement && body.parentElement !== nowPanel && !body.contains(now)) body = body.parentElement;
      if (body.contains(now)) {
        body.classList.add('vv-now-card');
        let wrapper = body;
        while (wrapper.parentElement && wrapper.parentElement !== nowPanel) {
          wrapper = wrapper.parentElement;
          wrapper.classList.add('vv-now-wrapper');
        }
      }
    }
    history.classList.add('vv-compact-history');
  }

  function compactSpinControls() {
    const genres = $('roulette-genres');
    if (genres) {
      const abbreviations = new Map([
        ['Any genre','Any'], ['All genres','Any'], ['Classic Rock','Rock'],
        ['Classic Soul','Soul'], ['Dance/Electronic','Dance'], ['Indie Rock','Indie'],
        ['Soul/Funk/Reggae/Hip-Hop','Soul/Fnk/Rg/HH'], ['Unassigned','No genre']
      ]);
      for (const label of genres.querySelectorAll('label')) {
        const text = label.querySelector('span');
        const input = label.querySelector('input');
        if (!text || !input) continue;
        const full = label.dataset.fullGenre || text.textContent.trim();
        label.dataset.fullGenre = full;
        label.title = full;
        input.setAttribute('aria-label', full);
        text.textContent = abbreviations.get(full) || full;
      }
    }
    const formats = $('roulette-formats');
    const formatField = formats?.closest('fieldset');
    const ratingField = $('vv-spin-rating')?.closest('label');
    if (formatField && ratingField && formatField.parentElement === ratingField.parentElement &&
      !formatField.parentElement.classList.contains('vv-spin-inline-filters')) {
      const row = el('div','vv-spin-inline-filters');
      formatField.before(row);
      row.append(formatField,ratingField);
    }
  }

  const setup = VinylApp.prototype.setupSpinTiles;
  VinylApp.prototype.setupSpinTiles = function (...args) {
    const result = setup.apply(this,args);
    normalizePlayback();
    const formats = $('roulette-formats');
    if (!document.querySelector('input[name="roulette-format"][value="both"]') && formats) {
      const existing = formats.querySelector('label');
      if (existing) {
        const both = existing.cloneNode(true);
        both.querySelector('input').value = 'both';
        both.querySelector('input').checked = false;
        both.querySelector('span').textContent = 'Both';
        formats.append(both);
      }
    }
    if (!$('vv-spin-rating')) {
      const anchor = formats?.closest('fieldset');
      if (anchor) {
        const [field, control] = select('Rating', ratingOptions(true), '7+');
        control.id = 'vv-spin-rating';
        anchor.after(field);
        control.addEventListener('change', () => {
          $('roulette-result-box')?.classList.add('hidden');
          if ($('roulette-status')) $('roulette-status').textContent = '';
        });
      }
    }
    compactSpinControls();
    return result;
  };

  VinylApp.prototype.spinRoulette = function () {
    const selectedFormat = document.querySelector('input[name="roulette-format"]:checked')?.value || 'vinyl';
    const selectedGenre = document.querySelector('input[name="roulette-genre"]:checked')?.value || '';
    const selectedRating = $('vv-spin-rating')?.value || '7+';
    const choices = this.recordsForFormat(this.collection, selectedFormat)
      .filter(item => ['LP','CD'].includes(formatOf(this,item)))
      .map(item => ({item, s:score(this,item)}))
      .filter(({item,s}) => s >= 7 && ratingMatches(s,selectedRating) &&
        (!selectedGenre || genre(this,item) === this.personal.genreLabel(selectedGenre)));
    const box = $('roulette-result-box');
    const status = $('roulette-status');
    box.classList.add('hidden');
    box.replaceChildren();
    if (!choices.length) {
      status.textContent = 'No matching records for these filters. Try a different rating, genre or format.';
      return;
    }
    status.textContent = '';
    let draw = Math.random() * choices.reduce((sum, c) => sum + c.s - 6, 0);
    const chosen = (choices.find(c => (draw -= c.s - 6) < 0) || choices.at(-1)).item;
    box.classList.add('vv-spin-result');
    box.append(compactRelease(this,chosen));
    const play = el('button','vv-action','Play Now');
    play.type = 'button';
    play.dataset.playCopy = this.personal.key(chosen);
    box.append(play);
    box.classList.remove('hidden');
  };

  const renderHistory = VinylPersonal.prototype.renderHistory;
  VinylPersonal.prototype.renderHistory = function (...args) {
    const result = renderHistory.apply(this,args);
    const list = $('play-history');
    if (!list) return result;
    const plays = Object.values(this.records || this.local || {}).flatMap(r => r.play ? [r.play] : [])
      .sort((a,b) => String(b.at).localeCompare(String(a.at)));
    const app = this.app;
    list.classList.add('vv-compact-history');
    list.replaceChildren();
    if (!plays.length) list.append(el('li','vv-muted','Nothing played yet'));
    for (const play of plays) {
      const matched = historyMatch(app,play);
      const data = matched && info(matched);
      const li = el('li');
      const button = el('button','vv-history-tile');
      button.type = 'button';
      button.disabled = !matched;
      button.setAttribute('aria-label', 'Open ' + play.title);
      button.append(image(play.cover || data?.thumb || data?.cover_image, '', 'vv-history-thumb'));
      const body = el('span','vv-history-text');
      body.append(el('strong','vv-history-title',play.title), el('span','vv-history-artist',play.artist));
      const time = new Date(play.at);
      if (!Number.isNaN(+time)) body.append(el('time','vv-history-date',time.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})));
      button.append(body);
      button.addEventListener('click', () => open(app,matched));
      li.append(button);
      list.append(li);
    }
    return result;
  };

  function renameWantlist() {
    // Keep existing nav buttons and event listeners; change label/icon only.
    for (const button of document.querySelectorAll('[data-tab="wantlist"]')) {
      const label = button.querySelector('span');
      if (label) label.textContent = 'Wantlist';
      else if (button.children.length === 0) button.textContent = 'Wantlist';
      button.querySelector('svg')?.remove();
      button.setAttribute('aria-label','Wantlist');
    }
    const page = $('tab-wantlist');
    const heading = page?.querySelector('h2');
    if (heading) {
      heading.textContent = 'Wantlist';
      if (heading.nextElementSibling?.tagName === 'P') heading.nextElementSibling.remove();
    }
  }

  // Move by one-based position, using the same account-specific rank store as the original controls.
  // Never mutate Discogs entries or personal records when reordering.
  function moveRank(app, item, position) {
    const order = app.rankedWantlist().map(entry => info(entry).id);
    const from = order.findIndex(id => String(id) === String(info(item).id));
    const to = Number(position) - 1;
    if (!Number.isInteger(to) || to < 0 || to >= order.length || from < 0) return false;
    if (from !== to) {
      order.splice(to,0,order.splice(from,1)[0]);
      localStorage.setItem(app.wantlistRankKey(),JSON.stringify(order));
      app.renderWantlist();
    }
    return true;
  }

  const originalWantlist = VinylApp.prototype.renderWantlist;
  VinylApp.prototype.renderWantlist = function (...args) {
    const container = $('wantlist-container');
    if (!container || typeof this.rankedWantlist !== 'function' || typeof this.wantlistRankKey !== 'function') {
      return originalWantlist.apply(this,args);
    }
    renameWantlist();
    const entries = this.rankedWantlist();
    if (!entries.length) return originalWantlist.apply(this,args);
    container.replaceChildren();
    const summary = el('p','vv-wantlist-summary',entries.length + (entries.length === 1 ? ' wanted record' : ' wanted records'));
    container.append(summary);
    const grid = el('div','vv-wantlist-grid');
    const announcement = el('p','vv-wantlist-announcement');
    announcement.setAttribute('role','status');
    container.append(announcement,grid);
    for (const [index,item] of entries.entries()) {
      const data = info(item);
      const title = data.title || 'Untitled';
      const artist = (data.artists || []).map(a=>nameOf(a.name)).join(', ') || 'Unknown artist';
      const tile = el('article','vv-wantlist-tile');
      const head = el('div','vv-wantlist-head');
      head.append(image(data.thumb || data.cover_image,'','vv-wantlist-cover'));
      const description = el('div','vv-wantlist-copy');
      const name = el('h3','vv-wantlist-title',title);
      name.title = title;
      const byline = el('p','vv-wantlist-byline',[artist,data.year || '',formatOf(this,item)].filter(Boolean).join(' · '));
      byline.title = byline.textContent;
      description.append(name,byline);
      if (item.notes) {
        const notes = el('p','vv-wantlist-notes',item.notes);
        notes.title = item.notes;
        description.append(notes);
      }
      head.append(description);
      tile.append(head);
      const actions = el('div','vv-wantlist-actions');
      const form = el('form','vv-rank-form');
      const input = el('input','vv-rank-number');
      input.type = 'number';
      input.min = '1';
      input.max = String(entries.length);
      input.step = '1';
      input.value = String(index + 1);
      input.required = true;
      input.setAttribute('aria-label','Position for ' + title + ' (1 to ' + entries.length + ')');
      const move = el('button','vv-wantlist-button','Move');
      move.type = 'submit';
      move.title = 'Move to this numbered position';
      form.append(input,move);
      form.addEventListener('submit', event => {
        event.preventDefault();
        if (!input.checkValidity()) { input.reportValidity(); return; }
        const position = Number(input.value);
        try {
          if (!moveRank(this,item,position)) {
            announcement.textContent = 'Enter a position from 1 to ' + entries.length + '.';
            return;
          }
          this.showToast?.(title + ' moved to position ' + position);
          $('wantlist-container')?.querySelectorAll('.vv-rank-number')[position-1]?.focus();
        } catch {
          announcement.textContent = 'Could not save the order. Please try again.';
        }
      });
      const deals = el('button','vv-wantlist-button vv-wantlist-deals','Market deals');
      deals.type = 'button';
      deals.setAttribute('aria-label','Open market deals for ' + title);
      deals.addEventListener('click',()=>this.openDealScanner(data.id));
      const acquired = el('button','vv-wantlist-button vv-wantlist-acquired','Got it');
      acquired.type = 'button';
      acquired.setAttribute('aria-label','Move ' + title + ' to collection');
      acquired.addEventListener('click',()=>this.moveWantToCollection(data.id));
      actions.append(form,deals,acquired);
      tile.append(actions);
      grid.append(tile);
    }
  };

  const renderStats = VinylApp.prototype.renderStatsView;
  VinylApp.prototype.renderStatsView = function (...args) {
    const result = renderStats.apply(this,args);
    const list = $('biggest-artists');
    if (!list) return result;
    const app = this;
    const catalogue = app.collection || [];
    const state = app.vvArtistFilters ||= {format:'all',genre:'all',rating:'all'};
    const openArtists = app.vvOpenArtists ||= new Set();
    const filterBar = el('div','vv-filters');
    const allFormats = ['LP','CD','CD Single','12-inch',...new Set(catalogue.map(item => formatOf(app,item)).filter(f => !['LP','CD','CD Single','12-inch'].includes(f)))];
    const genres = [...new Set(catalogue.map(item => genre(app,item)))].sort((a,b) => a.localeCompare(b));
    const [formatField,formatControl] = select('Format',[['all','All formats'],['CD & LP','CD & LP'],...allFormats.map(f=>[f,f])],state.format);
    const [genreField,genreControl] = select('Genre',[['all','All genres'],...genres.map(g=>[g,g])],state.genre);
    const [ratingField,ratingControl] = select('Rating',ratingOptions(),state.rating);
    filterBar.append(formatField,genreField,ratingField);
    const summary = el('p','vv-muted');
    const clear = el('button','vv-clear','Reset filters');
    clear.type = 'button';
    filterBar.append(clear);
    list.before(filterBar,summary);
    list.classList.add('vv-artist-list');

    function populate() {
      state.format = formatControl.value;
      state.genre = genreControl.value;
      state.rating = ratingControl.value;
      const filtered = catalogue.filter(item => formatMatches(formatOf(app,item),state.format) &&
        (state.genre === 'all' || genre(app,item) === state.genre) && ratingMatches(score(app,item),state.rating));
      const groups = new Map();
      for (const item of filtered) {
        const names = [...new Set((info(item).artists || []).map(a=>nameOf(a.name)))];
        for (const name of names.length ? names : ['Unknown artist']) {
          if (!groups.has(name)) groups.set(name,[]);
          groups.get(name).push(item);
        }
      }
      const sorted = [...groups].sort(([a,itemsA],[b,itemsB])=>itemsB.length-itemsA.length || a.localeCompare(b));
      summary.textContent = filtered.length + ' matching releases · ' + groups.size + ' artists';
      list.replaceChildren();
      if (!sorted.length) {
        list.append(el('li','vv-muted','No artists match these filters.'));
        return;
      }
      // Render initial results with a Show more action rather than truncating the filtered rankings.
      let limit = 20;
      function page() {
        list.replaceChildren();
        for (const [name,items] of sorted.slice(0,limit)) {
          const li = el('li','vv-artist');
          const details = el('details');
          details.open = openArtists.has(name);
          const heading = el('summary','vv-artist-summary');
          const title = el('span','vv-artist-name',name);
          const count = el('span','vv-artist-count',items.length + (items.length === 1 ? ' release' : ' releases'));
          heading.append(title,count);
          details.append(heading);
          const body = el('div','vv-artist-body');
          const counts = new Map();
          for (const item of items) {
            const f = formatOf(app,item);
            counts.set(f,(counts.get(f)||0)+1);
          }
          const rated = items.map(i=>score(app,i)).filter(Boolean);
          const stat = el('p','vv-artist-breakdown',[...counts].map(([f,n])=>n+' '+f).join(' · ') +
            (rated.length ? ' · Avg rating '+(rated.reduce((a,b)=>a+b,0)/rated.length).toFixed(1)+'/10' : ' · Unrated'));
          body.append(stat);
          const rows = el('div','vv-artist-releases');
          for (const item of [...items].sort((a,b)=>(info(a).title || '').localeCompare(info(b).title || ''))) rows.append(compactRelease(app,item));
          body.append(rows);
          details.append(body);
          details.addEventListener('toggle',()=>details.open ? openArtists.add(name) : openArtists.delete(name));
          li.append(details);
          list.append(li);
        }
        if (limit < sorted.length) {
          const li = el('li');
          const more = el('button','vv-clear','Show more artists (' + (sorted.length-limit) + ' remaining)');
          more.type='button';
          more.addEventListener('click',()=>{limit+=30;page();});
          li.append(more);
          list.append(li);
        }
      }
      page();
    }
    for (const control of [formatControl,genreControl,ratingControl]) control.addEventListener('change',populate);
    clear.addEventListener('click',()=>{formatControl.value=genreControl.value=ratingControl.value='all';populate();});
    populate();
    return result;
  };
  const applyFilters = VinylApp.prototype.applyFilters;
  if (typeof applyFilters === 'function') {
    VinylApp.prototype.applyFilters = function (...args) {
      const result = applyFilters.apply(this,args);
      if (this.currentTab === 'stats') this.renderStatsView();
      return result;
    };
  }
  document.addEventListener('DOMContentLoaded',()=>{normalizePlayback();renameWantlist();});
})();
