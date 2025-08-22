const express = require('express');
const { db } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Get dashboard overview statistics
router.get('/overview', authenticateToken, (req, res) => {
  try {
    // Get client statistics
    const clientStats = db.prepare(
      `SELECT 
        COUNT(*) as total_clients,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_clients,
        SUM(CASE WHEN status = 'prospect' THEN 1 ELSE 0 END) as prospect_clients,
        SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END) as inactive_clients
       FROM clients`
    ).get();

    // Get project statistics
    const projectStats = db.prepare(
      `SELECT 
        COUNT(*) as total_projects,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as active_projects,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_projects,
        SUM(CASE WHEN status = 'planning' THEN 1 ELSE 0 END) as planning_projects,
        SUM(budget) as total_budget
       FROM projects`
    ).get();

    // Get invoice statistics
    const invoiceStats = db.prepare(
      `SELECT 
        COUNT(*) as total_invoices,
        SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as paid_invoices,
        SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as pending_invoices,
        SUM(CASE WHEN status = 'overdue' THEN 1 ELSE 0 END) as overdue_invoices,
        SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as total_revenue,
        SUM(CASE WHEN status = 'sent' THEN total_amount ELSE 0 END) as pending_amount,
        SUM(CASE WHEN status = 'overdue' THEN total_amount ELSE 0 END) as overdue_amount
       FROM invoices`
    ).get();

    // Get financial statistics for current month
    const financeStats = db.prepare(
      `SELECT 
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as monthly_income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as monthly_expenses
       FROM transactions 
       WHERE strftime('%Y', transaction_date) = strftime('%Y', 'now') 
       AND strftime('%m', transaction_date) = strftime('%m', 'now')`
    ).get();

    // Get document statistics
    const documentStats = db.prepare(
      `SELECT 
        COUNT(*) as total_documents,
        SUM(CASE WHEN status = 'signed' THEN 1 ELSE 0 END) as signed_documents,
        SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as pending_documents
       FROM documents`
    ).get();

    res.json({
      clients: clientStats,
      projects: projectStats,
      invoices: invoiceStats,
      finance: {
        monthly_income: financeStats.monthly_income || 0,
        monthly_expenses: financeStats.monthly_expenses || 0,
        monthly_profit: (financeStats.monthly_income || 0) - (financeStats.monthly_expenses || 0)
      },
      documents: documentStats
    });
  } catch (error) {
    console.error('Get dashboard overview error:', error);
    res.status(500).json({ message: 'Failed to fetch dashboard overview' });
  }
});

// Get recent activities
router.get('/activities', authenticateToken, (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;

    // Get recent clients
    const recentClients = db.prepare(
      `SELECT 'client' as type, id, name as title, status, created_at as date
       FROM clients 
       ORDER BY created_at DESC 
       LIMIT ?`
    ).all(Math.ceil(limit / 4));

    // Get recent invoices
    const recentInvoices = db.prepare(
      `SELECT 'invoice' as type, i.id, 
              ('Invoice ' || i.invoice_number || ' - ' || c.name) as title, 
              i.status, i.created_at as date
       FROM invoices i
       LEFT JOIN clients c ON i.client_id = c.id
       ORDER BY i.created_at DESC 
       LIMIT ?`
    ).all(Math.ceil(limit / 4));

    // Get recent transactions
    const recentTransactions = db.prepare(
      `SELECT 'transaction' as type, t.id,
              (UPPER(t.type) || ' - ' || t.category || ' (' || t.amount || ')') as title,
              t.type as status, t.created_at as date
       FROM transactions t
       ORDER BY t.created_at DESC 
       LIMIT ?`
    ).all(Math.ceil(limit / 4));

    // Get recent documents
    const recentDocuments = db.prepare(
      `SELECT 'document' as type, d.id, d.title, d.status, d.created_at as date
       FROM documents d
       ORDER BY d.created_at DESC 
       LIMIT ?`
    ).all(Math.ceil(limit / 4));

    // Combine and sort all activities
    const activities = [
      ...recentClients,
      ...recentInvoices,
      ...recentTransactions,
      ...recentDocuments
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, limit);

    res.json({ activities });
  } catch (error) {
    console.error('Get recent activities error:', error);
    res.status(500).json({ message: 'Failed to fetch recent activities' });
  }
});

