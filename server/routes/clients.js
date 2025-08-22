const express = require('express');
const { body, validationResult } = require('express-validator');
const { db } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Get all clients with pagination and search
router.get('/', authenticateToken, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';
    const status = req.query.status || '';
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    let queryParams = [];

    if (search) {
      whereClause += ' AND (name LIKE ? OR email LIKE ? OR company LIKE ?)';
      const searchTerm = `%${search}%`;
      queryParams.push(searchTerm, searchTerm, searchTerm);
    }

    if (status) {
      whereClause += ' AND status = ?';
      queryParams.push(status);
    }

    // Get total count
    const countResult = db.prepare(
      `SELECT COUNT(*) as total FROM clients ${whereClause}`
    ).get(...queryParams);
    const total = countResult.total;

    // Get clients with pagination
    const clients = db.prepare(
      `SELECT c.*, u.full_name as created_by_name 
       FROM clients c 
       LEFT JOIN users u ON c.created_by = u.id 
       ${whereClause} 
       ORDER BY c.created_at DESC 
       LIMIT ? OFFSET ?`
    ).all(...queryParams, limit, offset);

    res.json({
      clients,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get clients error:', error);
    res.status(500).json({ message: 'Failed to fetch clients' });
  }
});

// Get single client by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const clientId = req.params.id;

    const client = db.prepare(
      `SELECT c.*, u.full_name as created_by_name 
       FROM clients c 
       LEFT JOIN users u ON c.created_by = u.id 
       WHERE c.id = ?`
    ).get(clientId);

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    // Get client's projects
    const projects = db.prepare(
      'SELECT * FROM projects WHERE client_id = ? ORDER BY created_at DESC'
    ).all(clientId);

    // Get client's invoices
    const invoices = db.prepare(
      'SELECT * FROM invoices WHERE client_id = ? ORDER BY created_at DESC LIMIT 5'
    ).all(clientId);

    // Get client's transactions
    const transactions = db.prepare(
      'SELECT * FROM transactions WHERE client_id = ? ORDER BY transaction_date DESC LIMIT 5'
    ).all(clientId);

    res.json({
      client,
      projects,
      invoices,
      transactions
    });
  } catch (error) {
    console.error('Get client error:', error);
    res.status(500).json({ message: 'Failed to fetch client' });
  }
});

