import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import fs from 'fs'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: true,
    port: 5174
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'BLOOM',
        short_name: 'BLOOM',
        description: 'Compose and share a secret animated digital memory collage',
        theme_color: '#6E1B24',
        background_color: '#FFFDD0',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/compose',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,woff2,png,svg}'],
        // The gift and manage pages must never be served a cached shell: the
        // recipient always gets the live, PIN-gated version from the network.
        // Case-insensitive because React Router matches paths case-insensitively:
        // /G/abc is the same gift route and must not hit the cached shell either.
        navigateFallbackDenylist: [/^\/(g|manage)\//i]
      }
    }),
    {
      name: 'mock-db-middleware',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = req.url ?? '';
          if (url.startsWith('/api/mock-db')) {
            const dbPath = path.resolve(process.cwd(), 'mock_db.json');
            
            // Ensure file exists
            if (!fs.existsSync(dbPath)) {
              fs.writeFileSync(dbPath, JSON.stringify({ gifts: {}, photos: [] }, null, 2));
            }
            
            if (req.method === 'GET') {
              const data = fs.readFileSync(dbPath, 'utf8');
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(data);
            } else if (req.method === 'POST') {
              let body = '';
              req.on('data', chunk => { body += chunk; });
              req.on('end', () => {
                try {
                  const payload = JSON.parse(body);
                  const currentData = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
                  
                  if (payload.type === 'gift') {
                    currentData.gifts[payload.data.id] = payload.data;
                  } else if (payload.type === 'photo') {
                    currentData.photos.push(payload.data);
                  }
                  
                  fs.writeFileSync(dbPath, JSON.stringify(currentData, null, 2));
                  res.writeHead(200, { 'Content-Type': 'application/json' });
                  res.end(JSON.stringify({ success: true }));
                } catch (err) {
                  res.writeHead(400, { 'Content-Type': 'application/json' });
                  res.end(JSON.stringify({ error: (err as Error).message }));
                }
              });
            }
          } else if (url.startsWith('/api/mock-upload')) {
            const uploadDir = path.resolve(process.cwd(), 'public/uploads');
            if (!fs.existsSync(uploadDir)) {
              fs.mkdirSync(uploadDir, { recursive: true });
            }
            
            const filename = req.headers['x-filename'] || `photo_${Date.now()}.png`;
            const filePath = path.join(uploadDir, filename as string);
            const writeStream = fs.createWriteStream(filePath);
            
            req.pipe(writeStream);
            
            writeStream.on('finish', () => {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ path: `uploads/${filename}` }));
            });
            
            writeStream.on('error', (err) => {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: err.message }));
            });
          } else {
            next();
          }
        });
      }
    }
  ],
})
