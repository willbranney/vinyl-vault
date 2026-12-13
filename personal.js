class VinylPersonal {
  constructor(app) {
    this.app = app;
    this.genres = ['Classic Rock', 'Classic Soul', 'Dance/Electronic', 'Indie Rock', 'Soul/Funk/Reggae/Hip-Hop'];
    try { this.local = JSON.parse(localStorage.getItem('vinyl_personal_preview')) || {}; }
    catch { this.local = {}; }
    this.records = null;
    this.token = '';
    this.config = window.vinylVaultCloud;
    this.ready = Boolean(this.config.endpoint && this.config.clientId);
    this.status = document.getElementById('personal-sync-status');
    document.addEventListener('change', event => {
      const control = event.target.closest('[data-personal-field]');
      if (control) this.save(control, control.dataset.personalField === 'rating10' ? Number(control.value) : control.value);
    });
    document.addEventListener('click', event => {
      const star = event.target.closest('[data-rating-value]');
      if (star) this.save(star, Number(star.dataset.ratingValue));
      const play = event.target.closest('[data-play-copy]');
      if (play) this.logPlay(play);
    });
    document.getElementById('personal-refresh').addEventListener('click', () => this.refresh());
    this.status.textContent = this.ready ? 'Sign in to sync ratings and genres.' : 'Ratings and genres are saved on this device in this preview.';
    this.renderHistory();
    if (this.ready) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.onload = () => {
        google.accounts.id.initialize({ client_id: this.config.clientId, auto_select: true, use_fedcm_for_prompt: true, callback: response => {
          this.token = response.credential;
          this.refresh();
          this.app.connectDiscogsCloud(response.credential);
        } });
        google.accounts.id.renderButton(document.getElementById('personal-signin'), { theme: 'filled_black', size: 'large', shape: 'rectangular' });
        google.accounts.id.prompt();
      };
      script.onerror = () => { this.status.textContent = 'Google sign-in could not load.'; };
      document.head.append(script);
    }
  }

  key(item) {
    const info = item.basic_information || item;
    const id = String(info.id);
    const instance = String(item.instance_id || '');
    if (!/^\d+$/.test(id)) return '';
    if (window.discogsService.isDemoMode) return 'demo:' + id;
    return /^\d+$/.test(instance) ? 'copy:' + id + ':' + instance : 'release:' + id;
  }

  record(item) {
    return (this.records || this.local)[this.key(item)] || {};
  }

  genreLabel(value) {
    return value === 'Indie Rock' ? 'Indie' : value;
  }

  lastPlayedTimestamp(item) {
    const info = item.basic_information || item;
    const legacyKey = (info.artists?.[0]?.name || 'Unknown artist') + '\u0000' + info.title;
    const at = [this.latestByRelease?.get(String(info.id)), this.latestByAlbum?.get(legacyKey)].filter(Boolean).map(Date.parse).filter(Number.isFinite);
    return at.length ? Math.max(...at) : 0;
  }

  lastPlayed(item) {
    if (this.ready && !this.records) return 'Not synced';
    const at = this.lastPlayedTimestamp(item);
    return at ? new Date(at).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'}) : 'Never';
  }

  controls(item) {
    const key = this.key(item);
    if (!key) return '';
    const record = this.record(item);
    const rating = record.rating10 ?? (record.rating || 0) * 2;
    const genre = record.genre || '';
    return `<div class="flex flex-wrap items-center gap-1 mt-2" data-personal-controls="${key}">
      <div role="group" aria-label="My rating out of 10" class="flex flex-wrap">
        ${Array.from({ length: 10 }, (_, index) => {
          const value = index + 1;
          return `<button type="button" data-personal-key="${key}" data-personal-field="rating10" data-rating-value="${rating === value ? 0 : value}" aria-label="${rating === value ? 'Clear rating of ' + value + ' out of 10' : 'Rate ' + value + ' out of 10'}" aria-pressed="${rating === value}" class="px-1 py-1 text-base ${rating >= value ? 'text-amber-400' : 'text-zinc-500'}">${rating >= value ? '★' : '☆'}</button>`;
        }).join('')}
      </div>
      <button type="button" data-play-copy="${key}" class="text-xs text-amber-400 px-2 py-1">Playing now</button>
      <select aria-label="My genre" data-personal-key="${key}" data-personal-field="genre" class="bg-zinc-950 border border-zinc-700 rounded px-1 py-1 text-xs max-w-full">
        ${['', ...this.genres].map(option => `<option value="${option}" ${genre === option ? 'selected' : ''}>${this.genreLabel(option) || 'Unassigned'}</option>`).join('')}
      </select>
      <p data-last-played="${key}" class="basis-full text-[11px] text-zinc-400">Last played: ${this.lastPlayed(item)}</p>
    </div>`;
  }

  async logPlay(button) {
    if (this.pending) return;
    const item = this.app.collection.find(record => this.key(record) === button.dataset.playCopy);
    if (!item) return;
    const info = item.basic_information || item;
    const key = 'play:' + crypto.randomUUID();
    const value = { title: info.title.slice(0, 300), artist: (info.artists?.[0]?.name || 'Unknown artist').slice(0, 300), at: new Date().toISOString(), cover: (info.cover_image || info.thumb || '').slice(0, 1500), releaseId: info.id, copyKey: this.key(item) };
    try {
      this.pending = true;
      if (this.ready) {
        if (!this.records) throw new Error('Use Google sign-in next to Sync to save play history');
        await this.request({ key, field: 'play', value });
      }
      (this.records || this.local)[key] = { play: value };
      if (!this.ready) localStorage.setItem('vinyl_personal_preview', JSON.stringify(this.local));
      this.renderHistory();
      if (this.app.activeFilter.sort === 'played_desc') this.app.applyFilters();
      this.app.showToast('Playing ' + value.title);
      if (button.closest('#roulette-modal')) document.getElementById('roulette-modal').open = false;
      document.getElementById('now-playing-panel').open = true;
    } catch (error) {
      this.app.showToast(error.message, 'error');
    } finally {
      this.pending = false;
    }
  }

  renderHistory() {
    const history = Object.values(this.records || this.local).flatMap(record => record.play ? [record.play] : [])
      .sort((a, b) => b.at.localeCompare(a.at));
    this.latestByRelease = new Map();
    this.latestByAlbum = new Map();
    for (const play of history) {
      if (!Number.isFinite(Date.parse(play.at))) continue;
      const index = play.releaseId ? this.latestByRelease : this.latestByAlbum;
      const key = play.releaseId ? String(play.releaseId) : play.artist + '\u0000' + play.title;
      if (!index.has(key)) index.set(key, play.at);
    }
    const itemsByKey = new Map(this.app.collection.map(item => [this.key(item), item]));
    document.querySelectorAll('[data-last-played]').forEach(el => {
      const item = itemsByKey.get(el.dataset.lastPlayed);
      if (item) el.textContent = 'Last played: ' + this.lastPlayed(item);
    });
    // Resolve the actual collection copy rather than the currently filtered grid.
    const byRelease = new Map();
    const byAlbum = new Map();
    for (const item of this.app.collection) {
      const info = item.basic_information || item;
      const id = String(info.id);
      const albumKey = (info.artists?.[0]?.name || 'Unknown artist') + '\u0000' + info.title;
      if (!byRelease.has(id)) byRelease.set(id, item);
      if (!byAlbum.has(albumKey)) byAlbum.set(albumKey, item);
    }
    const resolvePlay = play => !play ? null :
      (play.copyKey && itemsByKey.get(play.copyKey)) ||
      (play.releaseId ? byRelease.get(String(play.releaseId)) : byAlbum.get(play.artist + '\u0000' + play.title));
    const openAlbum = item => {
      if (item) this.app.openReleaseModal((item.basic_information || item).id, this.key(item));
    };
    const latest = history[0];
    const cover = document.getElementById('now-playing-cover');
    const title = document.getElementById('currently-playing');
    const artist = document.getElementById('now-playing-artist');
    title.textContent = latest?.title || 'Nothing played yet';
    artist.textContent = latest?.artist || '';
    const matchingItem = resolvePlay(latest);
    const matching = matchingItem?.basic_information || matchingItem;
    const nowButton = document.getElementById('now-playing-link');
    if (nowButton) {
      nowButton.disabled = !matchingItem;
      nowButton.onclick = matchingItem ? () => openAlbum(matchingItem) : null;
      nowButton.setAttribute('aria-label', matchingItem ? 'Open ' + latest.title + ' by ' + latest.artist + ' to rate' : 'Now Playing');
      nowButton.title = matchingItem ? 'Open album and rate' : '';
    }
    const coverUrl = latest?.cover || matching?.cover_image || matching?.thumb || '';
    cover.hidden = true;
    cover.onload = () => { cover.hidden = false; };
    cover.onerror = () => { cover.hidden = true; };
    if (/^https:\/\//i.test(coverUrl)) {
      if (cover.getAttribute('src') === coverUrl && cover.complete && cover.naturalWidth) cover.hidden = false;
      else cover.src = coverUrl;
    } else {
      cover.removeAttribute('src');
    }
    const list = document.getElementById('play-history');
    const cards = history.map(play => {
      const item = document.createElement('li');
      item.className = 'min-w-0 rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden';
      const collectionItem = resolvePlay(play);
      const album = collectionItem?.basic_information || collectionItem;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'block w-full h-full text-left enabled:cursor-pointer enabled:hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 disabled:cursor-default';
      button.disabled = !collectionItem;
      button.setAttribute('aria-label', collectionItem ? 'Open ' + play.title + ' by ' + play.artist + ' to rate' : play.title + ' by ' + play.artist);
      button.title = collectionItem ? 'Open album and rate' : 'Album no longer in collection';
      if (collectionItem) button.addEventListener('click', () => openAlbum(collectionItem));
      const artwork = play.cover || album?.cover_image || album?.thumb || '';
      const coverBox = document.createElement('span');
      coverBox.className = 'relative aspect-square bg-zinc-800 flex items-center justify-center';
      const fallback = document.createElement('span');
      fallback.className = 'text-zinc-500 text-xs';
      fallback.textContent = 'No cover';
      coverBox.append(fallback);
      if (/^https:\/\//i.test(artwork)) {
        const image = document.createElement('img');
        image.src = artwork;
        image.alt = play.title + ' album cover';
        image.loading = 'lazy';
        image.className = 'absolute inset-0 h-full w-full object-cover';
        image.onerror = () => { image.hidden = true; };
        coverBox.append(image);
      }
      const meta = document.createElement('span');
      meta.className = 'block p-2 space-y-0.5';
      const title = document.createElement('span');
      title.className = 'block text-xs font-semibold text-zinc-100 break-words line-clamp-2';
      title.textContent = play.title;
      const artist = document.createElement('span');
      artist.className = 'block text-[11px] text-zinc-400 break-words line-clamp-1';
      artist.textContent = play.artist;
      const date = document.createElement('time');
      date.className = 'block text-[10px] text-zinc-500';
      date.dateTime = play.at;
      date.textContent = new Date(play.at).toLocaleString('en-GB', {day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'});
      meta.append(title, artist, date);
      button.append(coverBox, meta);
      item.append(button);
      return item;
    });
    if (!cards.length) {
      const empty = document.createElement('li');
      empty.className = 'col-span-2 text-xs text-zinc-400';
      empty.textContent = this.ready && !this.records ? 'Sign in to see your play history.' : 'Nothing played yet.';
      cards.push(empty);
    }
    list.replaceChildren(...cards);
  }

  async request(edit) {
    const response = await fetch(new URL('/personal', this.config.endpoint), {
      method: edit ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + this.token, ...(edit ? { 'Content-Type': 'application/json' } : {}) },
      ...(edit ? { body: JSON.stringify(edit) } : {})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Save failed');
    return data;
  }

  async refresh() {
    if (!this.token || this.pending) return;
    try {
      this.pending = true;
      this.records = (await this.request()).records;
      this.renderHistory();
      this.status.textContent = 'Signed in. Ratings and genres are synced.';
      document.getElementById('personal-refresh').hidden = false;
      this.app.populateFilterDropdowns();
      this.app.applyFilters();
    } catch (error) {
      this.status.textContent = error.message;
    } finally {
      this.pending = false;
    }
  }

  async save(control, value) {
    const key = control.dataset.personalKey;
    const field = control.dataset.personalField || 'rating';
    if (this.pending) {
      this.app.showToast('A save or refresh is still running');
      return;
    }
    const wrapper = control.closest('[data-personal-controls]');
    const store = this.records || this.local;

    try {
      this.pending = true;
      if (this.ready) {
        if (!this.records) throw new Error('Sign in from Settings to save your edits');
        await this.request({ key, field, value });
      }
      store[key] = { ...store[key], [field]: value };
      if (!this.ready) localStorage.setItem('vinyl_personal_preview', JSON.stringify(store));
      if (wrapper.closest('#release-modal-content')) {
        const item = this.app.collection.find(record => this.key(record) === key);
        if (item) wrapper.outerHTML = this.controls(item);
      }
      this.app.populateFilterDropdowns();
      this.app.applyFilters();
    } catch (error) {
      control.value = field === 'genre' ? store[key]?.genre || '' : store[key]?.rating10 ?? (store[key]?.rating || 0) * 2;
      this.app.showToast(error.message, 'error');
    } finally {
      this.pending = false;
    }
  }
}
