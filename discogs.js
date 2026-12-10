/**
 * Discogs API Client with Rate Limiting & Demo Fallback
 */

const DISCOGS_BASE_URL = 'https://api.discogs.com';

// Realistic Curated Demo Vinyl Collection
const DEMO_COLLECTION = [
  {
    id: 111101,
    instance_id: 101,
    basic_information: {
      id: 111101,
      title: "The Dark Side of the Moon",
      artists: [{ name: "Pink Floyd", id: 45467 }],
      year: 1973,
      genres: ["Rock"],
      styles: ["Prog Rock", "Psychedelic Rock", "Classic Rock"],
      formats: [{ name: "Vinyl", qty: "1", descriptions: ["LP", "Album", "Gatefold", "Remastered", "180g"] }],
      cover_image: "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Harvest", catno: "SHVL 804" }],
      barcode: ["5099902987613", "077774600125"],
      rating: 5
    },
    folder_id: 0,
    rating: 5,
    notes: [{ field_id: 1, value: "Mint original UK pressing. Includes two posters and stickers." }],
    date_added: "2024-01-15T14:22:10-07:00",
    estimated_value: { low: 45, median: 78, high: 140, currency: "USD" }
  },
  {
    id: 111102,
    instance_id: 102,
    basic_information: {
      id: 111102,
      title: "Kind of Blue",
      artists: [{ name: "Miles Davis", id: 23755 }],
      year: 1959,
      genres: ["Jazz"],
      styles: ["Modal", "Hard Bop"],
      formats: [{ name: "Vinyl", qty: "1", descriptions: ["LP", "Album", "Mono", "Limited Edition"] }],
      cover_image: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Columbia", catno: "CL 1355" }],
      barcode: ["074640816314"],
      rating: 5
    },
    folder_id: 0,
    rating: 5,
    notes: [{ field_id: 1, value: "Essential modal jazz masterpiece. Near Mint sound stage." }],
    date_added: "2024-02-10T11:05:00-07:00",
    estimated_value: { low: 35, median: 65, high: 120, currency: "USD" }
  },
  {
    id: 111103,
    instance_id: 103,
    basic_information: {
      id: 111103,
      title: "Random Access Memories",
      artists: [{ name: "Daft Punk", id: 1289 }],
      year: 2013,
      genres: ["Electronic", "Funk / Soul"],
      styles: ["Disco", "Electro", "Synth-pop", "Funk"],
      formats: [{ name: "Vinyl", qty: "2", descriptions: ["2xLP", "Album", "Gatefold", "180 Gram"] }],
      cover_image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Columbia", catno: "88883716861" }],
      barcode: ["888837168613"],
      rating: 5
    },
    folder_id: 0,
    rating: 5,
    notes: [{ field_id: 1, value: "Double 180g pressing, master audio dynamics." }],
    date_added: "2024-03-01T16:40:22-07:00",
    estimated_value: { low: 32, median: 48, high: 85, currency: "USD" }
  },
  {
    id: 111104,
    instance_id: 104,
    basic_information: {
      id: 111104,
      title: "Rumours",
      artists: [{ name: "Fleetwood Mac", id: 47333 }],
      year: 1977,
      genres: ["Rock", "Pop"],
      styles: ["Pop Rock", "Classic Rock"],
      formats: [{ name: "Vinyl", qty: "1", descriptions: ["LP", "Album", "Textured Sleeve"] }],
      cover_image: "https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Warner Bros. Records", catno: "BSK 3010" }],
      barcode: ["075992731317"],
      rating: 5
    },
    folder_id: 0,
    rating: 5,
    notes: [{ field_id: 1, value: "US Burbank palm tree label pressing." }],
    date_added: "2024-04-12T09:12:45-07:00",
    estimated_value: { low: 22, median: 38, high: 70, currency: "USD" }
  },
  {
    id: 111105,
    instance_id: 105,
    basic_information: {
      id: 111105,
      title: "OK Computer",
      artists: [{ name: "Radiohead", id: 3840 }],
      year: 1997,
      genres: ["Rock"],
      styles: ["Alternative Rock", "Art Rock"],
      formats: [{ name: "Vinyl", qty: "2", descriptions: ["2xLP", "Album", "Gatefold"] }],
      cover_image: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Parlophone", catno: "NODATA 02" }],
      barcode: ["724385522918"],
      rating: 5
    },
    folder_id: 0,
    rating: 5,
    notes: [{ field_id: 1, value: "Original UK Parlophone pressing." }],
    date_added: "2024-05-20T19:30:15-07:00",
    estimated_value: { low: 55, median: 95, high: 180, currency: "USD" }
  },
  {
    id: 111106,
    instance_id: 106,
    basic_information: {
      id: 111106,
      title: "The Rise and Fall of Ziggy Stardust",
      artists: [{ name: "David Bowie", id: 10263 }],
      year: 1972,
      genres: ["Rock"],
      styles: ["Glam Rock", "Classic Rock"],
      formats: [{ name: "Vinyl", qty: "1", descriptions: ["LP", "Album", "Titanic Music"] }],
      cover_image: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "RCA Victor", catno: "SF 8287" }],
      barcode: ["0035628383215"],
      rating: 4
    },
    folder_id: 0,
    rating: 4,
    notes: [{ field_id: 1, value: "1980 reissue, pristine gatefold." }],
    date_added: "2024-06-08T13:45:00-07:00",
    estimated_value: { low: 28, median: 45, high: 80, currency: "USD" }
  },
  {
    id: 111107,
    instance_id: 107,
    basic_information: {
      id: 111107,
      title: "Abbey Road",
      artists: [{ name: "The Beatles", id: 82730 }],
      year: 1969,
      genres: ["Rock", "Pop"],
      styles: ["Pop Rock", "Psychedelic Rock"],
      formats: [{ name: "Vinyl", qty: "1", descriptions: ["LP", "Album"] }],
      cover_image: "https://images.unsplash.com/photo-1487180144351-b8472da7d491?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1487180144351-b8472da7d491?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Apple Records", catno: "PCS 7088" }],
      barcode: ["094638246817"],
      rating: 5
    },
    folder_id: 0,
    rating: 5,
    notes: [{ field_id: 1, value: "Iconic Apple label with Her Majesty unlisted." }],
    date_added: "2024-07-02T10:15:33-07:00",
    estimated_value: { low: 30, median: 55, high: 110, currency: "USD" }
  },
  {
    id: 111108,
    instance_id: 108,
    basic_information: {
      id: 111108,
      title: "To Pimp A Butterfly",
      artists: [{ name: "Kendrick Lamar", id: 2171152 }],
      year: 2015,
      genres: ["Hip Hop", "Jazz", "Funk / Soul"],
      styles: ["Conscious", "Jazz-Rap", "G-Funk"],
      formats: [{ name: "Vinyl", qty: "2", descriptions: ["2xLP", "Album", "Gatefold"] }],
      cover_image: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Top Dawg Entertainment", catno: "B0023464-01" }],
      barcode: ["602547311009"],
      rating: 5
    },
    folder_id: 0,
    rating: 5,
    notes: [{ field_id: 1, value: "Modern hip hop masterpiece." }],
    date_added: "2024-08-14T21:04:10-07:00",
    estimated_value: { low: 26, median: 40, high: 65, currency: "USD" }
  }
];

