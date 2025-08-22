const express = require('express');
const { body, validationResult } = require('express-validator');
const { db } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Generate invoice number
const generateInvoiceNumber = () => {
  const year = new Date().getFullYear();
  const month = String(new Date().getMonth() + 1).padStart(2, '0');
  
  const result = db.prepare(
    "SELECT COUNT(*) as count FROM invoices WHERE strftime('%Y', created_at) = ? AND strftime('%m', created_at) = ?"
  ).get(year.toString(), month);
  
  const sequence = String(result.count + 1).padStart(4, '0');
  return `INV-${year}${month}-${sequence}`;
};

// Get all invoices with pagination and filters
router.get('/', authenticateToken, (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';
    const status = req.query.status || '';
    const client_id = req.query.client_id || '';
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    let queryParams = [];

    if (search) {
      whereClause += ' AND (i.invoice_number LIKE ? OR c.name LIKE ?)';
      const searchTerm = `%${search}%`;
      queryParams.push(searchTerm, searchTerm);
    }

    if (status) {
      whereClause += ' AND i.status = ?';
      queryParams.push(status);
    }

    if (client_id) {
      whereClause += ' AND i.client_id = ?';
      queryParams.push(client_id);
    }

    // Get total count
    const countResult = db.prepare(
      `SELECT COUNT(*) as total FROM invoices i 
       LEFT JOIN clients c ON i.client_id = c.id 
       ${whereClause}`
    ).get(...queryParams);
    const total = countResult.total;

    // Get invoices with client info
    const invoices = db.prepare(
      `SELECT i.*, c.name as client_name, c.email as client_email, 
              p.name as project_name, u.full_name as created_by_name
       FROM invoices i 
       LEFT JOIN clients c ON i.client_id = c.id 
       LEFT JOIN projects p ON i.project_id = p.id 
       LEFT JOIN users u ON i.created_by = u.id 
       ${whereClause} 
       ORDER BY i.created_at DESC 
       LIMIT ? OFFSET ?`
    ).all(...queryParams, limit, offset);

    res.json({
      invoices,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get invoices error:', error);
    res.status(500).json({ message: 'Failed to fetch invoices' });
  }
});

// Get single invoice with items
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const invoiceId = req.params.id;

    const invoice = db.prepare(
      `SELECT i.*, c.name as client_name, c.email as client_email, 
              c.company, c.address, c.city, c.country,
              p.name as project_name, u.full_name as created_by_name
       FROM invoices i 
       LEFT JOIN clients c ON i.client_id = c.id 
       LEFT JOIN projects p ON i.project_id = p.id 
       LEFT JOIN users u ON i.created_by = u.id 
       WHERE i.id = ?`
    ).get(invoiceId);

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Get invoice items
    const items = db.prepare(
      'SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY id'
    ).all(invoiceId);

    res.json({
      invoice,
      items
    });
  } catch (error) {
    console.error('Get invoice error:', error);
    res.status(500).json({ message: 'Failed to fetch invoice' });
  }
});

