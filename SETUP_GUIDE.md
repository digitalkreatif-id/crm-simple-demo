# CRM System Setup Guide

## Prerequisites Installation

### Step 1: Install Node.js

1. **Download Node.js**:
   - Visit [https://nodejs.org/](https://nodejs.org/)
   - Download the LTS (Long Term Support) version for Windows
   - Choose the Windows Installer (.msi) for your system (64-bit recommended)

2. **Install Node.js**:
   - Run the downloaded installer
   - Follow the installation wizard
   - Make sure to check "Add to PATH" option
   - This will also install npm (Node Package Manager)

3. **Verify Installation**:
   Open Command Prompt or PowerShell and run:
   ```bash
   node --version
   npm --version
   ```
   You should see version numbers for both commands.

### Step 2: Install Dependencies

1. **Backend Dependencies**:
   ```bash
   cd "D:\DevOPS\crm simple\server"
   npm install
   ```

2. **Frontend Dependencies**:
   ```bash
   cd "D:\DevOPS\crm simple\client"
   npm install
   ```

### Step 3: Environment Setup

1. **Create Environment File**:
   Create a `.env` file in the `server` directory with:
   ```env
   PORT=5000
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   NODE_ENV=development
   ```

### Step 4: Start the Application

#### Option 1: Start Both Frontend and Backend (Recommended)
```bash
cd "D:\DevOPS\crm simple\server"
npm run dev
```
This starts both servers:
- Backend API: http://localhost:5000
- Frontend App: http://localhost:3000

#### Option 2: Start Separately

**Backend Server:**
```bash
cd "D:\DevOPS\crm simple\server"
npm start
```

**Frontend Development Server:**
```bash
cd "D:\DevOPS\crm simple\client"
npm start
```

### Step 5: Access the Application

1. Open your web browser
2. Navigate to: http://localhost:3000
3. Use demo credentials:
   - Username: `demo`
   - Password: `demo123`

## Troubleshooting

### Common Issues

1. **"npm is not recognized"**:
   - Node.js is not installed or not in PATH
   - Restart your terminal after installing Node.js
   - Reinstall Node.js and ensure "Add to PATH" is checked

2. **Port already in use**:
   - Change the PORT in `.env` file
   - Or kill the process using the port:
     ```bash
     netstat -ano | findstr :5000
     taskkill /PID <PID_NUMBER> /F
     ```

3. **Database errors**:
   - Delete `database.db` file and restart the server
   - The database will be recreated automatically

4. **Frontend build errors**:
   - Clear npm cache: `npm cache clean --force`
   - Delete `node_modules` and `package-lock.json`
   - Run `npm install` again

### Development Tips

1. **Hot Reload**: Both frontend and backend support hot reload during development
2. **API Testing**: Use tools like Postman or Thunder Client to test API endpoints
3. **Database Inspection**: Use DB Browser for SQLite to inspect the database
4. **Logs**: Check the terminal for error messages and logs

## Next Steps

Once the application is running:

1. **Explore Features**:
   - Dashboard with analytics
   - Client management
   - Invoice creation and tracking
   - Financial reports
   - Document management
   - User settings

2. **Customize**:
   - Modify the UI components in `client/src/components/`
   - Add new API endpoints in `server/src/routes/`
   - Update the database schema in `server/src/models/`

3. **Deploy**:
   - Build for production: `npm run build` in client directory
   - Use services like Heroku, Vercel, or DigitalOcean for deployment

## Support

If you encounter any issues:
1. Check the console logs in your browser (F12)
2. Check the terminal output for error messages
3. Refer to the main README.md for detailed documentation
4. Create an issue in the repository if problems persist

## Security Notes

- Change the JWT_SECRET in production
- Use HTTPS in production
- Implement proper user roles and permissions
- Regular security updates for dependencies
- Consider using environment-specific configuration files

Enjoy using your new CRM system! 🚀