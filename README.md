# Simple CRM System

A modern, full-stack Customer Relationship Management (CRM) system built with Node.js, Express, React, and TypeScript.

## Features

### Backend (Node.js + Express)
- **Authentication & Authorization**: JWT-based authentication with secure user management
- **Client Management**: Complete CRUD operations for client data
- **Invoice System**: Create, manage, and track invoices with automatic calculations
- **Financial Tracking**: Monitor transactions, revenue, and expenses
- **Document Management**: Store and organize business documents
- **Dashboard Analytics**: Real-time statistics and insights
- **RESTful API**: Well-structured API endpoints with proper error handling

### Frontend (React + TypeScript)
- **Modern UI**: Clean, responsive design with Tailwind CSS
- **Authentication**: Secure login/register with form validation
- **Dashboard**: Overview with charts and key metrics
- **Client Management**: Detailed client profiles and management
- **Invoice Creation**: Dynamic invoice builder with item management
- **Financial Reports**: Revenue tracking and transaction management
- **Document Editor**: Rich text editor for document creation
- **Settings**: User preferences and system configuration
- **Reports & Analytics**: Comprehensive business insights

## Technology Stack

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: SQLite with better-sqlite3
- **Authentication**: JWT (jsonwebtoken)
- **Validation**: express-validator
- **Security**: bcryptjs, helmet, cors
- **Development**: nodemon, concurrently

### Frontend
- **Framework**: React 18 with TypeScript
- **Styling**: Tailwind CSS with custom components
- **UI Components**: Headless UI, Heroicons
- **Forms**: React Hook Form with Yup validation
- **HTTP Client**: Axios
- **Routing**: React Router DOM
- **Charts**: Recharts
- **Rich Text**: React Quill
- **Notifications**: React Hot Toast
- **Date Handling**: date-fns
- **PDF Generation**: jsPDF, html2canvas
- **Signatures**: Signature Pad

## Prerequisites

Before running this application, make sure you have the following installed:

- **Node.js** (version 16 or higher)
- **npm** (comes with Node.js)

## Installation & Setup

### 1. Clone the Repository
```bash
git clone <repository-url>
cd crm-simple
```

### 2. Install Backend Dependencies
```bash
cd server
npm install
```

### 3. Install Frontend Dependencies
```bash
cd ../client
npm install
```

### 4. Environment Configuration

Create a `.env` file in the `server` directory:
```env
PORT=5000
JWT_SECRET=your-super-secret-jwt-key-here
NODE_ENV=development
```

### 5. Initialize Database
The SQLite database will be automatically created when you first run the server.

## Running the Application

### Development Mode

#### Option 1: Run Both Frontend and Backend Together
```bash
# From the server directory
cd server
npm run dev
```
This will start both the backend server (port 5000) and frontend development server (port 3000).

#### Option 2: Run Separately

**Backend:**
```bash
cd server
npm start
# Server runs on http://localhost:5000
```

**Frontend:**
```bash
cd client
npm start
# Frontend runs on http://localhost:3000
```

### Production Mode

1. Build the frontend:
```bash
cd client
npm run build
```

2. Start the production server:
```bash
cd ../server
npm run start:prod
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update user profile

### Clients
- `GET /api/clients` - Get all clients
- `POST /api/clients` - Create new client
- `GET /api/clients/:id` - Get client by ID
- `PUT /api/clients/:id` - Update client
- `DELETE /api/clients/:id` - Delete client

### Invoices
- `GET /api/invoices` - Get all invoices
- `POST /api/invoices` - Create new invoice
- `GET /api/invoices/:id` - Get invoice by ID
- `PUT /api/invoices/:id` - Update invoice
- `DELETE /api/invoices/:id` - Delete invoice

### Finance
- `GET /api/finance/transactions` - Get all transactions
- `POST /api/finance/transactions` - Create new transaction
- `GET /api/finance/summary` - Get financial summary

### Documents
- `GET /api/documents` - Get all documents
- `POST /api/documents` - Create new document
- `GET /api/documents/:id` - Get document by ID
- `PUT /api/documents/:id` - Update document
- `DELETE /api/documents/:id` - Delete document

### Dashboard
- `GET /api/dashboard/stats` - Get dashboard statistics
- `GET /api/dashboard/revenue-trend` - Get revenue trend data
- `GET /api/dashboard/recent-activities` - Get recent activities

## Default Login Credentials

For testing purposes, you can use these demo credentials:
- **Username**: demo
- **Password**: demo123

## Project Structure

```
crm-simple/
├── server/                 # Backend application
│   ├── src/
│   │   ├── controllers/    # Route controllers
│   │   ├── middleware/     # Custom middleware
│   │   ├── models/        # Database models
│   │   ├── routes/        # API routes
│   │   ├── utils/         # Utility functions
│   │   └── app.js         # Express app setup
│   ├── database.db        # SQLite database (auto-generated)
│   ├── package.json
│   └── server.js          # Server entry point
├── client/                # Frontend application
│   ├── public/           # Static assets
│   ├── src/
│   │   ├── components/   # Reusable components
│   │   ├── contexts/     # React contexts
│   │   ├── pages/        # Page components
│   │   ├── services/     # API services
│   │   └── App.tsx       # Main app component
│   ├── package.json
│   └── tailwind.config.js
└── README.md
```

## Features Overview

### Dashboard
- Real-time statistics (clients, invoices, revenue, documents)
- Revenue trend charts
- Invoice status distribution
- Recent activity feed

### Client Management
- Add, edit, and delete clients
- Detailed client profiles
- Search and filter functionality
- Client activity tracking

### Invoice System
- Create professional invoices
- Dynamic item addition/removal
- Automatic tax calculations
- Invoice status tracking (draft, sent, paid, overdue)
- Print and download functionality

### Financial Management
- Transaction tracking
- Revenue and expense monitoring
- Financial summaries and reports
- Cashflow analysis

### Document Management
- Rich text document editor
- Document categorization
- Version control
- Search and filter documents

### Reports & Analytics
- Revenue analysis
- Client growth trends
- Document statistics
- Exportable reports

### Settings
- User profile management
- Password change
- Notification preferences
- Application preferences

## Security Features

- JWT-based authentication
- Password hashing with bcrypt
- Input validation and sanitization
- CORS protection
- Helmet security headers
- SQL injection prevention

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

If you encounter any issues or have questions, please create an issue in the repository.

## Roadmap

- [ ] Email integration for invoice sending
- [ ] Advanced reporting with PDF export
- [ ] Multi-user support with roles
- [ ] Calendar integration
- [ ] Mobile app development
- [ ] Third-party integrations (Stripe, PayPal)
- [ ] Advanced analytics and forecasting
- [ ] Automated backup system