// Create new invoice
router.post('/', authenticateToken, [
  body('client_id').isInt().withMessage('Valid client ID is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('issue_date').isISO8601().withMessage('Valid issue date is required'),
  body('due_date').isISO8601().withMessage('Valid due date is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.description').notEmpty().withMessage('Item description is required'),
  body('items.*.quantity').isFloat({ min: 0 }).withMessage('Item quantity must be positive'),
  body('items.*.unit_price').isFloat({ min: 0 }).withMessage('Item unit price must be positive')
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      client_id,
      project_id,
      amount,
      tax_amount = 0,
      issue_date,
      due_date,
      notes,
      items
    } = req.body;

    // Calculate total amount
    const total_amount = parseFloat(amount) + parseFloat(tax_amount);

    // Generate invoice number
    const invoice_number = generateInvoiceNumber();

    // Begin transaction
    db.exec('BEGIN TRANSACTION');

    try {
      // Insert invoice
      const insertInvoice = db.prepare(
        `INSERT INTO invoices (invoice_number, client_id, project_id, amount, tax_amount, total_amount, 
                              issue_date, due_date, notes, created_by) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      
      const invoiceResult = insertInvoice.run(
        invoice_number, client_id, project_id, amount, tax_amount, total_amount, 
        issue_date, due_date, notes, req.user.id
      );

      const invoiceId = invoiceResult.lastInsertRowid;

      // Insert invoice items
      const insertItem = db.prepare(
        'INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)'
      );
      
      for (const item of items) {
        const total_price = parseFloat(item.quantity) * parseFloat(item.unit_price);
        insertItem.run(invoiceId, item.description, item.quantity, item.unit_price, total_price);
      }

      db.exec('COMMIT');

      // Get the created invoice with details
      const getInvoice = db.prepare(
        `SELECT i.*, c.name as client_name, c.email as client_email, 
                p.name as project_name, u.full_name as created_by_name
         FROM invoices i 
         LEFT JOIN clients c ON i.client_id = c.id 
         LEFT JOIN projects p ON i.project_id = p.id 
         LEFT JOIN users u ON i.created_by = u.id 
         WHERE i.id = ?`
      );
      
      const newInvoice = getInvoice.get(invoiceId);

      res.status(201).json({
        message: 'Invoice created successfully',
        invoice: newInvoice
      });
    } catch (transactionError) {
      db.exec('ROLLBACK');
      throw transactionError;
    }
  } catch (error) {
    console.error('Create invoice error:', error);
    res.status(500).json({ message: 'Failed to create invoice' });
  }
});

// Update invoice status
router.patch('/:id/status', authenticateToken, [
  body('status').isIn(['draft', 'sent', 'paid', 'overdue', 'cancelled']).withMessage('Invalid status')
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const invoiceId = req.params.id;
    const { status } = req.body;

    // Check if invoice exists
    const checkInvoice = db.prepare(
      'SELECT id, status as current_status FROM invoices WHERE id = ?'
    );
    const existingInvoice = checkInvoice.get(invoiceId);

    if (!existingInvoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    const updateStatus = db.prepare(
      'UPDATE invoices SET status = ?, updated_at = datetime(\'now\') WHERE id = ?'
    );
    updateStatus.run(status, invoiceId);

    // If status is 'paid', create income transaction
    if (status === 'paid' && existingInvoice.current_status !== 'paid') {
      const getInvoice = db.prepare(
        'SELECT client_id, project_id, total_amount, invoice_number FROM invoices WHERE id = ?'
      );
      const invoice = getInvoice.get(invoiceId);

      if (invoice) {
        const insertTransaction = db.prepare(
          `INSERT INTO transactions (type, category, amount, description, client_id, project_id, invoice_id, transaction_date, created_by) 
           VALUES ('income', 'Invoice Payment', ?, ?, ?, ?, ?, date('now'), ?)`
        );
        insertTransaction.run(
          invoice.total_amount, `Payment for invoice ${invoice.invoice_number}`, 
          invoice.client_id, invoice.project_id, invoiceId, req.user.id
        );
      }
    }

    res.json({ message: 'Invoice status updated successfully' });
  } catch (error) {
    console.error('Update invoice status error:', error);
    res.status(500).json({ message: 'Failed to update invoice status' });
  }
});

// Delete invoice
router.delete('/:id', authenticateToken, (req, res) => {
  try {
    const invoiceId = req.params.id;

    // Check if invoice exists and is not paid
    const checkInvoice = db.prepare(
      'SELECT id, status FROM invoices WHERE id = ?'
    );
    const existingInvoice = checkInvoice.get(invoiceId);

    if (!existingInvoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    if (existingInvoice.status === 'paid') {
      return res.status(400).json({ message: 'Cannot delete paid invoice' });
    }

    // Begin transaction
    db.exec('BEGIN TRANSACTION');

    try {
      // Delete invoice items first
      const deleteItems = db.prepare('DELETE FROM invoice_items WHERE invoice_id = ?');
      deleteItems.run(invoiceId);
      
      // Delete related transactions
      const deleteTransactions = db.prepare('DELETE FROM transactions WHERE invoice_id = ?');
      deleteTransactions.run(invoiceId);
      
      // Delete invoice
      const deleteInvoice = db.prepare('DELETE FROM invoices WHERE id = ?');
      deleteInvoice.run(invoiceId);

      db.exec('COMMIT');

      res.json({ message: 'Invoice deleted successfully' });
    } catch (transactionError) {
      db.exec('ROLLBACK');
      throw transactionError;
    }
  } catch (error) {
    console.error('Delete invoice error:', error);
    res.status(500).json({ message: 'Failed to delete invoice' });
  }
});

// Get invoice statistics
router.get('/stats/overview', authenticateToken, (req, res) => {
  try {
    const getStats = db.prepare(
      `SELECT 
        COUNT(*) as total_invoices,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft_count,
        SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent_count,
        SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as paid_count,
        SUM(CASE WHEN status = 'overdue' THEN 1 ELSE 0 END) as overdue_count,
        SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as total_paid,
        SUM(CASE WHEN status = 'sent' THEN total_amount ELSE 0 END) as total_pending,
        SUM(CASE WHEN status = 'overdue' THEN total_amount ELSE 0 END) as total_overdue
       FROM invoices`
    );
    const stats = getStats.get();

    // Get monthly revenue for current year
    const getMonthlyRevenue = db.prepare(
      `SELECT 
        strftime('%m', issue_date) as month,
        SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as revenue
       FROM invoices 
       WHERE strftime('%Y', issue_date) = strftime('%Y', date('now'))
       GROUP BY strftime('%m', issue_date)
       ORDER BY month`
    );
    const monthlyRevenue = getMonthlyRevenue.all();

    res.json({
      overview: stats,
      monthlyRevenue
    });
  } catch (error) {
    console.error('Get invoice stats error:', error);
    res.status(500).json({ message: 'Failed to fetch invoice statistics' });
  }
});

// Get invoice template data
router.get('/template/demo', authenticateToken, (req, res) => {
  try {
    const demoInvoice = {
      invoice_number: 'INV-202412-0001',
      issue_date: '2024-12-01',
      due_date: '2024-12-31',
      status: 'sent',
      amount: 2500.00,
      tax_amount: 250.00,
      total_amount: 2750.00,
      notes: 'Thank you for your business!',
      client: {
        name: 'PT. Digital Solutions',
        email: 'contact@digitalsolutions.com',
        company: 'PT. Digital Solutions',
        address: 'Jl. Sudirman No. 123',
        city: 'Jakarta',
        country: 'Indonesia'
      },
      project: {
        name: 'Website Development Project'
      },
      items: [
        {
          description: 'Website Design & Development',
          quantity: 1,
          unit_price: 2000.00,
          total_price: 2000.00
        },
        {
          description: 'SEO Optimization',
          quantity: 1,
          unit_price: 500.00,
          total_price: 500.00
        }
      ],
      company: {
        name: 'Your Company Name',
        address: 'Your Company Address',
        phone: '+62 123 456 789',
        email: 'info@yourcompany.com',
        website: 'www.yourcompany.com'
      }
    };

    res.json({ invoice: demoInvoice });
  } catch (error) {
    console.error('Get demo template error:', error);
    res.status(500).json({ message: 'Failed to fetch demo template' });
  }
});

module.exports = router;