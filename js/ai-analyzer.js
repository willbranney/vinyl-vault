/**
 * AI Collection Gap Analysis & Smart Recommendation Engine
 */

// Canonical Discographies & Essential Vinyl Knowledge Base
const ESSENTIAL_DISCOGRAPHIES = {
  "Pink Floyd": {
    genre: "Rock",
    subgenre: "Prog Rock / Psychedelic",
    milestones: [
      { title: "The Piper at the Gates of Dawn", year: 1967, importance: "High", reason: "Foundational Syd Barrett psychedelic era." },
      { title: "Meddle", year: 1971, importance: "Critical", reason: "Features the 23-minute side-long masterwork 'Echoes'." },
      { title: "The Dark Side of the Moon", year: 1973, importance: "Essential", reason: "One of the greatest vinyl soundscapes ever pressed." },
      { title: "Wish You Were Here", year: 1975, importance: "Essential", reason: "Stunning production and poignant tribute to Syd Barrett." },
      { title: "Animals", year: 1977, importance: "Critical", reason: "Dark political prog rock with iconic Battersea artwork." },
      { title: "The Wall", year: 1979, importance: "Essential", reason: "Monumental double-LP conceptual rock opera." }
    ]
  },
  "Miles Davis": {
    genre: "Jazz",
    subgenre: "Modal / Hard Bop / Fusion",
    milestones: [
      { title: "Birth of the Cool", year: 1957, importance: "High", reason: "Pioneered the relaxed cool jazz sound." },
      { title: "Kind of Blue", year: 1959, importance: "Essential", reason: "The definitive best-selling jazz vinyl record of all time." },
      { title: "Sketches of Spain", year: 1960, importance: "High", reason: "Lush third-stream orchestration with Gil Evans." },
      { title: "In a Silent Way", year: 1969, importance: "Critical", reason: "Mesmerizing ambient proto-fusion masterpiece." },
      { title: "Bitches Brew", year: 1970, importance: "Essential", reason: "Revolutionary double LP that birthed jazz-rock fusion." }
    ]
  },
  "Daft Punk": {
    genre: "Electronic",
    subgenre: "French House / Synthwave",
    milestones: [
      { title: "Homework", year: 1997, importance: "Critical", reason: "Raw, club-defining 90s French house." },
      { title: "Discovery", year: 2001, importance: "Essential", reason: "Seminal electronic pop-disco classic with anime roots." },
      { title: "Human After All", year: 2005, importance: "Medium", reason: "Gritty, distorted electro-rock minimalism." },
      { title: "Random Access Memories", year: 2013, importance: "Essential", reason: "Benchmark audiophile analog studio production." }
    ]
  },
  "Radiohead": {
    genre: "Rock",
    subgenre: "Alternative / Art Rock / Electronic",
    milestones: [
      { title: "The Bends", year: 1995, importance: "High", reason: "Peak 90s guitar-driven emotional alternative rock." },
      { title: "OK Computer", year: 1997, importance: "Essential", reason: "Generational masterpiece dissecting alienation." },
      { title: "Kid A", year: 2000, importance: "Essential", reason: "Radical left-turn into modular synths and jazz dissonance." },
      { title: "Amnesiac", year: 2001, importance: "Medium", reason: "Haunting companion album to Kid A sessions." },
      { title: "In Rainbows", year: 2007, importance: "Essential", reason: "One of the most impeccably mixed warm vinyl pressings in modern rock." }
    ]
  },
  "David Bowie": {
    genre: "Rock",
    subgenre: "Glam Rock / Art Pop",
    milestones: [
      { title: "Hunky Dory", year: 1971, importance: "Critical", reason: "Features 'Changes' and 'Life on Mars?'." },
      { title: "The Rise and Fall of Ziggy Stardust", year: 1972, importance: "Essential", reason: "The quintessential glam rock concept LP." },
      { title: "Station to Station", year: 1976, importance: "High", reason: "The Thin White Duke era; bridge between plastic soul and Berlin." },
      { title: "Low", year: 1977, importance: "Essential", reason: "Brian Eno collaboration; groundbreaking ambient avant-garde side B." },
      { title: "\"Heroes\"", year: 1977, importance: "Critical", reason: "Krautrock-infused triumph recorded by the Berlin Wall." }
    ]
  },
  "The Beatles": {
    genre: "Rock",
    subgenre: "Classic Rock / Pop",
    milestones: [
      { title: "Rubber Soul", year: 1965, importance: "Critical", reason: "Folk-rock evolution and lyrical maturity." },
      { title: "Revolver", year: 1966, importance: "Essential", reason: "Studio experimentation peak, reverse tapes and sonic innovation." },
      { title: "Sgt. Pepper's Lonely Hearts Club Band", year: 1967, importance: "Essential", reason: "The ultimate psychedelic landmark package." },
      { title: "The Beatles (White Album)", year: 1968, importance: "Essential", reason: "Eclectic double-album sprawl of songwriting genius." },
      { title: "Abbey Road", year: 1969, importance: "Essential", reason: "Sublime side 2 medley and timeless production." }
    ]
  },
  "Fleetwood Mac": {
    genre: "Rock",
    subgenre: "Pop Rock / Classic Rock",
    milestones: [
      { title: "Fleetwood Mac (White Album)", year: 1975, importance: "High", reason: "Introduction of Buckingham/Nicks line-up." },
      { title: "Rumours", year: 1977, importance: "Essential", reason: "Diamond-certified emotional triumph." },
      { title: "Tusk", year: 1979, importance: "Critical", reason: "Daring, experimental double-LP post-punk inspired departure." }
    ]
  },
  "Kendrick Lamar": {
    genre: "Hip Hop",
    subgenre: "Conscious / Jazz-Rap",
    milestones: [
      { title: "good kid, m.A.A.d city", year: 2012, importance: "Essential", reason: "Cinematic narrative concept album of Compton youth." },
      { title: "To Pimp A Butterfly", year: 2015, importance: "Essential", reason: "Monumental fusion of free jazz, funk, and spoken word." },
      { title: "DAMN.", year: 2017, importance: "Critical", reason: "Pulitzer Prize-winning introspective hip-hop." }
    ]
  },
  "John Coltrane": {
    genre: "Jazz",
    subgenre: "Modal / Spiritual Jazz",
    milestones: [
      { title: "Blue Train", year: 1957, importance: "Essential", reason: "Quintessential hard bop on Blue Note." },
      { title: "Giant Steps", year: 1960, importance: "Essential", reason: "Harmonic complexity benchmark 'Coltrane Changes'." },
      { title: "My Favorite Things", year: 1961, importance: "Critical", reason: "Introduced the soprano saxophone to modern jazz." },
      { title: "A Love Supreme", year: 1965, importance: "Essential", reason: "Four-part spiritual jazz suite for the ages." }
    ]
  }
};

