const express = require('express');
const cors = require('cors');
const compression = require('compression');
const path = require('path');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(compression());
app.use(express.json());

// Serve static web app assets
app.use(express.static(path.join(__dirname)));

// Helper to find local LAN IP address for iPhone connection
function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

app.listen(PORT, '0.0.0.0', () => {
  const localIp = getLocalIpAddress();
  console.log(`\n======================================================`);
  console.log(`🎵 VinylVault Web App is running!`);
  console.log(`======================================================`);
  console.log(`💻 Desktop Browser:  http://localhost:${PORT}`);
  console.log(`📱 iPhone / Mobile:  http://${localIp}:${PORT}`);
  console.log(`======================================================\n`);
});