// Curated Demo Wantlist
const DEMO_WANTLIST = [
  {
    id: 222201,
    basic_information: {
      id: 222201,
      title: "Wish You Were Here",
      artists: [{ name: "Pink Floyd", id: 45467 }],
      year: 1975,
      genres: ["Rock"],
      styles: ["Prog Rock", "Art Rock"],
      formats: [{ name: "Vinyl", qty: "1", descriptions: ["LP", "Album", "Black Shrinkwrap"] }],
      cover_image: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Harvest", catno: "SHVL 814" }],
      barcode: ["5099902988016"],
      rating: 5
    },
    notes: "Seeking original UK Harvest pressing with postcard.",
    date_added: "2024-08-01T12:00:00-07:00",
    target_price: 60,
    market_stats: { lowest_price: 38.50, num_for_sale: 142, median_price: 52.00, currency: "USD" }
  },
  {
    id: 222202,
    basic_information: {
      id: 222202,
      title: "A Love Supreme",
      artists: [{ name: "John Coltrane", id: 97545 }],
      year: 1965,
      genres: ["Jazz"],
      styles: ["Hard Bop", "Modal", "Free Jazz"],
      formats: [{ name: "Vinyl", qty: "1", descriptions: ["LP", "Album", "Gatefold", "Acoustic Sounds"] }],
      cover_image: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Impulse!", catno: "AS-77" }],
      barcode: ["602508852152"],
      rating: 5
    },
    notes: "Acoustic Sounds Series or original stereo.",
    date_added: "2024-08-05T15:30:00-07:00",
    target_price: 45,
    market_stats: { lowest_price: 32.00, num_for_sale: 98, median_price: 44.00, currency: "USD" }
  },
  {
    id: 222203,
    basic_information: {
      id: 222203,
      title: "Kid A",
      artists: [{ name: "Radiohead", id: 3840 }],
      year: 2000,
      genres: ["Electronic", "Rock"],
      styles: ["Experimental", "IDM", "Art Rock"],
      formats: [{ name: "Vinyl", qty: "2", descriptions: ["2x10\"", "Album", "Gatefold"] }],
      cover_image: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Parlophone", catno: "LPKIDA 1" }],
      barcode: ["724352775316"],
      rating: 5
    },
    notes: "Original 10-inch double LP format.",
    date_added: "2024-08-10T18:22:00-07:00",
    target_price: 50,
    market_stats: { lowest_price: 42.00, num_for_sale: 64, median_price: 58.00, currency: "USD" }
  },
  {
    id: 222204,
    basic_information: {
      id: 222204,
      title: "Discovery",
      artists: [{ name: "Daft Punk", id: 1289 }],
      year: 2001,
      genres: ["Electronic"],
      styles: ["House", "Disco", "French House"],
      formats: [{ name: "Vinyl", qty: "2", descriptions: ["2xLP", "Album", "Embossed"] }],
      cover_image: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&auto=format&fit=crop&q=80",
      thumb: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=200&auto=format&fit=crop&q=80",
      labels: [{ name: "Virgin", catno: "V2940" }],
      barcode: ["724384960612"],
      rating: 5
    },
    notes: "Da Slim / Virgin pressing.",
    date_added: "2024-08-15T09:10:00-07:00",
    target_price: 40,
    market_stats: { lowest_price: 29.99, num_for_sale: 112, median_price: 38.00, currency: "USD" }
  }
];

