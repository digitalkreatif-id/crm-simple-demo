# GitHub Demo Deployment Guide

## Cara Deploy CRM ke GitHub untuk Demo

Karena ada masalah dengan Node.js installation, berikut cara alternatif untuk membuat demo CRM yang bisa diakses online:

### 1. Persiapan Repository GitHub

1. **Buat Repository Baru di GitHub:**
   - Login ke GitHub.com
   - Klik "New Repository"
   - Nama: `crm-simple-demo`
   - Set sebagai Public
   - Centang "Add a README file"
   - Klik "Create repository"

### 2. Upload Project ke GitHub

**Opsi A: Via GitHub Web Interface (Mudah)**
1. Di repository yang baru dibuat, klik "uploading an existing file"
2. Drag & drop semua folder dan file dari `d:\DevOPS\crm simple\`
3. Tulis commit message: "Initial CRM project upload"
4. Klik "Commit changes"

**Opsi B: Via Git Command (Jika Git sudah terinstall)**
```bash
cd "d:\DevOPS\crm simple"
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/USERNAME/crm-simple-demo.git
git push -u origin main
```

### 3. Setup GitHub Actions untuk Auto-Deploy

Buat file `.github/workflows/deploy.yml` dengan konten:

```yaml
name: Deploy CRM Demo

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'
        cache-dependency-path: './client/package-lock.json'
    
    - name: Install dependencies
      run: |
        cd client
        npm ci
    
    - name: Build React app
      run: |
        cd client
        npm run build
    
    - name: Deploy to GitHub Pages
      uses: peaceiris/actions-gh-pages@v3
      with:
        github_token: ${{ secrets.GITHUB_TOKEN }}
        publish_dir: ./client/build
```

### 4. Konfigurasi GitHub Pages

1. Di repository GitHub, masuk ke **Settings**
2. Scroll ke bagian **Pages**
3. Source: pilih "Deploy from a branch"
4. Branch: pilih `gh-pages`
5. Folder: pilih `/ (root)`
6. Klik **Save**

### 5. Update Package.json untuk GitHub Pages

Edit file `client/package.json`, tambahkan:
```json
{
  "homepage": "https://USERNAME.github.io/crm-simple-demo",
  "scripts": {
    "predeploy": "npm run build",
    "deploy": "gh-pages -d build"
  }
}
```

### 6. Akses Demo

Setelah deployment selesai (sekitar 5-10 menit), demo bisa diakses di:
**https://USERNAME.github.io/crm-simple-demo**

### 7. Demo Data Setup

Karena ini frontend-only demo, buat file `client/src/data/demoData.js`:

```javascript
export const demoUsers = [
  {
    id: 1,
    email: 'admin@demo.com',
    password: 'demo123',
    full_name: 'Demo Admin',
    role: 'admin'
  }
];

export const demoClients = [
  {
    id: 1,
    name: 'PT. Contoh Jaya',
    email: 'contact@contohjaya.com',
    phone: '021-1234567',
    status: 'active'
  },
  {
    id: 2,
    name: 'CV. Demo Sukses',
    email: 'info@demosukses.com',
    phone: '021-7654321',
    status: 'prospect'
  }
];

export const demoProjects = [
  {
    id: 1,
    name: 'Website Development',
    client_id: 1,
    status: 'in_progress',
    budget: 50000000,
    start_date: '2024-01-01',
    end_date: '2024-03-31'
  }
];

export const demoInvoices = [
  {
    id: 1,
    invoice_number: 'INV-2024-001',
    client_id: 1,
    project_id: 1,
    total_amount: 25000000,
    status: 'paid',
    issue_date: '2024-01-15',
    due_date: '2024-02-15'
  }
];
```

### 8. Update Authentication untuk Demo

Modifikasi `client/src/contexts/AuthContext.tsx` untuk menggunakan demo data:

```typescript
const login = async (email: string, password: string) => {
  // Demo mode - check against demo users
  const demoUser = demoUsers.find(u => u.email === email && u.password === password);
  if (demoUser) {
    const userData = { ...demoUser };
    delete userData.password;
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
    return { success: true };
  }
  return { success: false, message: 'Invalid credentials' };
};
```

### 9. Keuntungan GitHub Pages Demo

✅ **Gratis** - Tidak perlu bayar hosting
✅ **Mudah** - Tidak perlu setup server
✅ **Cepat** - Auto-deploy setiap push
✅ **Reliable** - Menggunakan CDN GitHub
✅ **HTTPS** - Otomatis secure

### 10. Login Demo

Setelah deploy, user bisa login dengan:
- **Email:** admin@demo.com
- **Password:** demo123

### 11. Catatan Penting

- Demo ini hanya frontend (static)
- Data disimpan di localStorage browser
- Tidak ada database real
- Cocok untuk showcase dan presentasi
- Untuk production, tetap butuh backend server

---

**Dengan cara ini, Anda bisa punya demo CRM yang bisa diakses siapa saja tanpa perlu install Node.js atau setup server!**