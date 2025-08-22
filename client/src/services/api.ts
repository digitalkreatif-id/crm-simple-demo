import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (data: { email: string; password: string }) => 
    api.post('/auth/login', data),
  register: (data: { username: string; email: string; password: string; full_name: string }) => 
    api.post('/auth/register', data),
  verify: () => 
    api.get('/auth/verify'),
  getProfile: () => 
    api.get('/auth/profile'),
  updateProfile: (data: any) => 
    api.put('/auth/profile', data),
  changePassword: (data: { currentPassword: string; newPassword: string }) => 
    api.put('/auth/change-password', data),
};

// Clients API
export const clientsAPI = {
  getAll: (params?: { page?: number; limit?: number; search?: string }) => 
    api.get('/clients', { params }),
  getById: (id: number) => 
    api.get(`/clients/${id}`),
  create: (data: any) => 
    api.post('/clients', data),
  update: (id: number, data: any) => 
    api.put(`/clients/${id}`, data),
  delete: (id: number) => 
    api.delete(`/clients/${id}`),
};

// Invoices API
export const invoicesAPI = {
  getAll: (params?: { page?: number; limit?: number; status?: string; client_id?: number }) => 
    api.get('/invoices', { params }),
  getById: (id: number) => 
    api.get(`/invoices/${id}`),
  create: (data: any) => 
    api.post('/invoices', data),
  update: (id: number, data: any) => 
    api.put(`/invoices/${id}`, data),
  updateStatus: (id: number, status: string) => 
    api.put(`/invoices/${id}/status`, { status }),
  delete: (id: number) => 
    api.delete(`/invoices/${id}`),
  getStats: () => 
    api.get('/invoices/stats'),
  getDemoTemplate: () => 
    api.get('/invoices/demo-template'),
};

// Finance API
export const financeAPI = {
  getTransactions: (params?: { page?: number; limit?: number; type?: string; category?: string }) => 
    api.get('/finance/transactions', { params }),
  createTransaction: (data: any) => 
    api.post('/finance/transactions', data),
  updateTransaction: (id: number, data: any) => 
    api.put(`/finance/transactions/${id}`, data),
  deleteTransaction: (id: number) => 
    api.delete(`/finance/transactions/${id}`),
  getCashflow: (period: string) => 
    api.get(`/finance/cashflow/${period}`),
  getCategories: () => 
    api.get('/finance/categories'),
  getStats: () => 
    api.get('/finance/stats'),
};

// Documents API
export const documentsAPI = {
  getAll: (params?: { page?: number; limit?: number; type?: string }) => 
    api.get('/documents', { params }),
  getById: (id: number) => 
    api.get(`/documents/${id}`),
  create: (data: any) => 
    api.post('/documents', data),
  update: (id: number, data: any) => 
    api.put(`/documents/${id}`, data),
  delete: (id: number) => 
    api.delete(`/documents/${id}`),
  uploadSignature: (documentId: number, signatureData: FormData) => 
    api.post(`/documents/${documentId}/signature`, signatureData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getTemplates: () => 
    api.get('/documents/templates'),
  getStats: () => 
    api.get('/documents/stats'),
};

// Dashboard API
export const dashboardAPI = {
  getOverview: () => 
    api.get('/dashboard/overview'),
  getActivities: () => 
    api.get('/dashboard/activities'),
  getRevenueChart: (period: string) => 
    api.get(`/dashboard/revenue-chart/${period}`),
  getClientDistribution: () => 
    api.get('/dashboard/client-distribution'),
  getTopClients: () => 
    api.get('/dashboard/top-clients'),
  getOverdueInvoices: () => 
    api.get('/dashboard/overdue-invoices'),
  getUpcomingDeadlines: () => 
    api.get('/dashboard/upcoming-deadlines'),
  getExpenseBreakdown: (period: string) => 
    api.get(`/dashboard/expense-breakdown/${period}`),
  getSystemHealth: () => 
    api.get('/dashboard/system-health'),
};

export default api;