class DiscogsService {
  constructor() {
    this.token = localStorage.getItem('discogs_token') || '';
    this.username = localStorage.getItem('discogs_username') || '';
    this.isDemoMode = !this.token || !this.username;
    this.cloudToken = '';
    this.cloudMode = false;
    this.queue = [];
    this.isProcessingQueue = false;
    this.lastRequestTime = 0;
    this.minRequestInterval = 1800; // conservative request spacing
    this.blockedUntil = 0;
    this.limitAttempts = 0;
  }

  setCredentials(token, username) {
    this.cloudMode = false;
    this.cloudToken = '';
    this.token = token.trim();
    this.username = username.trim();
    if (this.token && this.username) {
      localStorage.setItem('discogs_token', this.token);
      localStorage.setItem('discogs_username', this.username);
      this.isDemoMode = false;
    } else {
      localStorage.removeItem('discogs_token');
      localStorage.removeItem('discogs_username');
      this.isDemoMode = true;
    }
  }

  connectCloud(username, googleToken) {
    this.username = username;
    this.cloudToken = googleToken;
    this.cloudMode = true;
    this.isDemoMode = false;
    this.token = '';
  }

  clearLegacyCredentials() {
    try { localStorage.removeItem('discogs_token'); localStorage.removeItem('discogs_username'); } catch {}
  }

  showDemo() {
    this.isDemoMode = true;
  }