// Create new client
router.post('/', authenticateToken, [
  body('name').notEmpty().withMessage('Client name is required'),
  body('email').optional().isEmail().withMessage('Please provide a valid email'),
  body('phone').optional().isMobilePhone().withMessage('Please provide a valid phone number'),
  body('status').optional().isIn(['active', 'inactive', 'prospect']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      name,
      email,
      phone,
      company,
      address,
      city,
      country,
      website,
      notes,
      status = 'prospect'
    } = req.body;

    // Check if client with same email already exists
    if (email) {
      const existingClient = db.prepare(
        'SELECT id FROM clients WHERE email = ?'
      ).get(email);

      if (existingClient) {
        return res.status(400).json({ message: 'Client with this email already exists' });
      }
    }

    const result = db.prepare(
      `INSERT INTO clients (name, email, phone, company, address, city, country, website, notes, status, created_by) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(name, email, phone, company, address, city, country, website, notes, status, req.user.id);

    const clientId = result.lastInsertRowid;

    // Get the created client
    const newClient = db.prepare(
      `SELECT c.*, u.full_name as created_by_name 
       FROM clients c 
       LEFT JOIN users u ON c.created_by = u.id 
       WHERE c.id = ?`
    ).get(clientId);

    res.status(201).json({
      message: 'Client created successfully',
      client: newClient
    });
  } catch (error) {
    console.error('Create client error:', error);
    res.status(500).json({ message: 'Failed to create client' });
  }
});

// Update client
router.put('/:id', authenticateToken, [
  body('name').optional().notEmpty().withMessage('Client name cannot be empty'),
  body('email').optional().isEmail().withMessage('Please provide a valid email'),
  body('phone').optional().isMobilePhone().withMessage('Please provide a valid phone number'),
  body('status').optional().isIn(['active', 'inactive', 'prospect']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const clientId = req.params.id;
    const {
      name,
      email,
      phone,
      company,
      address,
      city,
      country,
      website,
      notes,
      status
    } = req.body;

    // Check if client exists
    const existingClient = db.prepare(
      'SELECT id FROM clients WHERE id = ?'
    ).get(clientId);

    if (!existingClient) {
      return res.status(404).json({ message: 'Client not found' });
    }

    // Check if email is already used by another client
    if (email) {
      const emailCheck = db.prepare(
        'SELECT id FROM clients WHERE email = ? AND id != ?'
      ).get(email, clientId);

      if (emailCheck) {
        return res.status(400).json({ message: 'Email already used by another client' });
      }
    }

    db.prepare(
      `UPDATE clients SET 
       name = COALESCE(?, name),
       email = COALESCE(?, email),
       phone = COALESCE(?, phone),
       company = COALESCE(?, company),
       address = COALESCE(?, address),
       city = COALESCE(?, city),
       country = COALESCE(?, country),
       website = COALESCE(?, website),
       notes = COALESCE(?, notes),
       status = COALESCE(?, status),
       updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(name, email, phone, company, address, city, country, website, notes, status, clientId);

    // Get updated client
    const updatedClient = db.prepare(
      `SELECT c.*, u.full_name as created_by_name 
       FROM clients c 
       LEFT JOIN users u ON c.created_by = u.id 
       WHERE c.id = ?`
    ).get(clientId);

    res.json({
      message: 'Client updated successfully',
      client: updatedClient
    });
  } catch (error) {
    console.error('Update client error:', error);
    res.status(500).json({ message: 'Failed to update client' });
  }
});

// Delete client
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const clientId = req.params.id;

    // Check if client exists
    const [existingClient] = await pool.execute(
      'SELECT id FROM clients WHERE id = ?',
      [clientId]
    );

    if (existingClient.length === 0) {
      return res.status(404).json({ message: 'Client not found' });
    }

    // Check if client has associated projects or invoices
    const projects = db.prepare(
      'SELECT COUNT(*) as count FROM projects WHERE client_id = ?'
    ).get(clientId);

    const invoices = db.prepare(
      'SELECT COUNT(*) as count FROM invoices WHERE client_id = ?'
    ).get(clientId);

    if (projects.count > 0 || invoices.count > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete client with associated projects or invoices. Please delete them first or change client status to inactive.' 
      });
    }

    db.prepare('DELETE FROM clients WHERE id = ?').run(clientId);

    res.json({ message: 'Client deleted successfully' });
  } catch (error) {
    console.error('Delete client error:', error);
    res.status(500).json({ message: 'Failed to delete client' });
  }
});

// Get client statistics
router.get('/:id/stats', authenticateToken, async (req, res) => {
  try {
    const clientId = req.params.id;

    // Get project stats
    const projectStats = db.prepare(
      `SELECT 
        COUNT(*) as total_projects,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_projects,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as active_projects,
        SUM(budget) as total_budget
       FROM projects WHERE client_id = ?`
    ).get(clientId);

    // Get invoice stats
    const invoiceStats = db.prepare(
      `SELECT 
        COUNT(*) as total_invoices,
        SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as paid_amount,
        SUM(CASE WHEN status = 'sent' THEN total_amount ELSE 0 END) as pending_amount,
        SUM(CASE WHEN status = 'overdue' THEN total_amount ELSE 0 END) as overdue_amount
       FROM invoices WHERE client_id = ?`
    ).get(clientId);

    // Get transaction stats
    const transactionStats = db.prepare(
      `SELECT 
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expenses
       FROM transactions WHERE client_id = ?`
    ).get(clientId);

    res.json({
      projects: projectStats,
      invoices: invoiceStats,
      transactions: transactionStats
    });
  } catch (error) {
    console.error('Get client stats error:', error);
    res.status(500).json({ message: 'Failed to fetch client statistics' });
  }
});

module.exports = router;