# Panduan Deployment CRM ke cPanel

## Persiapan File untuk Upload

### 1. Struktur File yang Akan Diupload
```
crm-system/
├── server/
│   ├── config/
│   ├── middleware/
│   ├── routes/
│   ├── database/          # Folder untuk SQLite database
│   ├── uploads/           # Folder untuk file upload
│   ├── package.json
│   ├── server.js
│   └── .env
├── client/
│   ├── build/             # Hasil build React (npm run build)
│   └── ...
└── .htaccess              # File untuk Apache configuration
```

### 2. Persiapan Server (Backend)

#### Update package.json untuk Production
Tambahkan script start untuk production:
```json
{
  "scripts": {
    "start": "node server.js",
    "build": "npm install --production"
  }
}
```

#### Update .env untuk Production
```env
NODE_ENV=production
PORT=3001
JWT_SECRET=your-super-secret-jwt-key-for-production
DB_PATH=./database/crm.db
UPLOAD_PATH=./uploads
```

### 3. Persiapan Client (Frontend)

#### Build React App
```bash
cd client
npm run build
```

#### Update API Base URL
Pastikan file `client/src/services/api.js` menggunakan URL production:
```javascript
const API_BASE_URL = process.env.NODE_ENV === 'production' 
  ? 'https://your-subdomain.yourdomain.com/api'
  : 'http://localhost:3001/api';
```

### 4. File .htaccess untuk Apache
Buat file `.htaccess` di root folder:
```apache
# Enable mod_rewrite
RewriteEngine On

# Handle Angular and React Router
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^(?!api/).*$ /index.html [L]

# Proxy API requests to Node.js
RewriteCond %{REQUEST_URI} ^/api/
RewriteRule ^api/(.*)$ http://localhost:3001/api/$1 [P,L]

# Security headers
Header always set X-Content-Type-Options nosniff
Header always set X-Frame-Options DENY
Header always set X-XSS-Protection "1; mode=block"

# Gzip compression
<IfModule mod_deflate.c>
    AddOutputFilterByType DEFLATE text/plain
    AddOutputFilterByType DEFLATE text/html
    AddOutputFilterByType DEFLATE text/xml
    AddOutputFilterByType DEFLATE text/css
    AddOutputFilterByType DEFLATE application/xml
    AddOutputFilterByType DEFLATE application/xhtml+xml
    AddOutputFilterByType DEFLATE application/rss+xml
    AddOutputFilterByType DEFLATE application/javascript
    AddOutputFilterByType DEFLATE application/x-javascript
</IfModule>
```

## Langkah-langkah Deployment

### 1. Setup Subdomain di cPanel
1. Login ke cPanel
2. Cari "Subdomains" di bagian Domains
3. Buat subdomain baru (misal: `crm.yourdomain.com`)
4. Set document root ke folder yang akan Anda buat

### 2. Upload Files
1. Buka File Manager di cPanel
2. Navigasi ke folder subdomain yang baru dibuat
3. Upload semua file dari folder `client/build/` ke root subdomain
4. Buat folder `api` di root subdomain
5. Upload semua file dari folder `server/` ke folder `api/`
6. Upload file `.htaccess` ke root subdomain

### 3. Setup Node.js di cPanel
1. Cari "Node.js" di cPanel
2. Klik "Create Application"
3. Pilih versi Node.js (minimal 16.x)
4. Set Application Root ke folder `api/`
5. Set Application URL ke subdomain Anda
6. Set Startup File ke `server.js`
7. Klik "Create"

### 4. Install Dependencies
1. Di Node.js App, klik "Terminal"
2. Jalankan perintah:
```bash
npm install
```

### 5. Setup Database
Database SQLite akan otomatis dibuat saat aplikasi pertama kali dijalankan.
Pastikan folder `database/` memiliki permission write (755 atau 777).

### 6. Setup Environment Variables
1. Di Node.js App, tambahkan environment variables:
   - `NODE_ENV`: `production`
   - `JWT_SECRET`: `your-super-secret-jwt-key`
   - `PORT`: `3001` (atau port yang diberikan cPanel)

### 7. Start Application
1. Klik "Start App" di Node.js interface
2. Aplikasi akan berjalan di subdomain yang telah dibuat

## Testing

### 1. Test Backend API
Buka: `https://your-subdomain.yourdomain.com/api/health`
Harus mengembalikan status OK.

### 2. Test Frontend
Buka: `https://your-subdomain.yourdomain.com`
Harus menampilkan halaman login CRM.

### 3. Test Full Functionality
1. Register akun baru
2. Login
3. Test fitur-fitur utama (clients, invoices, dashboard)

## Troubleshooting

### 1. Node.js App Tidak Start
- Periksa error log di cPanel Node.js interface
- Pastikan semua dependencies terinstall
- Periksa file .env dan environment variables

### 2. Database Error
- Periksa permission folder `database/`
- Pastikan path database benar di .env

### 3. API Tidak Accessible
- Periksa file .htaccess
- Pastikan mod_rewrite enabled di server
- Periksa proxy configuration

### 4. Frontend Tidak Load
- Pastikan semua file dari `client/build/` sudah terupload
- Periksa console browser untuk error
- Pastikan API base URL benar

## Maintenance

### 1. Update Aplikasi
1. Build ulang client: `npm run build`
2. Upload file yang berubah
3. Restart Node.js app jika ada perubahan backend

### 2. Backup Database
Download file `database/crm.db` secara berkala untuk backup.

### 3. Monitor Logs
Periksa error logs di cPanel Node.js interface secara berkala.

## Security Checklist

- ✅ JWT secret yang kuat
- ✅ Environment variables untuk production
- ✅ HTTPS enabled
- ✅ Security headers di .htaccess
- ✅ File permissions yang benar
- ✅ Database file tidak accessible dari web

## Support

Jika mengalami masalah:
1. Periksa error logs di cPanel
2. Periksa browser console untuk frontend errors
3. Test API endpoints secara manual
4. Pastikan semua dependencies terinstall dengan benar