  getCredentials() {
    return {
      token: this.token,
      username: this.username,
      isDemo: this.isDemoMode
    };
  }

  cooldownUntil() {
    try { this.blockedUntil = Math.max(this.blockedUntil, Number(localStorage.getItem('discogs_blocked_until')) || 0); } catch {}
    return this.blockedUntil;
  }

  rateLimitError(response) {
    let attempt = this.limitAttempts;
    try { attempt = Math.max(attempt, Number(localStorage.getItem('discogs_limit_attempts')) || 0); } catch {}
    this.limitAttempts = Math.min(attempt + 1, 5);
    const retryAfter = response?.headers?.get('Retry-After');
    const delay = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : retryAfter ? Math.max(0, Date.parse(retryAfter) - Date.now()) : 0;
    this.blockedUntil = Math.max(this.cooldownUntil(), Date.now() + Math.max(Number.isFinite(delay) ? delay : 0, Math.min(1800000, 120000 * 2 ** (this.limitAttempts - 1))));
    try { localStorage.setItem('discogs_blocked_until', String(this.blockedUntil)); localStorage.setItem('discogs_limit_attempts', String(this.limitAttempts)); } catch {}
    return this.cooldownError();
  }

  cooldownError() {
    const error = new Error('Discogs rate limit (429). Sync paused until ' + new Date(this.cooldownUntil()).toLocaleTimeString() + '.');
    error.status = 429;
    error.retryAt = this.cooldownUntil();
    return error;
  }

  clearRateLimit() {
    if (Date.now() < this.cooldownUntil()) return;
    this.limitAttempts = 0;
    this.blockedUntil = 0;
    try { localStorage.removeItem('discogs_blocked_until'); localStorage.removeItem('discogs_limit_attempts'); } catch {}
  }

  // Rate-limited request queue
  async getReleaseDetails(id) {
    return this._fetch('/releases/' + encodeURIComponent(id));
  }

  async _fetch(endpoint, options = {}) {
    if (this.isDemoMode) {
      console.log(`[Demo Mode] Simulated fetch for ${endpoint}`);
      return null;
    }

    if (Date.now() < this.cooldownUntil()) throw this.cooldownError();
    return new Promise((resolve, reject) => {
      this.queue.push({ endpoint, options, resolve, reject });
      this._processQueue();
    });
  }

  async _processQueue() {
    if (this.isProcessingQueue || this.queue.length === 0) return;
    this.isProcessingQueue = true;

    while (this.queue.length > 0) {
      const now = Date.now();
      const elapsed = now - this.lastRequestTime;
      if (elapsed < this.minRequestInterval) {
        await new Promise(r => setTimeout(r, this.minRequestInterval - elapsed));
      }

      const item = this.queue.shift();
      try {
        if (Date.now() < this.cooldownUntil()) throw this.cooldownError();
        const url = `${DISCOGS_BASE_URL}${item.endpoint}`;
        const headers = {
          'User-Agent': 'VinylVaultApp/1.0.0 (https://github.com/vinyl-vault)',
          'Authorization': `Discogs token=${this.token}`,
          ...(item.options.headers || {})
        };

        let res;
        if (this.cloudMode) {
          res = await fetch(new URL('/discogs', window.vinylVaultCloud.endpoint), {
            method: 'POST', cache: 'no-store',
            headers: { Authorization: 'Bearer ' + this.cloudToken, 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: item.endpoint, method: item.options.method || 'GET',
              ...(item.options.body ? { body: JSON.parse(item.options.body) } : {}) })
          });
        } else {
          res = await fetch(url, { ...item.options, headers });
        }
        this.lastRequestTime = Date.now();

        if (res.status === 429) {
          const error = this.rateLimitError(res);
          for (const queued of this.queue.splice(0)) queued.reject(error);
          throw error;
        }

        if (!res.ok) {
          if (res.status === 401) {
            throw new Error(this.cloudMode ? 'Google sign-in expired or Discogs connection rejected. Sign in from Settings.' : 'Discogs Authentication Failed (401): Invalid or missing Personal Access Token.');
          } else if (res.status === 404) {
            throw new Error(`Discogs User Not Found (404): Please check that your username "${this.username}" is correct.`);
          } else if (res.status === 403) {
            throw new Error(`Discogs Access Forbidden (403): Check your privacy settings at discogs.com/settings/privacy.`);
          }
          throw new Error(`Discogs API Error: ${res.status} ${res.statusText}`);
        }

        const data = await res.json();
        item.resolve(data);
      } catch (err) {
        item.reject(err);
      }
    }

