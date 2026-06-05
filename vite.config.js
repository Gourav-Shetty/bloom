import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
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
    {
      name: 'mock-db-middleware',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url.startsWith('/api/mock-db')) {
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
                  res.end(JSON.stringify({ error: err.message }));
                }
              });
            }
          } else if (req.url.startsWith('/api/mock-upload')) {
            const uploadDir = path.resolve(process.cwd(), 'public/uploads');
            if (!fs.existsSync(uploadDir)) {
              fs.mkdirSync(uploadDir, { recursive: true });
            }
            
            const filename = req.headers['x-filename'] || `photo_${Date.now()}.png`;
            const filePath = path.join(uploadDir, filename);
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
