# VinylVault 🎵 — Smart Discogs Vinyl Manager, AI Crate Digger & Deal Scanner

**VinylVault** is a modern, responsive web application designed for vinyl collectors and audiophiles. It connects directly to your **Discogs collection**, performs **AI Collection Gap Analysis** to find missing landmark records in your artists' discographies, and **scans multi-market deals across Discogs Marketplace, eBay, and Amazon**.

---

## ✨ Key Features

1. **📱 Mobile & iPhone Ready (PWA)**
   - Touch-optimized interface with iOS safe-area support.
   - **"Add to Home Screen"** in iOS Safari for a full-screen, standalone native app feel.

2. **📷 In-Store Crate Digger & Camera Barcode Scanner**
   - Point your iPhone camera at any vinyl record's barcode in a record store to immediately lookup the exact Discogs release, tracklist, and market value.
   - 1-tap **"+ Crate"** (with condition grading) or **"+ Want"**.

3. **✨ AI Collection Gap Analysis & Recommendations**
   - **Artist Discography Completeness**: Measures your completion percentage for artists you collect (Pink Floyd, Radiohead, Miles Davis, Daft Punk, Bowie, etc.) and flags missing landmark pressings.
   - **Taste Balance & Eras**: Highlights genre expansions and audiophile bridge records.
   - **Custom AI Prompt**: Option to connect OpenAI for custom crate-digging advice.

4. **💸 Multi-Marketplace Deal Scanner**
   - Real-time comparison across **Discogs Marketplace**, **eBay (Buy It Now lowest price)**, and **Amazon Vinyl**.
   - Deal badges (*"🔥 Steal - 25% below median"*, *"✨ Great Deal"*, *"⚖️ Fair"*).

5. **🎲 "What Should I Spin?" Vinyl Turntable Roulette**
   - Animated turntable selector that picks a random record from your crate for your listening session, complete with one-click YouTube and Spotify streaming links.

6. **📁 Google Drive & Spreadsheet Export**
   - One-click export to **JSON (Google Drive backup)** and **CSV (Google Sheets / Excel)**.

---

## 🚀 How to Run Locally

```bash
# 1. Navigate to the project directory
cd vinyl-vault

# 2. Install dependencies (Node.js)
npm install

# 3. Start the application
npm start
```

* **On your computer**: Open `http://localhost:3000`
* **On your iPhone (same Wi-Fi)**: Open Safari and navigate to `http://<YOUR_LOCAL_IP>:3000`

*(Alternatively, without Node.js, you can run `python3 -m http.server 3000` inside `vinyl-vault/`)*.

---

## 🌐 How to Deploy to GitHub Pages (100% Free)

1. Create a free repository on [GitHub](https://github.com) named `vinyl-vault`.
2. Push this folder to your repository:
   ```bash
   cd vinyl-vault
   git init
   git add .
   git commit -m "Deploy VinylVault to GitHub Pages"
   git branch -M main
   git remote add origin https://github.com/<your-username>/vinyl-vault.git
   git push -u origin main
   ```
3. On GitHub, go to **Settings** $\rightarrow$ **Pages** $\rightarrow$ Set Branch to **`main`** and folder to **`/(root)`** $\rightarrow$ Click **Save**.
4. In under 1 minute, your app will be live at:
   ```text
   https://<your-username>.github.io/vinyl-vault/
   ```

---

## 📱 How to Install on iPhone

1. Open your live GitHub Pages link in **Safari on your iPhone**.
2. Tap the **Share icon** (square with an up arrow at the bottom of Safari).
3. Scroll down and tap **"Add to Home Screen"**.
4. Tap **Add**. The VinylVault icon is now on your home screen!

---

## 🔑 Connecting to Discogs

1. Go to the **Settings** tab in the app.
2. Enter your **Discogs Username**.
3. Generate a free Personal Access Token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers) and paste it into the app.
4. Tap **Save & Sync Discogs**.
*(You can also use the built-in **Curated Demo Crate** to test the app instantly without a Discogs account).*
