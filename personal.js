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
      if (control) this.save(control, control.value);
    });
    document.addEventListener('click', event => {
      const star = event.target.closest('button[data-rating]');
      if (star) this.save(star, Number(star.dataset.rating));
    });
    document.getElementById('personal-refresh').addEventListener('click', () => this.refresh());
    this.status.textContent = this.ready ? 'Sign in to sync ratings and genres.' : 'Ratings and genres are saved on this device in this preview.';
    if (this.ready) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.onload = () => {
        google.accounts.id.initialize({ client_id: this.config.clientId, callback: response => {
          this.token = response.credential;
          this.refresh();
        } });
        google.accounts.id.renderButton(document.getElementById('personal-signin'), { theme: 'outline', size: 'medium' });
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

  controls(item) {
    const key = this.key(item);
    if (!key) return '';
    const { rating = 0, genre = '' } = this.record(item);
    const stars = Array.from({ length: 5 }, (_, index) => {
      const value = index + 1;
      return `<button type="button" data-personal-key="${key}" data-rating="${value}" aria-label="Rate ${value} out of 5" aria-pressed="${rating === value}" class="px-1 text-base ${rating >= value ? 'text-amber-400' : 'text-zinc-500'}">★</button>`;
    }).join('');
    return `<div class="flex flex-wrap items-center gap-1 mt-2" data-personal-controls="${key}">
      <div role="group" aria-label="My rating">${stars}</div>
      <select aria-label="My genre" data-personal-key="${key}" data-personal-field="genre" class="bg-zinc-950 border border-zinc-700 rounded px-1 py-1 text-xs max-w-full">
        ${['', ...this.genres].map(option => `<option value="${option}" ${genre === option ? 'selected' : ''}>${option || 'Unassigned'}</option>`).join('')}
      </select>
    </div>`;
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
    if (field === 'rating' && store[key]?.rating === value) value = 0;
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
      if (field === 'genre') control.value = store[key]?.genre || '';
      this.app.showToast(error.message, 'error');
    } finally {
      this.pending = false;
    }
  }
}