// Get revenue chart data
router.get('/revenue-chart', authenticateToken, (req, res) => {
  try {
    const period = req.query.period || 'month'; // month, quarter, year
    const year = req.query.year || new Date().getFullYear();

    let dateFormat, groupBy;
    switch (period) {
      case 'month':
        dateFormat = '%Y-%m';
        groupBy = 'strftime(\'%Y\', issue_date), strftime(\'%m\', issue_date)';
        break;
      case 'quarter':
        dateFormat = '%Y-Q' + Math.ceil(parseInt(new Date().getMonth() + 1) / 3);
        groupBy = 'strftime(\'%Y\', issue_date), ((strftime(\'%m\', issue_date) - 1) / 3 + 1)';
        break;
      case 'year':
        dateFormat = '%Y';
        groupBy = 'strftime(\'%Y\', issue_date)';
        break;
      default:
        dateFormat = '%Y-%m';
        groupBy = 'strftime(\'%Y\', issue_date), strftime(\'%m\', issue_date)';
    }

    const revenueData = db.prepare(
      `SELECT 
        strftime(?, issue_date) as period,
        SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as revenue,
        SUM(CASE WHEN status = 'sent' THEN total_amount ELSE 0 END) as pending,
        COUNT(*) as invoice_count
       FROM invoices 
       WHERE strftime('%Y', issue_date) = ?
       GROUP BY ${groupBy}
       ORDER BY issue_date`
    ).all(dateFormat, year.toString());

    res.json({ revenueData });
  } catch (error) {
    console.error('Get revenue chart error:', error);
    res.status(500).json({ message: 'Failed to fetch revenue chart data' });
  }
});

// Get client distribution
router.get('/client-distribution', authenticateToken, (req, res) => {
  try {
    const statusDistribution = db.prepare(
      `SELECT status, COUNT(*) as count
       FROM clients 
       GROUP BY status`
    ).all();

    const countryDistribution = db.prepare(
      `SELECT 
        COALESCE(country, 'Unknown') as country, 
        COUNT(*) as count
       FROM clients 
       GROUP BY country
       ORDER BY count DESC
       LIMIT 10`
    ).all();

    res.json({
      statusDistribution,
      countryDistribution
    });
  } catch (error) {
    console.error('Get client distribution error:', error);
    res.status(500).json({ message: 'Failed to fetch client distribution' });
  }
});

// Get top clients by revenue
router.get('/top-clients', authenticateToken, (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 5;

    const topClients = db.prepare(
      `SELECT 
        c.id, c.name, c.email, c.company,
        COUNT(i.id) as invoice_count,
        SUM(CASE WHEN i.status = 'paid' THEN i.total_amount ELSE 0 END) as total_revenue,
        SUM(CASE WHEN i.status = 'sent' THEN i.total_amount ELSE 0 END) as pending_amount
       FROM clients c
       LEFT JOIN invoices i ON c.id = i.client_id
       GROUP BY c.id, c.name, c.email, c.company
       HAVING total_revenue > 0
       ORDER BY total_revenue DESC
       LIMIT ?`
    ).all(limit);

    res.json({ topClients });
  } catch (error) {
    console.error('Get top clients error:', error);
    res.status(500).json({ message: 'Failed to fetch top clients' });
  }
});

// Get overdue invoices
router.get('/overdue-invoices', authenticateToken, (req, res) => {
  try {
    const overdueInvoices = db.prepare(
      `SELECT 
        i.id, i.invoice_number, i.total_amount, i.due_date,
        c.name as client_name, c.email as client_email,
        julianday('now') - julianday(i.due_date) as days_overdue
       FROM invoices i
       LEFT JOIN clients c ON i.client_id = c.id
       WHERE i.status IN ('sent', 'overdue') AND i.due_date < date('now')
       ORDER BY days_overdue DESC
       LIMIT 10`
    ).all();

    res.json({ overdueInvoices });
  } catch (error) {
    console.error('Get overdue invoices error:', error);
    res.status(500).json({ message: 'Failed to fetch overdue invoices' });
  }
});

