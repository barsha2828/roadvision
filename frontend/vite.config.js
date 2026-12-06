import fs from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Development only. The camera needs a secure context, so to try journeys on a phone use either:
//  - a tunnel (e.g. `cloudflared tunnel --url http://localhost:5173`): the hosts below are allowed, or
//  - a local certificate: `mkcert localhost <your-LAN-IP>`, then start with
//    DEV_HTTPS_KEY=./localhost-key.pem DEV_HTTPS_CERT=./localhost.pem npm run dev -- --host
const key = process.env.DEV_HTTPS_KEY;
const cert = process.env.DEV_HTTPS_CERT;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    https: key && cert ? { key: fs.readFileSync(key), cert: fs.readFileSync(cert) } : undefined,
    allowedHosts: ['.trycloudflare.com', '.ngrok-free.app', '.ngrok.app', '.loca.lt'],
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
});
