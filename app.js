/**
 * VinylVault Main Application Controller
 */

class VinylApp {
  constructor() {
    this.currentTab = 'collection';
    this.currentView = 'grid'; // 'grid' | 'list'
    this.collection = [];
    this.wantlist = [];
    this.folders = [];
    this.filteredCollection = [];
    this.scanner = null;
    this.isScanning = false;
    this.activeFilter = {
      search: '',
      genre: 'all',
      decade: 'all',
      rating: 'all',
      format: 'vinyl',
      sort: 'artist_asc'
    };

    this.releaseDetails = new Map();
    document.addEventListener('toggle', event => {
      if (event.target.matches?.('[data-release-details]')) this.loadReleasePanel(event.target);
    }, true);
    this.lastDiscogsSync = 0;
    this.syncPromise = null;
    this.demoSelected = false;
    this.personal = new VinylPersonal(this);
    this.init();
  }

  async init() {
    this.populateSettingsInputs();
    this.bindEvents();
    const service = window.discogsService;
    if (service.token && service.username) {
      service.isDemoMode = false;
      this.restoreSyncCache();
      await this.loadData();
    } else {
      this.setDiscogsStatus('Waiting for Google sign-in to restore your saved Discogs connection.');
    }
    this.render();
    this.updateStats();
  }

  populateSettingsInputs() {
    const creds = window.discogsService.getCredentials();
    const tokenInput = document.getElementById('settings-token');
    const userInput = document.getElementById('settings-username');
    const openAiInput = document.getElementById('settings-openai-key');
    if (tokenInput && creds.token) tokenInput.value = creds.token;
    if (userInput && creds.username) userInput.value = creds.username;
    if (openAiInput && window.collectionAIAnalyzer.openAiKey) openAiInput.value = window.collectionAIAnalyzer.openAiKey;
  }