    this.isProcessingQueue = false;
  }

  // Get User Profile / Identity
  async getIdentity() {
    if (this.isDemoMode) {
      return {
        username: "VinylCrateLover",
        avatar_url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
        num_collection: DEMO_COLLECTION.length,
        num_wantlist: DEMO_WANTLIST.length,
        isDemo: true
      };
    }
    const data = await this._fetch('/oauth/identity');
    return data;
  }

  // Get Collection Folders
  async getFolders() {
    if (this.isDemoMode) {
      return [
        { id: 0, name: "All", count: DEMO_COLLECTION.length },
        { id: 1, name: "Main Crate", count: DEMO_COLLECTION.length }
      ];
    }
    const data = await this._fetch(`/users/${this.username}/collection/folders`);
    return data.folders || [];
  }

  // Fetch Collection Releases (single page)
  async getCollection(page = 1, perPage = 100, sort = "added", sortOrder = "desc") {
    if (this.isDemoMode) {
      return {
        pagination: { page: 1, pages: 1, per_page: perPage, items: DEMO_COLLECTION.length },
        releases: [...DEMO_COLLECTION]
      };
    }
    const endpoint = `/users/${this.username}/collection/folders/0/releases?page=${page}&per_page=${perPage}&sort=${sort}&sort_order=${sortOrder}`;
    return await this._fetch(endpoint, { cache: "no-store" });
  }

  // Fetch All Collection Releases across all paginated pages
  async getAllCollection(onProgress = null, sort = "added", sortOrder = "desc") {
    if (this.isDemoMode) {
      return [...DEMO_COLLECTION];
    }

    const firstPage = await this.getCollection(1, 100, sort, sortOrder);
    let allReleases = firstPage?.releases || [];
    const totalPages = firstPage?.pagination?.pages || 1;
    const totalItems = firstPage?.pagination?.items || allReleases.length;

    if (onProgress) {
      onProgress(1, totalPages, allReleases.length, totalItems);
    }

    for (let page = 2; page <= totalPages; page++) {
      const pageData = await this.getCollection(page, 100, sort, sortOrder);
      if (pageData?.releases) {
        allReleases = allReleases.concat(pageData.releases);
      }
      if (onProgress) {
        onProgress(page, totalPages, allReleases.length, totalItems);
      }
    }

    return allReleases;
  }

  // Fetch Wantlist (single page)
  async getWantlist(page = 1, perPage = 100) {
    if (this.isDemoMode) {
      return {
        pagination: { page: 1, pages: 1, per_page: perPage, items: DEMO_WANTLIST.length },
        wants: [...DEMO_WANTLIST]
      };
    }
    const endpoint = `/users/${this.username}/wants?page=${page}&per_page=${perPage}`;
    return await this._fetch(endpoint);
  }

  // Fetch All Wantlist Items across all paginated pages
  async getAllWantlist(onProgress = null) {
    if (this.isDemoMode) {
      return [...DEMO_WANTLIST];
    }

    const firstPage = await this.getWantlist(1, 100);
    let allWants = firstPage?.wants || [];
    const totalPages = firstPage?.pagination?.pages || 1;
    const totalItems = firstPage?.pagination?.items || allWants.length;

    if (onProgress) {
      onProgress(1, totalPages, allWants.length, totalItems);
    }

    for (let page = 2; page <= totalPages; page++) {
      const pageData = await this.getWantlist(page, 100);
      if (pageData?.wants) {
        allWants = allWants.concat(pageData.wants);
      }
      if (onProgress) {
        onProgress(page, totalPages, allWants.length, totalItems);
      }
    }

    return allWants;
  }

  // Search Discogs (by barcode, query, artist, title)
  async search(query, type = "release", barcode = "") {
    if (this.isDemoMode) {
      // Filter from demo + simulated results
      const q = (query || barcode || "").toLowerCase();
      const all = [...DEMO_COLLECTION, ...DEMO_WANTLIST].map(r => r.basic_information);
      const matches = all.filter(r => 
        r.title.toLowerCase().includes(q) ||
        r.artists.some(a => a.name.toLowerCase().includes(q)) ||
        (r.barcode && r.barcode.some(b => b.includes(q)))
      );
      return { results: matches };
    }

    let endpoint = `/database/search?type=${type}&per_page=30`;
    if (barcode) {
      endpoint += `&barcode=${encodeURIComponent(barcode)}`;
    } else if (query) {
      endpoint += `&q=${encodeURIComponent(query)}`;
    }
    return await this._fetch(endpoint);
  }

  // Add Release to Collection
  async addToCollection(releaseId, folderId = 0, rating = 0, notes = "") {
    if (this.isDemoMode) {
      // Simulate adding to in-memory demo collection
      const newRelease = {
        id: releaseId,
        instance_id: Date.now(),
        basic_information: {
          id: releaseId,
          title: "New Vinyl Addition",
          artists: [{ name: "Discovered Artist" }],
          year: new Date().getFullYear(),
          genres: ["Vinyl"],
          styles: ["Collector's Choice"],
          formats: [{ name: "Vinyl", descriptions: ["LP", "180g"] }],
          cover_image: "https://images.unsplash.com/photo-1539185441755-769473a23570?w=600&auto=format&fit=crop&q=80",
          thumb: "https://images.unsplash.com/photo-1539185441755-769473a23570?w=200&auto=format&fit=crop&q=80",
          rating: rating || 5
        },
        folder_id: folderId,
        rating: rating,
        notes: [{ field_id: 1, value: notes || "Added from VinylVault scanner" }],
        date_added: new Date().toISOString()
      };
      DEMO_COLLECTION.unshift(newRelease);
      return { success: true, release: newRelease };
    }

    const endpoint = `/users/${this.username}/collection/folders/${folderId}/releases/${releaseId}`;
    return await this._fetch(endpoint, { method: 'POST' });
  }

  // Add Release to Wantlist
  async addToWantlist(releaseId, notes = "") {
    if (this.isDemoMode) {
      const newWant = {
        id: releaseId,
        basic_information: {
          id: releaseId,
          title: "Added Want Item",
          artists: [{ name: "Target Artist" }],
          year: 2024,
          genres: ["Vinyl"],
          formats: [{ name: "Vinyl", descriptions: ["LP"] }],
          cover_image: "https://images.unsplash.com/photo-1539185441755-769473a23570?w=600&auto=format&fit=crop&q=80",
          thumb: "https://images.unsplash.com/photo-1539185441755-769473a23570?w=200&auto=format&fit=crop&q=80"
        },
        notes: notes || "Added from AI Suggestions",
        date_added: new Date().toISOString(),
        market_stats: { lowest_price: 25.00, num_for_sale: 45, median_price: 35.00, currency: "USD" }
      };
      DEMO_WANTLIST.unshift(newWant);
      return { success: true, want: newWant };
    }

    const endpoint = `/users/${this.username}/wants/${releaseId}`;
    return await this._fetch(endpoint, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes })
    });
  }

  // Get Market Price Suggestions
  async getPriceSuggestions(releaseId) {
    if (this.isDemoMode) {
      return {
        "Very Good (VG)": { value: 18.00, currency: "USD" },
        "Very Good Plus (VG+)": { value: 28.50, currency: "USD" },
        "Near Mint (NM or M-)": { value: 45.00, currency: "USD" },
        "Mint (M)": { value: 65.00, currency: "USD" }
      };
    }
    const endpoint = `/marketplace/price_suggestions/${releaseId}`;
    return await this._fetch(endpoint);
  }
}

// Global instance
window.discogsService = new DiscogsService();