// Get upcoming project deadlines
router.get('/upcoming-deadlines', authenticateToken, (req, res) => {
  try {
    const upcomingDeadlines = db.prepare(
      `SELECT 
        p.id, p.name, p.end_date, p.status,
        c.name as client_name,
        julianday(p.end_date) - julianday('now') as days_remaining
       FROM projects p
       LEFT JOIN clients c ON p.client_id = c.id
       WHERE p.status IN ('planning', 'in_progress') 
       AND p.end_date IS NOT NULL 
       AND p.end_date >= date('now')
       AND julianday(p.end_date) - julianday('now') <= 30
       ORDER BY p.end_date ASC
       LIMIT 10`
    ).all();

    res.json({ upcomingDeadlines });
  } catch (error) {
    console.error('Get upcoming deadlines error:', error);
    res.status(500).json({ message: 'Failed to fetch upcoming deadlines' });
  }
});

// Get expense breakdown by category
router.get('/expense-breakdown', authenticateToken, (req, res) => {
  try {
    const period = req.query.period || 'month';
    let dateCondition;

    switch (period) {
      case 'week':
        dateCondition = "transaction_date >= date('now', '-7 days')";
        break;
      case 'month':
        dateCondition = "strftime('%Y', transaction_date) = strftime('%Y', 'now') AND strftime('%m', transaction_date) = strftime('%m', 'now')";
        break;
      case 'quarter':
        dateCondition = "strftime('%Y', transaction_date) = strftime('%Y', 'now') AND ((strftime('%m', transaction_date) - 1) / 3) = ((strftime('%m', 'now') - 1) / 3)";
        break;
      case 'year':
        dateCondition = "strftime('%Y', transaction_date) = strftime('%Y', 'now')";
        break;
      default:
        dateCondition = "strftime('%Y', transaction_date) = strftime('%Y', 'now') AND strftime('%m', transaction_date) = strftime('%m', 'now')";
    }

    const expenseBreakdown = db.prepare(
      `SELECT 
        category,
        SUM(amount) as total_amount,
        COUNT(*) as transaction_count,
        AVG(amount) as avg_amount
       FROM transactions 
       WHERE type = 'expense' AND ${dateCondition}
       GROUP BY category
       ORDER BY total_amount DESC`
    ).all();

    res.json({ expenseBreakdown });
  } catch (error) {
    console.error('Get expense breakdown error:', error);
    res.status(500).json({ message: 'Failed to fetch expense breakdown' });
  }
});

// Get system health metrics
router.get('/system-health', authenticateToken, (req, res) => {
  try {
    // Get database table sizes and counts
    const tableCounts = db.prepare(
      `SELECT 
        'clients' as table_name, COUNT(*) as count FROM clients
       UNION ALL
       SELECT 'projects' as table_name, COUNT(*) as count FROM projects
       UNION ALL
       SELECT 'invoices' as table_name, COUNT(*) as count FROM invoices
       UNION ALL
       SELECT 'transactions' as table_name, COUNT(*) as count FROM transactions
       UNION ALL
       SELECT 'documents' as table_name, COUNT(*) as count FROM documents
       UNION ALL
       SELECT 'users' as table_name, COUNT(*) as count FROM users`
    ).all();

    // Get recent activity count (last 24 hours)
    const recentActivity = db.prepare(
      `SELECT COUNT(*) as recent_activities FROM (
        SELECT created_at FROM clients WHERE created_at >= datetime('now', '-24 hours')
        UNION ALL
        SELECT created_at FROM invoices WHERE created_at >= datetime('now', '-24 hours')
        UNION ALL
        SELECT created_at FROM transactions WHERE created_at >= datetime('now', '-24 hours')
        UNION ALL
        SELECT created_at FROM documents WHERE created_at >= datetime('now', '-24 hours')
      )`
    ).get();

    res.json({
      tableCounts,
      recentActivity: recentActivity.recent_activities,
      serverTime: new Date().toISOString(),
      status: 'healthy'
    });
  } catch (error) {
    console.error('Get system health error:', error);
    res.status(500).json({ 
      message: 'Failed to fetch system health metrics',
      status: 'error'
    });
  }
});

module.exports = router;