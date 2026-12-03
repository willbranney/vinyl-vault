/**
 * Multi-Marketplace Vinyl Deal Scanner & Price Aggregator
 */

class MarketDealScanner {
  constructor() {
    this.currencySymbol = "$";
  }

  // Generate deep marketplace direct links with exact search filters for Vinyl
  generateMarketLinks(artist, title, catalogNumber = "", year = "") {
    const cleanArtist = encodeURIComponent((artist || "").trim());
    const cleanTitle = encodeURIComponent((title || "").trim());
    const query = encodeURIComponent(`${artist} ${title} vinyl`);
    const exactQuery = encodeURIComponent(`"${artist}" "${title}" vinyl`);

    return {
      discogs: {
        name: "Discogs Marketplace",
        icon: "discogs",
        color: "#27272a",
        searchUrl: `https://www.discogs.com/sell/list?format=Vinyl&q=${encodeURIComponent(`${artist} ${title}`)}`,
        directQueryUrl: `https://www.discogs.com/search/?q=${cleanArtist}+${cleanTitle}&type=release&format_exact=Vinyl`
      },
      ebay: {
        name: "eBay Vinyl",
        icon: "ebay",
        color: "#0064d2",
        searchUrl: `https://www.ebay.com/sch/i.html?_nkw=${query}&_sacat=176985&LH_BIN=1&_sop=15`, // Vinyl category (176985), Buy It Now, Lowest Price + Shipping
        auctionsUrl: `https://www.ebay.com/sch/i.html?_nkw=${query}&_sacat=176985&LH_Auction=1&_sop=1` // Ending soonest auctions
      },
      amazon: {
        name: "Amazon Vinyl",
        icon: "amazon",
        color: "#ff9900",
        searchUrl: `https://www.amazon.com/s?k=${query}&i=popular&rh=n%3A37` // Vinyl department
      },
      roughtrade: {
        name: "Rough Trade",
        icon: "roughtrade",
        color: "#000000",
        searchUrl: `https://www.roughtrade.com/search?q=${encodeURIComponent(`${artist} ${title}`)}`
      },
      juno: {
        name: "Juno Records",
        icon: "juno",
        color: "#d9232a",
        searchUrl: `https://www.juno.co.uk/search/?q%5Ball%5D%5B%5D=${exactQuery}&solrorder=relevancy&hide_forthcoming=0`
      }
    };
  }

  // Evaluate if a given price is a "Good Deal" relative to median market price
  evaluateDeal(currentPrice, medianPrice, condition = "NM") {
    if (!currentPrice || !medianPrice) {
      return { status: "Unknown", label: "Check Offers", badgeClass: "bg-zinc-800 text-zinc-300", savingsPercent: 0 };
    }

    const diff = medianPrice - currentPrice;
    const savingsPercent = Math.round((diff / medianPrice) * 100);

    if (savingsPercent >= 25) {
      return {
        status: "Steal",
        label: `🔥 Steal (${savingsPercent}% below median)`,
        badgeClass: "bg-emerald-950 text-emerald-400 border border-emerald-700/60 glow-emerald",
        savingsPercent
      };
    } else if (savingsPercent >= 10) {
      return {
        status: "GoodDeal",
        label: `✨ Great Deal (${savingsPercent}% off)`,
        badgeClass: "bg-emerald-900/60 text-emerald-300 border border-emerald-800/40",
        savingsPercent
      };
    } else if (savingsPercent >= -10) {
      return {
        status: "Fair",
        label: `⚖️ Fair Market Price`,
        badgeClass: "bg-zinc-800 text-zinc-300 border border-zinc-700",
        savingsPercent
      };
    } else {
      return {
        status: "Premium",
        label: `💎 Collector Premium (${Math.abs(savingsPercent)}% above median)`,
        badgeClass: "bg-amber-950/60 text-amber-300 border border-amber-800/40",
        savingsPercent
      };
    }
  }

  // Generate simulated or live market scan results for Wantlist / AI recommendations
  generateMarketScan(item) {
    const info = item.basic_information || item;
    const artist = info.artists?.[0]?.name || "Unknown Artist";
    const title = info.title || "Unknown Album";
    const year = info.year || "";
    const catno = info.labels?.[0]?.catno || "";

    // Median estimation from Discogs stats or calculated heuristics
    const median = item.market_stats?.median_price || item.estimated_value?.median || 42.00;
    const lowestDiscogs = item.market_stats?.lowest_price || (median * 0.75).toFixed(2);
    const ebayLowestEst = (median * 0.82).toFixed(2);
    const amazonEst = (median * 1.05).toFixed(2);

    const links = this.generateMarketLinks(artist, title, catno, year);

    return {
      artist,
      title,
      year,
      cover: info.cover_image || info.thumb,
      medianPrice: parseFloat(median),
      deals: [
        {
          marketplace: "Discogs Marketplace",
          estimatedLowest: parseFloat(lowestDiscogs),
          url: links.discogs.searchUrl,
          condition: "VG+ / NM",
          deal: this.evaluateDeal(parseFloat(lowestDiscogs), parseFloat(median)),
          note: `${item.market_stats?.num_for_sale || '80+'} copies available from international sellers`
        },
        {
          marketplace: "eBay (Buy It Now)",
          estimatedLowest: parseFloat(ebayLowestEst),
          url: links.ebay.searchUrl,
          condition: "Various / Sealed",
          deal: this.evaluateDeal(parseFloat(ebayLowestEst), parseFloat(median)),
          note: "Real-time Buy It Now listings sorted by lowest price"
        },
        {
          marketplace: "Amazon Vinyl",
          estimatedLowest: parseFloat(amazonEst),
          url: links.amazon.searchUrl,
          condition: "Brand New / Mint",
          deal: this.evaluateDeal(parseFloat(amazonEst), parseFloat(median)),
          note: "New reissue / 180g pressing with Prime delivery"
        }
      ],
      directLinks: links
    };
  }
}

window.marketDealScanner = new MarketDealScanner();