class CollectionAIAnalyzer {
  constructor() {
    this.openAiKey = localStorage.getItem('openai_api_key') || '';
  }

  setOpenAiKey(key) {
    this.openAiKey = key.trim();
    if (this.openAiKey) {
      localStorage.setItem('openai_api_key', this.openAiKey);
    } else {
      localStorage.removeItem('openai_api_key');
    }
  }

  // Analyze collection statistics and identify gaps
  analyzeCollection(collectionReleases = [], wantlist = []) {
    const ownedTitles = new Set();
    const artistCounts = {};
    const genreCounts = {};
    const decadeCounts = {};

    // Index existing collection
    collectionReleases.forEach(item => {
      const info = item.basic_information || item;
      const title = (info.title || "").toLowerCase();
      ownedTitles.add(title);

      // Artists
      if (info.artists && info.artists.length > 0) {
        const artist = info.artists[0].name.replace(/\s*\(\d+\)$/, '');
        artistCounts[artist] = (artistCounts[artist] || 0) + 1;
      }

      // Genres
      if (info.genres) {
        info.genres.forEach(g => {
          genreCounts[g] = (genreCounts[g] || 0) + 1;
        });
      }

      // Decades
      if (info.year && info.year > 1900) {
        const decade = `${Math.floor(info.year / 10) * 10}s`;
        decadeCounts[decade] = (decadeCounts[decade] || 0) + 1;
      }
    });

    // Also index wantlist
    const wantedTitles = new Set(
      wantlist.map(w => (w.basic_information?.title || "").toLowerCase())
    );

    // Identify Discography Gaps
    const gaps = [];
    const recommendations = [];

    // Check artists you love for missing landmark albums
    Object.keys(artistCounts).forEach(artistName => {
      const canon = ESSENTIAL_DISCOGRAPHIES[artistName];
      if (canon) {
        const ownedFromArtist = canon.milestones.filter(m => ownedTitles.has(m.title.toLowerCase()));
        const missingFromArtist = canon.milestones.filter(m => !ownedTitles.has(m.title.toLowerCase()));

        if (missingFromArtist.length > 0) {
          const completeness = Math.round((ownedFromArtist.length / canon.milestones.length) * 100);
          
          gaps.push({
            artist: artistName,
            genre: canon.genre,
            subgenre: canon.subgenre,
            completeness: completeness,
            ownedCount: ownedFromArtist.length,
            totalEssential: canon.milestones.length,
            missing: missingFromArtist
          });

          // Create purchase recommendations for highest priority missing records
          missingFromArtist.forEach(album => {
            const isWanted = wantedTitles.has(album.title.toLowerCase());
            recommendations.push({
              artist: artistName,
              title: album.title,
              year: album.year,
              genre: canon.genre,
              importance: album.importance,
              reason: album.reason,
              isAlreadyInWantlist: isWanted,
              matchScore: album.importance === 'Essential' ? 98 : album.importance === 'Critical' ? 90 : 82,
              gapType: "Artist Discography Completion"
            });
          });
        }
      }
    });

    // Suggest Bridge Albums (connecting user's genres)
    const genres = Object.keys(genreCounts);
    if (genres.includes("Rock") && !genres.includes("Electronic")) {
      recommendations.push({
        artist: "Daft Punk",
        title: "Random Access Memories",
        year: 2013,
        genre: "Electronic / Funk",
        importance: "Essential",
        reason: "Recorded with live musicians, bridge between analog 70s rock production and modern electronic vinyl mastering.",
        isAlreadyInWantlist: wantedTitles.has("random access memories"),
        matchScore: 88,
        gapType: "Genre Expansion Bridge"
      });
    }

    if (genres.includes("Rock") && !genres.includes("Jazz")) {
      recommendations.push({
        artist: "Miles Davis",
        title: "Kind of Blue",
        year: 1959,
        genre: "Jazz",
        importance: "Essential",
        reason: "The quintessential introductory jazz vinyl with immaculate acoustic dynamics.",
        isAlreadyInWantlist: wantedTitles.has("kind of blue"),
        matchScore: 94,
        gapType: "Essential Foundation Gap"
      });
    }

    // Sort recommendations by match score
    recommendations.sort((a, b) => b.matchScore - a.matchScore);

    return {
      stats: {
        totalRecords: collectionReleases.length,
        uniqueArtists: Object.keys(artistCounts).length,
        genreDistribution: genreCounts,
        decadeDistribution: decadeCounts,
        topArtists: Object.entries(artistCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
      },
      gaps,
      recommendations: recommendations.slice(0, 8),
      aiSummary: this._generateSmartSummary(collectionReleases.length, artistCounts, genreCounts, gaps)
    };
  }

  _generateSmartSummary(totalCount, artistCounts, genreCounts, gaps) {
    const topGenre = Object.entries(genreCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Eclectic';
    const numGaps = gaps.reduce((acc, g) => acc + g.missing.length, 0);

    return {
      profileType: `${topGenre} Audiophile & Crate Digger`,
      insight: `Your collection has strong depth in ${topGenre}. We detected ${numGaps} high-priority landmark albums missing across your core artists' discographies.`,
      recommendationStrategy: `Focus on filling catalog gaps for core pillars before branching into adjacent subgenres.`
    };
  }

  // Deep AI Prompt for Custom Generative Insights (OpenAI / Watsonx / LLM API)
  async queryCustomAiInsights(collectionReleases, promptTopic = "Identify rare hidden gems matching my taste") {
    if (!this.openAiKey) {
      return {
        isDemo: true,
        response: `[Heuristic Mode Active]\nBased on your collection's strong presence of 1970s Progressive Rock and 1990s Alternative, here are 3 curated vinyl recommendations:\n1. King Crimson - 'In the Court of the Crimson King' (1969) - Expands your UK prog foundations.\n2. CAN - 'Ege Bamyasi' (1972) - Krautrock hypnotic rhythm section for experimental taste.\n3. The Smile - 'A Light for Attracting Attention' (2022) - Modern art-rock continuation from Radiohead members.`
      };
    }

    try {
      const summaryList = collectionReleases.slice(0, 20).map(r => {
        const info = r.basic_information || r;
        return `${info.artists?.[0]?.name || 'Unknown'} - ${info.title} (${info.year || '?'})`;
      }).join(', ');

      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.openAiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'You are an elite vinyl crate digging specialist, mastering engineer, and music curator. Recommend 3 specific vinyl releases with pressing tips and catalog numbers based on the user collection.'
            },
            {
              role: 'user',
              content: `My collection includes: ${summaryList}.\nGoal: ${promptTopic}. Please give concise, audiophile-grade recommendations with reasons and ideal pressing years.`
            }
          ],
          temperature: 0.7
        })
      });

      const data = await res.json();
      return {
        isDemo: false,
        response: data.choices?.[0]?.message?.content || "No response received."
      };
    } catch (err) {
      console.error("AI query error:", err);
      return { isDemo: true, response: `Error querying AI service: ${err.message}. Showing local recommendations.` };
    }
  }
}

window.collectionAIAnalyzer = new CollectionAIAnalyzer();