  // Bind all UI event handlers
  bindEvents() {
    // Navigation Tabs (Desktop & Mobile)
    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.getAttribute('data-tab');
        this.switchTab(tab);
      });
    });

    // View switcher (Grid vs List)
    document.getElementById('view-grid-btn')?.addEventListener('click', () => this.switchView('grid'));
    document.getElementById('view-list-btn')?.addEventListener('click', () => this.switchView('list'));

    // Search input
    const searchInput = document.getElementById('collection-search');
    const clearSearch = document.getElementById('clear-collection-search');
    const updateSearch = () => {
      this.activeFilter.search = searchInput.value.trim().toLowerCase();
      clearSearch.hidden = searchInput.value.length === 0;
      this.applyFilters();
    };
    searchInput.addEventListener('input', updateSearch);
    clearSearch.addEventListener('click', () => {
      searchInput.value = '';
      updateSearch();
      searchInput.focus();
    });

    const formatChoice = document.getElementById('format-choice');
    formatChoice.value = this.activeFilter.format;
    formatChoice.addEventListener('change', () => {
      this.activeFilter.format = formatChoice.value;
      this.populateFilterDropdowns();
      this.applyFilters();
      this.switchTab(this.currentTab);
    });

    // Genre Filter
    document.getElementById('filter-genre')?.addEventListener('change', (e) => {
      this.activeFilter.genre = e.target.value;
      this.applyFilters();
    });

    // Decade Filter
    document.getElementById('filter-decade')?.addEventListener('change', (e) => {
      this.activeFilter.decade = e.target.value;
      this.applyFilters();
    });

    // Rating Filter (personal ratings out of 10)
    const ratingFilter = document.getElementById('filter-rating');
    if (ratingFilter) {
      ratingFilter.value = this.activeFilter.rating;
      ratingFilter.addEventListener('change', () => {
        this.activeFilter.rating = ratingFilter.value;
        this.applyFilters();
      });
    }

    // Sort Filter
    document.getElementById('filter-sort')?.addEventListener('change', (e) => {
      this.activeFilter.sort = e.target.value;
      this.applyFilters();
    });

    this.setupSpinTiles();
    document.getElementById('roulette-pick').addEventListener('click', () => this.spinRoulette());

    document.getElementById('wantlist-container').addEventListener('click', event => {
      const button = event.target.closest('[data-rank-action]');
      if (!button) return;
      const order = this.rankedWantlist().map(item => (item.basic_information || item).id);
      const from = Number(button.dataset.rankIndex);
      const action = button.dataset.rankAction;
      const to = action === 'top' ? 0 : from + (action === 'up' ? -1 : 1);
      if (from === to || from < 0 || from >= order.length || to < 0 || to >= order.length) return;
      order.splice(to, 0, order.splice(from, 1)[0]);
      localStorage.setItem(this.wantlistRankKey(), JSON.stringify(order));
      this.renderWantlist();
      const list = document.getElementById('wantlist-container');
      const controls = [...list.querySelectorAll('[data-rank-index="' + to + '"]')];
      (controls.find(control => control.dataset.rankAction === action && !control.disabled) ||
        controls.find(control => !control.disabled))?.focus();
    });

    // Barcode Scanner Controls
    document.getElementById('start-camera-scan-btn')?.addEventListener('click', () => {
      this.toggleCameraScanner();
    });

    document.getElementById('barcode-manual-search-btn')?.addEventListener('click', () => {
      const query = document.getElementById('barcode-manual-input')?.value;
      if (query) this.searchDiscogsDatabase(query);
    });

    document.getElementById('barcode-manual-input')?.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        const query = e.target.value;
        if (query) this.searchDiscogsDatabase(query);
      }
    });

    // Settings Form
    document.getElementById('save-settings-btn')?.addEventListener('click', () => {
      this.saveSettings();
    });

    document.getElementById('demo-mode-btn')?.addEventListener('click', async () => {
      if (this.syncPromise) await this.syncPromise;
      this.demoSelected = true;
      window.discogsService.showDemo();
      this.loadData();
      this.showToast('Switched to Demo Collection');
    });
    document.querySelectorAll('[data-discogs-refresh], #discogs-refresh-btn').forEach(btn => btn.addEventListener('click', () => this.restoreDiscogs()));

    // Export Data Buttons (Google Drive / JSON / CSV)
    document.getElementById('export-json-btn')?.addEventListener('click', () => this.exportCollectionJSON());
    document.getElementById('export-csv-btn')?.addEventListener('click', () => this.exportCollectionCSV());

    // AI Custom Query Button
    document.getElementById('run-custom-ai-btn')?.addEventListener('click', () => this.runCustomAiQuery());
  }

  setDiscogsStatus(message) {
    document.querySelectorAll('[data-discogs-status]').forEach(el => { el.textContent = message; });
  }

  restoreSyncCache() {
    const service = window.discogsService;
    if (!service.username || this.collection.length) return;
    try {
      const cache = JSON.parse(sessionStorage.getItem('vinyl_sync_cache') || 'null');
      if (!cache || cache.username !== service.username || Date.now() - cache.at >= 4 * 3600000) return;
      if (!Array.isArray(cache.collection) || !Array.isArray(cache.wantlist) || !Array.isArray(cache.folders)) return;
      this.collection = cache.collection;
      this.wantlist = cache.wantlist;
      this.folders = cache.folders;
      this.lastDiscogsSync = cache.at;
      this.populateFilterDropdowns();
      this.applyFilters();
      this.updateStats();
    } catch {}
  }

  saveSyncCache() {
    try { sessionStorage.setItem('vinyl_sync_cache', JSON.stringify({username:window.discogsService.username,at:this.lastDiscogsSync,collection:this.collection,wantlist:this.wantlist,folders:this.folders})); } catch {}
  }

  pauseDiscogs(error) {
    this.setDiscogsStatus(error.message + ' No automatic retries. Use Sync Discogs now after the cooldown.' + (this.lastDiscogsSync ? ' Last synced ' + new Date(this.lastDiscogsSync).toLocaleString() + '.' : ''));
  }

  // The private worker only restores credentials after Google verifies the owner.
  // Discogs requests always go directly from this browser to Discogs.
  async connectDiscogsCloud(googleToken) {
    const service = window.discogsService;
    if (this.demoSelected || (service.token && service.username)) return;
    if (this.cloudRestorePromise) return this.cloudRestorePromise;
    this.setDiscogsStatus('Restoring your saved Discogs connection…');
    this.cloudRestorePromise = (async () => {
      try {
        const response = await fetch(new URL('/discogs-credentials', window.vinylVaultCloud.endpoint), {
          headers: { Authorization: 'Bearer ' + googleToken }, cache: 'no-store', credentials: 'omit'
        });
        if (!response.ok) throw new Error('Could not restore the saved connection (HTTP ' + response.status + ')');
        const data = await response.json();
        if (typeof data.token !== 'string' || !data.token.trim() || typeof data.username !== 'string' || !data.username.trim()) throw new Error('Saved connection is incomplete');
        // Do not override any credentials entered manually while the request was pending.
        if (this.demoSelected || (service.token && service.username)) return;
        service.cloudMode = false;
        service.cloudToken = '';
        service.token = data.token.trim();
        service.username = data.username.trim();
        service.isDemoMode = false;
        document.getElementById('settings-username').value = service.username;
        // The centrally stored key remains the source of truth; no browser storage is required.
        this.restoreSyncCache();
        await this.loadData();
      } catch (err) {
        if (!service.token || !service.username) this.setDiscogsStatus('Saved Discogs connection: ' + err.message + '. Use Sync Discogs now to retry.');
      } finally { this.cloudRestorePromise = null; }
    })();
    return this.cloudRestorePromise;
  }

  restoreDiscogs() {
    this.demoSelected = false;
    const service = window.discogsService;
    if (service.token && service.username) {
      service.isDemoMode = false;
      if (Date.now() < service.cooldownUntil()) return this.pauseDiscogs(service.cooldownError());
      this.restoreSyncCache();
      return this.loadData();
    }
    if (this.personal.token) return this.connectDiscogsCloud(this.personal.token);
    this.setDiscogsStatus('Sign in with Google to restore your saved Discogs connection.');
    this.switchTab('settings');
  }

  // Load Collection & Wantlist
  async loadData() {
    if (this.syncPromise) return this.syncPromise;
    const service = window.discogsService;
    if (!service.isDemoMode && Date.now() < service.cooldownUntil()) return this.pauseDiscogs(service.cooldownError());
    this.syncPromise = this.performDiscogsSync();
    try { return await this.syncPromise; }
    finally { this.syncPromise = null; }
  }

  async performDiscogsSync() {
    this.setDiscogsStatus('Syncing Discogs…');
    const blocking = !this.collection.length;
    if (blocking) this.showLoading(true, 'Syncing Discogs Collection...');
    try {
      const collection = await window.discogsService.getAllCollection((page, totalPages, loaded, total) => {
        if (blocking) this.showLoading(true, `Syncing Collection: Page ${page}/${totalPages} (${loaded}/${total} records)...`);
      });
      
      if (blocking) this.showLoading(true, 'Syncing Wantlist...');
      const wantlist = await window.discogsService.getAllWantlist((page, totalPages, loaded, total) => {
        if (blocking) this.showLoading(true, `Syncing Wantlist: Page ${page}/${totalPages} (${loaded}/${total} items)...`);
      });

      this.folders = await window.discogsService.getFolders();
      this.collection = collection;
      this.personal.renderHistory();
      this.wantlist = wantlist;
      this.populateFilterDropdowns();
      this.applyFilters();
      this.updateStats();
      if (!window.discogsService.isDemoMode) {
        this.lastDiscogsSync = Date.now();
        window.discogsService.clearRateLimit();
        this.saveSyncCache();
        this.setDiscogsStatus('Discogs connected · Last synced ' + new Date(this.lastDiscogsSync).toLocaleString());
      } else this.setDiscogsStatus('Demo collection · Your Discogs connection is unchanged.');
      if (this.currentTab === 'wantlist') this.renderWantlist();
      this.showToast(`Imported ${this.collection.length} records & ${this.wantlist.length} wantlist items!`);
    } catch (err) {
      if (err.status === 429) { this.pauseDiscogs(err); return; }
      this.setDiscogsStatus('Sync failed: ' + err.message + (this.lastDiscogsSync ? ' · Last successful sync ' + new Date(this.lastDiscogsSync).toLocaleString() : ''));
      console.error('Failed to load data:', err);
      this.showToast(`Error: ${err.message}`, 'error');
    } finally {
      this.showLoading(false);
    }
  }

  recordsForFormat(records, format = this.activeFilter.format) {
    return records.filter(item => {
      const info = item.basic_information || item;
      return (info.formats || []).some(entry => {
        const name = entry.name?.toLowerCase();
        const descriptions = entry.descriptions || [];
        // Use Discogs' explicit Single or Maxi-Single format tag, not the title or track count.
        const cdSingle = name === 'cd' && descriptions.some(value => /^(?:maxi[- ]?)?single$/i.test(value.trim()));
        if (format === 'cd-single') return cdSingle;
        if (format === 'cd') return name === 'cd' && !cdSingle;
        if (format === 'both' && name === 'cd') return !cdSingle;
        const lp = descriptions.some(value => /^(?:\d+x)?LP$/i.test(value));
        const twelve = descriptions.some(value => /^(?:\d+x)?12\s*["″]$|^12 inch$/i.test(value));
        // These Discogs pressings use the 12-inch size without the LP tag.
        const albumPressing = [15903, 11722802, 31768, 9936773].includes(Number(info.id));
        const isLp = lp || albumPressing;
        return name === 'vinyl' && ((format === 'vinyl' || format === 'both') ? isLp : twelve && !isLp);
      });
    });
  }

  // Use the same classification as the collection filters, including known LP pressings.
  tileFormat(item) {
    if (this.recordsForFormat([item], 'vinyl').length) return 'LP';
    if (this.recordsForFormat([item], 'cd-single').length) return 'CD Single';
    if (this.recordsForFormat([item], 'cd').length) return 'CD';
    if (this.recordsForFormat([item], '12-inch').length) return '12 Inch';
    return '';
  }

  // Populate dynamic genres & decades into filter dropdowns
  populateFilterDropdowns() {
    const genreSelect = document.getElementById('filter-genre');
    const decadeSelect = document.getElementById('filter-decade');

    const genres = new Set();
    const decades = new Set();

    this.recordsForFormat(this.collection).forEach(item => {
      const info = item.basic_information || item;
      genres.add(this.personal.record(item).genre || 'Unassigned');
      if (info.year && info.year > 1900) {
        decades.add(`${Math.floor(info.year / 10) * 10}s`);
      }
    });

    if (genreSelect) {
      genreSelect.innerHTML = '<option value="all">All Genres</option>';
      Array.from(genres).sort().forEach(g => {
        genreSelect.innerHTML += `<option value="${g}">${this.personal.genreLabel(g)}</option>`;
      });
    }

    if (decadeSelect) {
      decadeSelect.innerHTML = '<option value="all">All Decades</option>';
      Array.from(decades).sort().reverse().forEach(d => {
        decadeSelect.innerHTML += `<option value="${d}">${d}</option>`;
      });
    }
    for (const [key, select] of [['genre', genreSelect], ['decade', decadeSelect]]) {
      if (!select) continue;
      select.value = this.activeFilter[key];
      if (!select.value) select.value = this.activeFilter[key] = 'all';
    }
  }

  // Filter & Sort Collection
  applyFilters() {
    const { search, genre, decade, rating, sort } = this.activeFilter;

    let list = this.recordsForFormat(this.collection).filter(item => {
      const info = item.basic_information || item;
      const title = (info.title || "").toLowerCase();
      const artist = (info.artists?.[0]?.name || "").toLowerCase();
      const catno = (info.labels?.[0]?.catno || "").toLowerCase();
      const barcode = [info.barcode, ...(info.identifiers || []).filter(id => id.type === 'Barcode').map(id => id.value)].filter(Boolean).flat().join(' ').toLowerCase();

      // Search match
      const matchesSearch = !search || 
        title.includes(search) || 
        artist.includes(search) || 
        catno.includes(search) || 
        barcode.includes(search);

      // Genre match
      const matchesGenre = genre === 'all' || (this.personal.record(item).genre || 'Unassigned') === genre;

      // Decade match
      const itemDecade = info.year ? `${Math.floor(info.year / 10) * 10}s` : '';
      const matchesDecade = decade === 'all' || itemDecade === decade;

      const personal = this.personal.record(item);
      const score = personal.rating10 ?? (personal.rating || 0) * 2;
      const matchesRating = rating === 'all' || (rating.startsWith('min:') ? score >= Number(rating.slice(4)) : score === Number(rating));
      return matchesSearch && matchesGenre && matchesDecade && matchesRating;
    });

    // Sorting
    list.sort((a, b) => {
      const infoA = a.basic_information || a;
      const infoB = b.basic_information || b;
      const artistA = (infoA.artists?.[0]?.name || "").toLowerCase();
      const artistB = (infoB.artists?.[0]?.name || "").toLowerCase();

      switch (sort) {
        case 'artist_asc': return artistA.localeCompare(artistB);
        case 'artist_desc': return artistB.localeCompare(artistA);
        case 'title_asc': return (infoA.title || "").localeCompare(infoB.title || "");
        case 'year_desc': return (infoB.year || 0) - (infoA.year || 0);
        case 'year_asc': return (infoA.year || 0) - (infoB.year || 0);
        case 'added_desc': return new Date(b.date_added || 0) - new Date(a.date_added || 0);
        case 'played_desc': return this.personal.lastPlayedTimestamp(b) - this.personal.lastPlayedTimestamp(a) || artistA.localeCompare(artistB) || (infoA.title || '').localeCompare(infoB.title || '');
        default: return 0;
      }
    });

    this.filteredCollection = list;
    this.renderCollection();
    this.updateResultCount();
  }

  switchTab(tabName) {
    this.currentTab = tabName;

    // Update buttons
    document.querySelectorAll('[data-tab]').forEach(btn => {
      if (btn.getAttribute('data-tab') === tabName) {
        btn.classList.add('text-amber-400', 'border-amber-400', 'bg-amber-400/10');
        btn.classList.remove('text-zinc-400', 'border-transparent');
      } else {
        btn.classList.remove('text-amber-400', 'border-amber-400', 'bg-amber-400/10');
        btn.classList.add('text-zinc-400', 'border-transparent');
      }
    });

    // Update views
    document.querySelectorAll('.tab-content').forEach(view => {
      view.classList.add('hidden');
    });

    const activeView = document.getElementById(`tab-${tabName}`);
    if (activeView) {
      activeView.classList.remove('hidden');
    }

    // Stop scanner if switching away from search tab
    if (tabName !== 'search' && this.isScanning) {
      this.stopCameraScanner();
    }

    if (tabName === 'ai') {
      this.renderAiGapAnalysis();
    } else if (tabName === 'wantlist') {
      this.renderWantlist();
    } else if (tabName === 'stats') {
      this.renderStatsView();
    } else if (tabName === 'settings') {
      this.populateSettingsInputs();
    }
  }

  switchView(viewType) {
    this.currentView = viewType;
    const gridBtn = document.getElementById('view-grid-btn');
    const listBtn = document.getElementById('view-list-btn');

    if (viewType === 'grid') {
      gridBtn?.classList.add('bg-zinc-800', 'text-amber-400');
      listBtn?.classList.remove('bg-zinc-800', 'text-amber-400');
    } else {
      listBtn?.classList.add('bg-zinc-800', 'text-amber-400');
      gridBtn?.classList.remove('bg-zinc-800', 'text-amber-400');
    }

    this.renderCollection();
  }

  // Render Collection (Grid or List View)
  renderCollection() {
    const container = document.getElementById('collection-container');
    if (!container) return;

    if (this.filteredCollection.length === 0) {
      container.innerHTML = `
        <div class="col-span-full py-16 text-center">
          <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
          </div>
          <h3 class="text-lg font-bold text-zinc-300">No Records Match</h3>
          <p class="text-sm text-zinc-500 mt-1 max-w-sm mx-auto">Try adjusting your search terms or filters.</p>
        </div>
      `;
      return;
    }

    if (this.currentView === 'grid') {
      container.className = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6";
      container.innerHTML = this.filteredCollection.map(item => this._renderGridCard(item)).join('');
    } else {
      container.className = "flex flex-col gap-3";
      container.innerHTML = this.filteredCollection.map(item => this._renderListItem(item)).join('');
    }

    // Attach card click handlers for details modal
    container.querySelectorAll('[data-release-id]').forEach(el => {
      el.addEventListener('click', (e) => {
        // Prevent opening modal if clicking specific action button
        if (e.target.closest('button, select, details, [data-personal-controls]')) return;
        const id = el.getAttribute('data-release-id');
        this.openReleaseModal(id, el.dataset.personalCopy);
      });
    });
  }

  releasePanel(info) {
    const id = Number(info.id);
    if (!Number.isSafeInteger(id) || id < 1) return '';
    return `<details data-release-details="${id}" class="mt-2 text-xs text-zinc-300">
      <summary class="cursor-pointer">Sleeve notes &amp; track listing</summary>
      <div class="pt-2 whitespace-pre-wrap break-words"></div>
    </details>`;
  }

  async loadReleasePanel(panel) {
    if (!panel.open || panel.dataset.loaded) return;
    const body = panel.querySelector('div');
    if (window.discogsService.isDemoMode) {
      body.textContent = 'Connect Discogs to see release details.';
      return;
    }
    panel.dataset.loaded = 'true';
    body.textContent = 'Loading release details…';
    const id = Number(panel.dataset.releaseDetails);
    try {
      if (!this.releaseDetails.has(id)) {
        this.releaseDetails.set(id, window.discogsService.getReleaseDetails(id));
      }
      const release = await this.releaseDetails.get(id);
      body.replaceChildren();
      const notes = document.createElement('p');
      notes.textContent = release.notes || 'Discogs has no release notes for this pressing.';
      const tracks = document.createElement('ol');
      tracks.className = 'mt-2 space-y-1';
      const addTracks = (entries, parent) => {
        for (const entry of entries || []) {
          const item = document.createElement('li');
          item.textContent = [entry.position, entry.title, entry.duration].filter(Boolean).join(' · ');
          if (entry.sub_tracks?.length) {
            const nested = document.createElement('ol');
            nested.className = 'pl-3';
            addTracks(entry.sub_tracks, nested);
            item.append(nested);
          }
          parent.append(item);
        }
      };
      addTracks(release.tracklist, tracks);
      if (!tracks.children.length) tracks.textContent = 'Discogs has no track listing for this pressing.';
      body.append(notes, tracks);
    } catch {
      delete panel.dataset.loaded;
      this.releaseDetails.delete(id);
      body.textContent = 'Could not load release details. Close and reopen to retry.';
    }
  }

  _renderGridCard(item) {
    const info = item.basic_information || item;
    const artist = info.artists?.[0]?.name || "Unknown Artist";
    const cover = info.cover_image || info.thumb || "https://images.unsplash.com/photo-1539185441755-769473a23570?w=400";
    const formatDesc = this.tileFormat(item);
    const label = info.labels?.[0]?.name || "Original Press";

    return `
      <div data-release-id="${info.id}" data-personal-copy="${this.personal.key(item)}" class="vinyl-sleeve group cursor-pointer bg-zinc-900/80 hover:bg-zinc-800/90 border border-zinc-800/80 hover:border-amber-500/40 rounded-xl p-3 flex flex-col justify-between transition-all duration-300">
        <!-- Vinyl Record Peep Behind Cover -->
        <div class="relative w-full aspect-square rounded-lg overflow-hidden bg-black mb-3 shadow-md">
          <img src="${cover}" alt="${info.title}" loading="lazy" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
          <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2.5">
            <span class="text-xs font-semibold text-amber-300 flex items-center gap-1">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
              Inspect Matrix
            </span>
          </div>
          ${info.year ? `<span class="absolute top-2 left-2 px-2 py-0.5 text-[10px] font-bold rounded-md bg-black/75 backdrop-blur-md text-zinc-300 border border-white/10">${info.year}</span>` : ''}
        </div>

        <div class="flex-1 flex flex-col justify-between">
          <div>
            <h4 class="font-bold text-sm text-zinc-100 line-clamp-1 group-hover:text-amber-400 transition-colors">${info.title}</h4>
            <p class="text-xs font-medium text-zinc-400 line-clamp-1 mt-0.5">${artist}</p>
          </div>
          
          ${this.personal.controls(item)}
          ${this.releasePanel(info)}
          <div class="mt-2.5 pt-2 border-t border-zinc-800/60 flex items-center justify-between text-[11px] text-zinc-500">
            <span class="truncate max-w-[110px]" title="${formatDesc}">${formatDesc}</span>
            <span class="text-amber-400/90 font-mono font-semibold">${item.estimated_value?.median ? `$${item.estimated_value.median}` : ''}</span>
          </div>
        </div>
      </div>
    `;
  }

  _renderListItem(item) {
    const info = item.basic_information || item;
    const artist = info.artists?.[0]?.name || "Unknown Artist";
    const cover = info.thumb || info.cover_image;
    const formats = this.tileFormat(item);

    return `
      <div data-release-id="${info.id}" data-personal-copy="${this.personal.key(item)}" class="group cursor-pointer bg-zinc-900/60 hover:bg-zinc-800/80 border border-zinc-800/80 hover:border-amber-500/30 rounded-xl p-3 flex items-center justify-between gap-4 transition-all">
        <div class="flex items-center gap-3.5 min-w-0">
          <img src="${cover}" alt="${info.title}" class="w-12 h-12 rounded-lg object-cover flex-shrink-0 border border-zinc-800" />
          <div class="min-w-0">
            <h4 class="font-bold text-sm text-zinc-100 truncate group-hover:text-amber-400">${info.title}</h4>
            <p class="text-xs text-zinc-400 truncate">${artist} • <span class="text-zinc-500">${info.year || 'N/A'}</span></p>
            ${this.personal.controls(item)}
          ${this.releasePanel(info)}
          </div>
        </div>

        <div class="flex items-center gap-4 flex-shrink-0">
          <span class="hidden sm:inline-block text-xs text-zinc-500 font-mono px-2.5 py-1 rounded bg-zinc-800/60">${formats}</span>
          <span class="text-sm font-mono font-semibold text-amber-400">${item.estimated_value?.median ? `${item.estimated_value.median}` : ''}</span>
          <button onclick="window.vinylApp.openDealScanner(${info.id}); event.stopPropagation();" class="p-2 rounded-lg bg-zinc-800 hover:bg-amber-500/20 text-zinc-400 hover:text-amber-300 transition-colors" title="Scan Market Deals">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"></path></svg>
          </button>
        </div>
      </div>
    `;
  }

  wantlistRankKey() {
    const { username } = window.discogsService.getCredentials();
    return 'vinyl_vault_wantlist_rank:' + (username || 'demo').toLowerCase();
  }

  rankedWantlist() {
    let order = [];
    try { order = JSON.parse(localStorage.getItem(this.wantlistRankKey())) || []; }
    catch { /* Start with the Discogs order if the saved order is invalid. */ }
    const positions = new Map((Array.isArray(order) ? order : []).map((id, index) => [id, index]));
    const rank = item => positions.get((item.basic_information || item).id) ?? Infinity;
    return [...this.wantlist].sort((a, b) => rank(a) - rank(b));
  }

  // Render Wantlist & Deal Scanner Tab
  renderWantlist() {
    const container = document.getElementById('wantlist-container');
    if (!container) return;

    const wantlist = this.rankedWantlist();
    if (wantlist.length === 0) {
      container.innerHTML = `
        <div class="py-16 text-center">
          <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"></path></svg>
          </div>
          <h3 class="text-lg font-bold text-zinc-300">Your Wantlist is Empty</h3>
          <p class="text-sm text-zinc-500 mt-1 max-w-sm mx-auto">Explore AI Gap Suggestions or search Discogs to add wanted records and track cheap deals across eBay, Amazon, and Discogs Marketplace.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <p class="mb-4 text-sm text-zinc-400">${wantlist.length} wanted records · Ranked on this browser</p>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${wantlist.map((want, index) => {
          const info = want.basic_information || want;
          const artist = info.artists?.[0]?.name || "Unknown Artist";
          const scan = window.marketDealScanner.generateMarketScan(want);

          return `
            <div class="bg-zinc-900/90 border border-zinc-800/90 hover:border-zinc-700 rounded-xl p-4 flex flex-col justify-between gap-4">
              <div class="flex items-start gap-4">
                <img src="${info.thumb || info.cover_image}" alt="${info.title}" class="w-16 h-16 rounded-lg object-cover border border-zinc-800 flex-shrink-0" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">Rank ${index + 1}</span>
                    <span class="text-xs text-zinc-400 font-mono">Target: <strong class="text-zinc-200">$${want.target_price || 40}</strong></span>
                  </div>
                  <h4 class="font-bold text-base text-zinc-100 truncate mt-1">${info.title}</h4>
                  <p class="text-xs text-zinc-400 font-medium">${artist} (${info.year || 'Vinyl'})</p>
                  <div class="flex flex-wrap gap-2 mt-2">
                    <button type="button" data-rank-index="${index}" data-rank-action="top" ${index === 0 ? 'disabled' : ''} class="rounded bg-zinc-800 px-2 py-1 text-xs disabled:opacity-40">Move to top</button>
                    <button type="button" data-rank-index="${index}" data-rank-action="up" ${index === 0 ? 'disabled' : ''} class="rounded bg-zinc-800 px-2 py-1 text-xs disabled:opacity-40">Move up</button>
                    <button type="button" data-rank-index="${index}" data-rank-action="down" ${index === wantlist.length - 1 ? 'disabled' : ''} class="rounded bg-zinc-800 px-2 py-1 text-xs disabled:opacity-40">Move down</button>
                  </div>
                  ${want.notes ? `<p class="text-[11px] text-zinc-500 italic mt-1 line-clamp-1">"${want.notes}"</p>` : ''}
                </div>
              </div>

              <!-- Live Market Scan Summary -->
              <div class="bg-black/50 border border-zinc-800/80 rounded-lg p-3">
                <div class="flex items-center justify-between mb-2">
                  <span class="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    Live Market Deals
                  </span>
                  <span class="text-xs font-mono text-zinc-400">Median: <strong class="text-zinc-200">$${scan.medianPrice}</strong></span>
                </div>

                <div class="space-y-1.5">
                  ${scan.deals.map(d => `
                    <div class="flex items-center justify-between text-xs py-1 border-b border-zinc-900 last:border-0">
                      <div class="flex items-center gap-2">
                        <span class="text-zinc-300 font-medium">${d.marketplace}</span>
                        <span class="text-[10px] px-1.5 py-0.2 rounded ${d.deal.badgeClass}">${d.deal.label}</span>
                      </div>
                      <div class="flex items-center gap-3">
                        <span class="font-mono font-bold text-emerald-400">$${d.estimatedLowest}</span>
                        <a href="${d.url}" target="_blank" rel="noopener noreferrer" class="px-2 py-0.5 text-[11px] font-semibold rounded bg-zinc-800 hover:bg-amber-500 text-zinc-300 hover:text-black transition-colors">
                          View ↗
                        </a>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>

              <!-- Action buttons -->
              <div class="flex items-center gap-2 pt-1">
                <button onclick="window.vinylApp.openDealScanner(${info.id})" class="flex-1 py-2 px-3 text-xs font-bold rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center gap-1.5 transition-colors">
                  <svg class="w-3.5 h-3.5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                  Deep Price Compare
                </button>
                <button onclick="window.vinylApp.moveWantToCollection(${info.id})" class="py-2 px-3 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center gap-1 transition-colors" title="I Bought This! Move to Collection">
                  ✓ Got It!
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  // Render AI Gap Analysis & Recommendations Tab
  renderAiGapAnalysis() {
    const container = document.getElementById('ai-gap-results');
    if (!container) return;

    const analysis = window.collectionAIAnalyzer.analyzeCollection(this.recordsForFormat(this.collection), this.recordsForFormat(this.wantlist));

    container.innerHTML = `
      <!-- AI Overview Header Card -->
      <div class="bg-gradient-to-br from-amber-950/40 via-zinc-900 to-zinc-900 border border-amber-500/30 rounded-2xl p-5 mb-6">
        <div class="flex items-start justify-between flex-wrap gap-4">
          <div>
            <div class="flex items-center gap-2 mb-1.5">
              <span class="px-2.5 py-0.5 text-xs font-bold rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/40">
                AI COLLECTION INTELLIGENCE
              </span>
              <span class="text-xs text-zinc-400 font-mono">${analysis.stats.totalRecords} Records Indexed</span>
            </div>
            <h3 class="text-xl font-bold text-zinc-100">${analysis.aiSummary.profileType}</h3>
            <p class="text-sm text-zinc-300 mt-2 max-w-2xl">${analysis.aiSummary.insight}</p>
          </div>
          
          <div class="flex items-center gap-2">
            <button onclick="window.vinylApp.runCustomAiQuery()" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-2 transition-all">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
              Generate Deep AI Dig
            </button>
          </div>
        </div>
      </div>

      <!-- Discography Completeness Matrix -->
      <div class="mb-8">
        <h4 class="text-base font-bold text-zinc-200 mb-3 flex items-center gap-2">
          <svg class="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
          Artist Discography Completeness Gaps
        </h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${analysis.gaps.map(gap => `
            <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
              <div class="flex items-center justify-between mb-2">
                <div>
                  <h5 class="font-bold text-zinc-100 text-sm">${gap.artist}</h5>
                  <span class="text-xs text-zinc-400">${gap.subgenre}</span>
                </div>
                <div class="text-right">
                  <span class="text-xs font-mono font-bold ${gap.completeness > 50 ? 'text-amber-400' : 'text-zinc-400'}">${gap.completeness}% Complete</span>
                  <p class="text-[11px] text-zinc-500">${gap.ownedCount} of ${gap.totalEssential} Pillars</p>
                </div>
              </div>

              <!-- Progress bar -->
              <div class="w-full h-2 bg-zinc-800 rounded-full overflow-hidden mb-3">
                <div class="h-full bg-gradient-to-r from-amber-600 to-amber-400 rounded-full" style="width: ${gap.completeness}%"></div>
              </div>

              <!-- Missing essential albums list -->
              <div class="space-y-1.5">
                <span class="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Missing Landmark Pressings:</span>
                ${gap.missing.map(m => `
                  <div class="flex items-center justify-between text-xs py-1 px-2 rounded bg-zinc-800/40 border border-zinc-800/60">
                    <div>
                      <strong class="text-zinc-200">${m.title}</strong>
                      <span class="text-zinc-500 ml-1">(${m.year})</span>
                    </div>
                    <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${m.importance === 'Essential' ? 'bg-amber-950 text-amber-300 border border-amber-800' : 'bg-zinc-800 text-zinc-400'}">
                      ${m.importance}
                    </span>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Top AI Purchase Suggestions -->
      <div>
        <h4 class="text-base font-bold text-zinc-200 mb-3 flex items-center gap-2">
          <svg class="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
          Recommended Next Vinyl Purchases & Deal Scans
        </h4>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${analysis.recommendations.map(rec => {
            const links = window.marketDealScanner.generateMarketLinks(rec.artist, rec.title, "", rec.year);

            return `
              <div class="bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 rounded-xl p-4 flex flex-col justify-between transition-all">
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                      ${rec.matchScore}% Match
                    </span>
                    <span class="text-xs text-zinc-500 font-mono">${rec.year}</span>
                  </div>

                  <h5 class="font-bold text-zinc-100 text-base">${rec.title}</h5>
                  <p class="text-xs font-semibold text-amber-400">${rec.artist}</p>
                  
                  <p class="text-xs text-zinc-400 mt-2 bg-zinc-950/60 p-2.5 rounded-lg border border-zinc-800/60 line-clamp-3">
                    ${rec.reason}
                  </p>
                </div>

                <!-- Actions -->
                <div class="mt-4 pt-3 border-t border-zinc-800 flex items-center gap-2">
                  <a href="${links.ebay.searchUrl}" target="_blank" rel="noopener noreferrer" class="flex-1 py-1.5 px-2 text-center text-xs font-bold rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors">
                    eBay Deals ↗
                  </a>
                  <a href="${links.discogs.searchUrl}" target="_blank" rel="noopener noreferrer" class="flex-1 py-1.5 px-2 text-center text-xs font-bold rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors">
                    Discogs ↗
                  </a>
                  <button onclick="window.vinylApp.addRecommendedToWantlist('${rec.artist.replace(/'/g, "\\'")}', '${rec.title.replace(/'/g, "\\'")}', ${rec.year})" class="p-2 rounded bg-amber-500 hover:bg-amber-400 text-black font-bold transition-colors" title="Add to Wantlist">
                    + Want
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // Barcode Camera Scanner Engine using Html5Qrcode
  async toggleCameraScanner() {
    const scannerEl = document.getElementById('camera-scanner-wrapper');
    const startBtn = document.getElementById('start-camera-scan-btn');

    if (this.isScanning) {
      this.stopCameraScanner();
      return;
    }

    try {
      if (!window.Html5Qrcode) {
        this.showToast('Barcode scanner library loading...', 'info');
        return;
      }

      scannerEl?.classList.remove('hidden');
      if (startBtn) startBtn.innerHTML = '⏹ Stop Camera Scanner';

      this.scanner = new Html5Qrcode("scanner-video-box");
      const config = { fps: 10, qrbox: { width: 280, height: 180 } };

      await this.scanner.start(
        { facingMode: "environment" }, // Rear camera on iPhone
        config,
        (decodedText) => {
          // Success callback
          console.log(`Barcode scanned: ${decodedText}`);
          this.showToast(`Scanned Barcode: ${decodedText}`);
          this.stopCameraScanner();
          this.searchDiscogsDatabase(decodedText, decodedText);
        },
        (error) => {
          // Continuous scanning error - normal while scanning
        }
      );

      this.isScanning = true;
    } catch (err) {
      console.error('Camera Scanner Error:', err);
      this.showToast(`Camera Access Error: ${err.message}. Ensure camera permissions are granted.`, 'error');
      this.stopCameraScanner();
    }
  }

  stopCameraScanner() {
    if (this.scanner && this.isScanning) {
      this.scanner.stop().then(() => {
        this.scanner.clear();
      }).catch(err => console.error(err));
    }
    this.isScanning = false;
    document.getElementById('camera-scanner-wrapper')?.classList.add('hidden');
    const startBtn = document.getElementById('start-camera-scan-btn');
    if (startBtn) startBtn.innerHTML = '📷 Open Camera Barcode Scanner';
  }

  // Global Discogs Database Search
  async searchDiscogsDatabase(query, barcode = "") {
    const resultsContainer = document.getElementById('search-results-container');
    if (!resultsContainer) return;

    resultsContainer.innerHTML = `
      <div class="py-12 text-center text-zinc-400">
        <div class="w-8 h-8 mx-auto mb-3 border-2 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
        Searching global Discogs database for "${query}"...
      </div>
    `;

    try {
      const data = await window.discogsService.search(query, "release", barcode);
      const results = data.results || [];

      if (results.length === 0) {
        resultsContainer.innerHTML = `
          <div class="py-12 text-center text-zinc-400">
            <p class="font-bold text-zinc-300">No matching vinyl releases found.</p>
            <p class="text-xs text-zinc-500 mt-1">Try searching by Artist & Album title or catalog number.</p>
          </div>
        `;
        return;
      }

      resultsContainer.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${results.map(r => {
            const cover = r.thumb || r.cover_image || "https://images.unsplash.com/photo-1539185441755-769473a23570?w=200";
            return `
              <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <img src="${cover}" alt="${r.title}" class="w-14 h-14 rounded-lg object-cover border border-zinc-800 flex-shrink-0" />
                  <div class="min-w-0">
                    <h5 class="font-bold text-sm text-zinc-100 truncate">${r.title}</h5>
                    <p class="text-xs text-zinc-400 truncate">${r.year || 'Vinyl'} • ${r.country || 'Global'}</p>
                    <p class="text-[11px] text-zinc-500 font-mono truncate">${r.catno || ''}</p>
                  </div>
                </div>

                <div class="flex items-center gap-2 flex-shrink-0">
                  <button onclick="window.vinylApp.quickAddToCollection(${r.id})" class="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition-colors">
                    + Crate
                  </button>
                  <button onclick="window.vinylApp.quickAddToWantlist(${r.id})" class="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs transition-colors">
                    + Want
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } catch (err) {
      console.error(err);
      resultsContainer.innerHTML = `<div class="py-6 text-center text-red-400 text-sm">Search failed: ${err.message}</div>`;
    }
  }

  // Quick Action: Add to Collection
  async quickAddToCollection(releaseId) {
    try {
      await window.discogsService.addToCollection(releaseId, 0, 5, "Added via VinylVault Crate Scanner");
      this.showToast('Added to your Vinyl Crate!');
      await this.loadData();
    } catch (err) {
      this.showToast(`Failed: ${err.message}`, 'error');
    }
  }

  // Quick Action: Add to Wantlist
  async quickAddToWantlist(releaseId) {
    try {
      await window.discogsService.addToWantlist(releaseId, "Added via VinylVault");
      this.showToast('Added to your Wantlist!');
      await this.loadData();
    } catch (err) {
      this.showToast(`Failed: ${err.message}`, 'error');
    }
  }

  // Add Recommended Record to Wantlist
  async addRecommendedToWantlist(artist, title, year) {
    try {
      const searchRes = await window.discogsService.search(`${artist} ${title}`);
      const first = searchRes.results?.[0];
      const releaseId = first ? first.id : Date.now();
      await window.discogsService.addToWantlist(releaseId, `AI Recommended Landmark (${year})`);
      this.showToast(`Added "${title}" to Wantlist!`);
      await this.loadData();
    } catch (err) {
      this.showToast(`Failed: ${err.message}`, 'error');
    }
  }

  // Move Want to Collection
  async moveWantToCollection(releaseId) {
    try {
      await window.discogsService.addToCollection(releaseId, 0, 5, "Acquired from Wantlist");
      this.showToast('Record moved to your Collection!');
      await this.loadData();
      if (this.currentTab === 'wantlist') this.renderWantlist();
    } catch (err) {
      this.showToast(`Failed: ${err.message}`, 'error');
    }
  }

  setupSpinTiles() {
    const groups = [
      ['genre', [['', 'Any genre'], ...this.personal.genres.map(genre => [genre, this.personal.genreLabel(genre)]), ['Unassigned', 'Unassigned']]],
      ['format', [['vinyl', 'LP'], ['cd', 'CD'], ['both', 'Both']]]
    ];
    for (const [group, options] of groups) {
      const container = document.getElementById(group === 'genre' ? 'roulette-genres' : 'roulette-formats');
      for (const [index, [value, label]] of options.entries()) {
        const tile = document.createElement('label');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'roulette-' + group;
        radio.value = value;
        radio.checked = index === 0;
        radio.className = 'peer sr-only';
        const text = document.createElement('span');
        text.className = 'block cursor-pointer rounded-lg border border-zinc-700 px-3 py-2 text-xs peer-checked:border-amber-400 peer-checked:bg-amber-500/20 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-400';
        text.textContent = label;
        tile.append(radio, text);
        container.append(tile);
      }
      container.addEventListener('change', () => {
        document.getElementById('roulette-result-box').classList.add('hidden');
        document.getElementById('roulette-status').textContent = '';
      });
    }
  }

  spinRoulette() {
    const format = document.querySelector('input[name="roulette-format"]:checked').value;
    const genre = document.querySelector('input[name="roulette-genre"]:checked').value;
    const eligible = format === 'both' ? this.collection.filter(item => this.tileFormat(item) === 'LP' || this.tileFormat(item) === 'CD') : this.recordsForFormat(this.collection, format);
    const candidates = eligible.flatMap(item => {
      const record = this.personal.record(item);
      const score = record.rating10 ?? (record.rating || 0) * 2;
      return score >= 7 && (!genre || (record.genre || 'Unassigned') === genre)
        ? [{ item, score, weight: score - 6 }] : [];
    });
    const status = document.getElementById('roulette-status');
    const resultBox = document.getElementById('roulette-result-box');
    resultBox.classList.add('hidden');
    if (!candidates.length) {
      status.textContent = 'No matching records rated 7/10 or higher.';
      return;
    }
    status.textContent = '';
    let draw = Math.random() * candidates.reduce((total, entry) => total + entry.weight, 0);
    const pick = candidates.find(entry => (draw -= entry.weight) < 0) || candidates.at(-1);
    const chosen = pick.item;
    const info = chosen.basic_information || chosen;
    resultBox.classList.remove('hidden');
        resultBox.innerHTML = `
          <div class="flex items-center gap-4 bg-zinc-900 border border-amber-500/40 rounded-xl p-4 text-left">
            <img src="${info.cover_image || info.thumb}" class="w-16 h-16 rounded-lg object-cover border border-zinc-800" />
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-amber-400">Tonight's Selection · ${pick.score}/10</span>
              <h4 class="font-bold text-lg text-zinc-100">${info.title}</h4>
              <p class="text-xs text-zinc-300 font-semibold">${info.artists?.[0]?.name} (${info.year || 'Vinyl'})</p>
            </div>
          </div>
          <div class="mt-4 flex gap-2">
            <button type="button" data-play-copy="${this.personal.key(chosen)}" class="flex-1 py-2 text-xs font-bold rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors">
              Play Now
            </button>
          </div>
        `;
  }

  // Open Detailed Release Modal
  openReleaseModal(releaseId, copyKey) {
    const item = this.collection.find(r => copyKey ? this.personal.key(r) === copyKey : (r.basic_information?.id || r.id) == releaseId);
    if (!item) return;

    const info = item.basic_information || item;
    const modal = document.getElementById('release-modal');
    const content = document.getElementById('release-modal-content');
    if (!modal || !content) return;

    const artist = info.artists?.[0]?.name || "Unknown Artist";
    const formats = info.formats?.[0]?.descriptions?.join(', ') || "12\" Vinyl, LP";
    const scan = window.marketDealScanner.generateMarketScan(item);

    content.innerHTML = `
      <div class="flex flex-col md:flex-row gap-6">
        <div class="w-full md:w-5/12 flex-shrink-0">
          <img src="${info.cover_image || info.thumb}" alt="${info.title}" class="w-full aspect-square rounded-2xl object-cover shadow-2xl border border-zinc-800" />
          <div class="mt-3 flex items-center justify-between text-xs font-mono text-zinc-400 px-1">
            <span>Cat #: <strong>${info.labels?.[0]?.catno || 'N/A'}</strong></span>
            <span>Year: <strong>${info.year || 'N/A'}</strong></span>
          </div>
        </div>

        <div class="flex-1 flex flex-col justify-between">
          ${this.personal.controls(item)}
          ${this.releasePanel(info)}
          <div>
            <div class="flex items-center gap-2 mb-1">
              <span class="text-[11px] font-bold px-2 py-0.5 rounded bg-zinc-800 text-amber-400 font-mono">${formats}</span>
              <span class="text-[11px] font-bold px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">${info.genres?.join(', ') || 'Vinyl'}</span>
            </div>
            <h2 class="text-2xl font-extrabold text-zinc-100">${info.title}</h2>
            <h3 class="text-base font-semibold text-amber-400">${artist}</h3>

            ${item.notes?.[0]?.value ? `
              <div class="mt-3 p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300">
                <strong class="text-zinc-400 block mb-1">Collection Notes:</strong>
                ${item.notes[0].value}
              </div>
            ` : ''}

            <!-- External Listen & Dig Links -->
            <div class="mt-4 pt-3 border-t border-zinc-800">
              <span class="text-xs font-bold text-zinc-400 uppercase tracking-wider block mb-2">Marketplace & Audio Links:</span>
              <div class="grid grid-cols-2 gap-2 text-xs font-semibold">
                <a href="${scan.directLinks.discogs.searchUrl}" target="_blank" rel="noopener noreferrer" class="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 flex items-center justify-between">
                  <span>Discogs Page</span>
                  <span class="text-zinc-500">↗</span>
                </a>
                <a href="${scan.directLinks.ebay.searchUrl}" target="_blank" rel="noopener noreferrer" class="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 flex items-center justify-between">
                  <span>eBay Vinyl Deals</span>
                  <span class="text-zinc-500">↗</span>
                </a>
                <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(`${artist} ${info.title} vinyl`)}" target="_blank" rel="noopener noreferrer" class="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-red-400 flex items-center justify-between">
                  <span>YouTube Stream</span>
                  <span class="text-zinc-500">↗</span>
                </a>
                <a href="https://open.spotify.com/search/${encodeURIComponent(`${artist} ${info.title}`)}" target="_blank" rel="noopener noreferrer" class="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-emerald-400 flex items-center justify-between">
                  <span>Spotify Search</span>
                  <span class="text-zinc-500">↗</span>
                </a>
              </div>
            </div>
          </div>

          <div class="mt-6 flex justify-end gap-2">
            <button onclick="document.getElementById('release-modal').classList.add('hidden')" class="px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold">
              Close
            </button>
          </div>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
  }

  // Open Deal Scanner Modal
  openDealScanner(releaseId) {
    const item = [...this.collection, ...this.wantlist].find(r => (r.basic_information?.id || r.id) == releaseId);
    if (!item) return;

    const modal = document.getElementById('deal-modal');
    const content = document.getElementById('deal-modal-content');
    if (!modal || !content) return;

    const scan = window.marketDealScanner.generateMarketScan(item);

    content.innerHTML = `
      <div class="flex items-center gap-4 mb-4 pb-4 border-b border-zinc-800">
        <img src="${scan.cover}" class="w-16 h-16 rounded-lg object-cover border border-zinc-800" />
        <div>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">MARKET SCANNER</span>
          <h3 class="text-lg font-bold text-zinc-100">${scan.title}</h3>
          <p class="text-xs text-zinc-400 font-medium">${scan.artist} • Median Market: <strong class="text-amber-400">$${scan.medianPrice}</strong></p>
        </div>
      </div>

      <div class="space-y-3">
        ${scan.deals.map(d => `
          <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-sm font-bold text-zinc-100">${d.marketplace}</span>
                <span class="text-[10px] px-2 py-0.5 rounded ${d.deal.badgeClass}">${d.deal.label}</span>
              </div>
              <p class="text-xs text-zinc-500 mt-0.5">${d.note}</p>
            </div>
            <div class="text-right flex items-center gap-3">
              <div>
                <span class="text-xs text-zinc-500 block">From</span>
                <span class="text-base font-mono font-bold text-emerald-400">$${d.estimatedLowest}</span>
              </div>
              <a href="${d.url}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition-colors">
                View Offer ↗
              </a>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    modal.classList.remove('hidden');
  }

  // Collection Stats View
  renderStatsView() {
    const statsContainer = document.getElementById('stats-view-content');
    if (!statsContainer) return;

    const collection = this.recordsForFormat(this.collection);
    const wantlist = this.recordsForFormat(this.wantlist);
    const analysis = window.collectionAIAnalyzer.analyzeCollection(collection, wantlist);
    const artists = new Map();
    const genres = new Map();
    for (const item of collection) {
      const names = new Set(((item.basic_information || item).artists || []).map(artist => artist.name.replace(/ \(\d+\)$/, '')));
      for (const name of names) artists.set(name, (artists.get(name) || 0) + 1);
      const genre = this.personal.record(item).genre || 'Unassigned';
      genres.set(genre, (genres.get(genre) || 0) + 1);
    }
    const biggest = [...artists].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b)).slice(0, 20);
    const totalEstValue = collection.reduce((sum, item) => sum + (item.estimated_value?.median || 40), 0);

    statsContainer.innerHTML = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <span class="text-xs text-zinc-400 font-medium">Total in Selected Format</span>
          <h3 class="text-2xl font-extrabold text-zinc-100 mt-1">${collection.length}</h3>
          <span class="text-[11px] text-amber-400 font-mono mt-1 block">In Collection</span>
        </div>
        <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <span class="text-xs text-zinc-400 font-medium">Estimated Collection Value</span>
          <h3 class="text-2xl font-extrabold text-emerald-400 mt-1">$${totalEstValue.toLocaleString()}</h3>
          <span class="text-[11px] text-zinc-500 font-mono mt-1 block">Median Discogs Market</span>
        </div>
        <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <span class="text-xs text-zinc-400 font-medium">Unique Artists</span>
          <h3 class="text-2xl font-extrabold text-zinc-100 mt-1">${artists.size}</h3>
          <span class="text-[11px] text-zinc-500 font-mono mt-1 block">Across Genres</span>
        </div>
        <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <span class="text-xs text-zinc-400 font-medium">Active Wantlist</span>
          <h3 class="text-2xl font-extrabold text-amber-400 mt-1">${wantlist.length}</h3>
          <span class="text-[11px] text-zinc-500 font-mono mt-1 block">Tracked for Deals</span>
        </div>
      </div>

      <section class="bg-zinc-900 border border-zinc-800 rounded-xl p-5 mb-6">
        <h4 class="font-bold mb-3">Biggest artists in my collection</h4>
        <ol id="biggest-artists" class="space-y-2"></ol>
      </section>
      <!-- Genres & Decades Breakdown -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <h4 class="text-sm font-bold text-zinc-200 mb-4">Genre Distribution</h4>
          <div class="space-y-3">
            ${[...genres].sort((a, b) => b[1] - a[1]).map(([genre, count]) => {
              const pct = Math.round((count / collection.length) * 100);
              return `
                <div>
                  <div class="flex justify-between text-xs mb-1">
                    <span class="text-zinc-300 font-medium">${this.personal.genreLabel(genre)}</span>
                    <span class="text-zinc-400 font-mono">${count} (${pct}%)</span>
                  </div>
                  <div class="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                    <div class="h-full bg-amber-500 rounded-full" style="width: ${pct}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <h4 class="text-sm font-bold text-zinc-200 mb-4">Era & Decades Breakdown</h4>
          <div class="space-y-3">
            ${Object.entries(analysis.stats.decadeDistribution).map(([decade, count]) => {
              const pct = Math.round((count / collection.length) * 100);
              return `
                <div>
                  <div class="flex justify-between text-xs mb-1">
                    <span class="text-zinc-300 font-medium">${decade}</span>
                    <span class="text-zinc-400 font-mono">${count} records</span>
                  </div>
                  <div class="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                    <div class="h-full bg-emerald-500 rounded-full" style="width: ${pct}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
    const list = statsContainer.querySelector('#biggest-artists');
    for (const [name, count] of biggest) {
      const row = document.createElement('li');
      row.className = 'flex justify-between gap-4 border-b border-zinc-800 py-1';
      const artist = document.createElement('span');
      artist.textContent = name;
      const total = document.createElement('span');
      total.textContent = String(count);
      row.append(artist, total);
      list.append(row);
    }

  }

  // Custom AI Query
  async runCustomAiQuery() {
    const promptInput = prompt("What would you like the AI Vinyl Specialist to find?", "Identify 3 landmark vinyl pressings that complement my existing records");
    if (!promptInput) return;

    this.showToast('AI Collection Specialist analyzing collection...', 'info');
    const res = await window.collectionAIAnalyzer.queryCustomAiInsights(this.recordsForFormat(this.collection), promptInput);
    alert(res.response);
  }

  // Export to JSON / CSV for Google Drive or Local Backup
  exportCollectionJSON() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(this.collection.map(item => ({ ...item, personal: this.personal.record(item) })), null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute("href", dataStr);
    dlAnchor.setAttribute("download", `vinyl_vault_collection_${new Date().toISOString().slice(0, 10)}.json`);
    dlAnchor.click();
    this.showToast('JSON Backup downloaded! (Ready for Google Drive)');
  }

  exportCollectionCSV() {
    const headers = ["Artist", "Title", "Year", "My Genre", "My Rating", "Catalog No", "Format", "Median Value"];
    const rows = this.collection.map(item => {
      const info = item.basic_information || item;
      return [
        `"${(info.artists?.[0]?.name || '').replace(/"/g, '""')}"`,
        `"${(info.title || '').replace(/"/g, '""')}"`,
        info.year || '',
        `"${this.personal.genreLabel(this.personal.record(item).genre) || ''}"`,
        (this.personal.record(item).rating10 ?? (this.personal.record(item).rating || 0) * 2) || '',
        `"${info.labels?.[0]?.catno || ''}"`,
        `"${info.formats?.[0]?.descriptions?.join(', ') || 'Vinyl'}"`,
        item.estimated_value?.median || 40
      ].join(',');
    });

    const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent([headers.join(','), ...rows].join('\n'));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute("href", csvContent);
    dlAnchor.setAttribute("download", `vinyl_collection_${new Date().toISOString().slice(0, 10)}.csv`);
    dlAnchor.click();
    this.showToast('CSV Spreadsheet downloaded! (Ready to open in Google Sheets)');
  }

  // Save Credentials
  saveSettings() {
    const token = document.getElementById('settings-token')?.value.trim() || '';
    const username = document.getElementById('settings-username')?.value.trim() || '';
    const openAiKey = document.getElementById('settings-openai-key')?.value || '';
    const service = window.discogsService;
    if (this.syncPromise) return this.showToast('A Discogs sync is already running. Please wait.', 'error');
    window.collectionAIAnalyzer.setOpenAiKey(openAiKey);
    if (!token || !username) return this.showToast('Enter both your Discogs username and personal access token.', 'error');
    try { service.setCredentials(token, username); }
    catch { return this.showToast('Browser storage is unavailable. Check your browser settings.', 'error'); }
    this.showToast('Discogs connection remembered on this browser.');
    this.switchTab('collection');
    return this.restoreDiscogs();
  }

  updateStats() {
    const countEl = document.getElementById('header-collection-count');
    if (countEl) countEl.innerText = `${this.collection.length} Records`;
  }

  updateResultCount() {
    const el = document.getElementById('result-count-label');
    const labels = { vinyl: 'vinyl LPs', '12-inch': '12-inch vinyl records', cd: 'CDs', 'cd-single': 'CD singles', both: 'LPs and CDs' };
    const total = this.recordsForFormat(this.collection).length;
    if (el) el.innerText = `Showing ${this.filteredCollection.length} of ${total} ${labels[this.activeFilter.format]}`;
  }

  showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl text-xs font-bold transition-all transform duration-300 flex items-center gap-2 ${
      type === 'error' ? 'bg-red-950 border border-red-800 text-red-200' : 'bg-zinc-900 border border-amber-500/50 text-amber-300 glow-gold'
    }`;
    toast.innerHTML = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-10px)';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  showLoading(isLoading, message = 'Syncing Discogs Data...') {
    const loader = document.getElementById('main-loading-spinner');
    if (loader) {
      if (isLoading) {
        loader.classList.remove('hidden');
        const textEl = loader.querySelector('span');
        if (textEl && message) textEl.innerText = message;
      } else {
        loader.classList.add('hidden');
      }
    }
  }

  render() {
    // Populate settings inputs if already saved
    const creds = window.discogsService.getCredentials();
    const tokenInput = document.getElementById('settings-token');
    const userInput = document.getElementById('settings-username');
    const openAiInput = document.getElementById('settings-openai-key');

    if (tokenInput) tokenInput.value = creds.token;
    if (userInput) userInput.value = creds.username;
    if (openAiInput) openAiInput.value = window.collectionAIAnalyzer.openAiKey;
  }
}

// Instantiate on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.vinylApp = new VinylApp();
});
