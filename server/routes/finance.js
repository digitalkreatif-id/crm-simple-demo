const express = require('express');
const { body, validationResult } = require('express-validator');
const { db } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Get all transactions with pagination and filters
router.get('/transactions', authenticateToken, (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const type = req.query.type || '';
    const category = req.query.category || '';
    const client_id = req.query.client_id || '';
    const start_date = req.query.start_date || '';
    const end_date = req.query.end_date || '';
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    let queryParams = [];

    if (type) {
      whereClause += ' AND t.type = ?';
      queryParams.push(type);
    }

    if (category) {
      whereClause += ' AND t.category = ?';
      queryParams.push(category);
    }

    if (client_id) {
      whereClause += ' AND t.client_id = ?';
      queryParams.push(client_id);
    }

    if (start_date) {
      whereClause += ' AND t.transaction_date >= ?';
      queryParams.push(start_date);
    }

    if (end_date) {
      whereClause += ' AND t.transaction_date <= ?';
      queryParams.push(end_date);
    }

    // Get total count
    const getCount = db.prepare(
      `SELECT COUNT(*) as total FROM transactions t ${whereClause}`
    );
    const countResult = getCount.get(...queryParams);
    const total = countResult.total;

    // Get transactions with related data
    const getTransactions = db.prepare(
      `SELECT t.*, c.name as client_name, p.name as project_name, 
              i.invoice_number, u.full_name as created_by_name
       FROM transactions t 
       LEFT JOIN clients c ON t.client_id = c.id 
       LEFT JOIN projects p ON t.project_id = p.id 
       LEFT JOIN invoices i ON t.invoice_id = i.id 
       LEFT JOIN users u ON t.created_by = u.id 
       ${whereClause} 
       ORDER BY t.transaction_date DESC, t.created_at DESC 
       LIMIT ? OFFSET ?`
    );
    const transactions = getTransactions.all(...queryParams, limit, offset);

    res.json({
      transactions,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ message: 'Failed to fetch transactions' });
  }
});

// Create new transaction
router.post('/transactions', authenticateToken, [
  body('type').isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  body('category').notEmpty().withMessage('Category is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('transaction_date').isISO8601().withMessage('Valid transaction date is required'),
  body('description').notEmpty().withMessage('Description is required')
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      type,
      category,
      amount,
      description,
      client_id,
      project_id,
      invoice_id,
      transaction_date
    } = req.body;

    const insertTransaction = db.prepare(
      `INSERT INTO transactions (type, category, amount, description, client_id, project_id, 
                                invoice_id, transaction_date, created_by) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    
    const result = insertTransaction.run(
      type, category, amount, description, client_id, project_id, 
      invoice_id, transaction_date, req.user.id
    );

    // Get the created transaction with related data
    const getTransaction = db.prepare(
      `SELECT t.*, c.name as client_name, p.name as project_name, 
              i.invoice_number, u.full_name as created_by_name
       FROM transactions t 
       LEFT JOIN clients c ON t.client_id = c.id 
       LEFT JOIN projects p ON t.project_id = p.id 
       LEFT JOIN invoices i ON t.invoice_id = i.id 
       LEFT JOIN users u ON t.created_by = u.id 
       WHERE t.id = ?`
    );
    
    const newTransaction = getTransaction.get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Transaction created successfully',
      transaction: newTransaction
    });
  } catch (error) {
    console.error('Create transaction error:', error);
    res.status(500).json({ message: 'Failed to create transaction' });
  }
});

// Update transaction
router.put('/transactions/:id', authenticateToken, [
  body('type').optional().isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('transaction_date').optional().isISO8601().withMessage('Valid transaction date is required')
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const transactionId = req.params.id;
    const updateFields = [];
    const updateValues = [];

    // Build dynamic update query
    Object.keys(req.body).forEach(key => {
      if (['type', 'category', 'amount', 'description', 'client_id', 'project_id', 'transaction_date'].includes(key)) {
        updateFields.push(`${key} = ?`);
        updateValues.push(req.body[key]);
      }
    });

    if (updateFields.length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }

    updateFields.push('updated_at = datetime(\'now\')');
    updateValues.push(transactionId);

    const updateTransaction = db.prepare(
      `UPDATE transactions SET ${updateFields.join(', ')} WHERE id = ?`
    );
    
    const result = updateTransaction.run(...updateValues);

    if (result.changes === 0) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    res.json({ message: 'Transaction updated successfully' });
  } catch (error) {
    console.error('Update transaction error:', error);
    res.status(500).json({ message: 'Failed to update transaction' });
  }
});

// Delete transaction
router.delete('/transactions/:id', authenticateToken, (req, res) => {
  try {
    const transactionId = req.params.id;

    const deleteTransaction = db.prepare('DELETE FROM transactions WHERE id = ?');
    const result = deleteTransaction.run(transactionId);

    if (result.changes === 0) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    res.json({ message: 'Transaction deleted successfully' });
  } catch (error) {
    console.error('Delete transaction error:', error);
    res.status(500).json({ message: 'Failed to delete transaction' });
  }
});

// Get cashflow data
router.get('/cashflow', authenticateToken, (req, res) => {
  try {
    const period = req.query.period || 'monthly'; // monthly, quarterly, yearly
    const year = req.query.year || new Date().getFullYear();

    let dateFormat, groupBy;
    switch (period) {
      case 'yearly':
        dateFormat = '%Y';
        groupBy = 'strftime(\'%Y\', transaction_date)';
        break;
      case 'quarterly':
        dateFormat = '%Y-Q' || ((parseInt(strftime('%m', transaction_date)) - 1) / 3 + 1);
        groupBy = 'strftime(\'%Y\', transaction_date), ((strftime(\'%m\', transaction_date) - 1) / 3 + 1)';
        break;
      default: // monthly
        dateFormat = '%Y-%m';
        groupBy = 'strftime(\'%Y-%m\', transaction_date)';
    }

    const getCashflow = db.prepare(
      `SELECT 
        strftime('${dateFormat}', transaction_date) as period,
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense,
        (SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) - 
         SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END)) as net_flow
       FROM transactions 
       WHERE strftime('%Y', transaction_date) = ?
       GROUP BY ${groupBy}
       ORDER BY period`
    );
    
    const cashflow = getCashflow.all(year.toString());

    res.json({ cashflow });
  } catch (error) {
    console.error('Get cashflow error:', error);
    res.status(500).json({ message: 'Failed to fetch cashflow data' });
  }
});

// Get expense categories
router.get('/categories/expenses', authenticateToken, (req, res) => {
  try {
    const getCategories = db.prepare(
      `SELECT DISTINCT category FROM transactions WHERE type = 'expense' ORDER BY category`
    );
    const categories = getCategories.all();

    res.json({ categories: categories.map(c => c.category) });
  } catch (error) {
    console.error('Get expense categories error:', error);
    res.status(500).json({ message: 'Failed to fetch expense categories' });
  }
});

// Get income categories
router.get('/categories/income', authenticateToken, (req, res) => {
  try {
    const getCategories = db.prepare(
      `SELECT DISTINCT category FROM transactions WHERE type = 'income' ORDER BY category`
    );
    const categories = getCategories.all();

    res.json({ categories: categories.map(c => c.category) });
  } catch (error) {
    console.error('Get income categories error:', error);
    res.status(500).json({ message: 'Failed to fetch income categories' });
  }
});

// Get financial statistics
router.get('/stats', authenticateToken, (req, res) => {
  try {
    const period = req.query.period || 'month'; // month, quarter, year
    const year = req.query.year || new Date().getFullYear();
    const month = req.query.month || new Date().getMonth() + 1;

    let dateFilter = '';
    let params = [];

    switch (period) {
      case 'year':
        dateFilter = "WHERE strftime('%Y', transaction_date) = ?";
        params = [year.toString()];
        break;
      case 'quarter':
        const quarter = Math.ceil(month / 3);
        dateFilter = "WHERE strftime('%Y', transaction_date) = ? AND ((strftime('%m', transaction_date) - 1) / 3 + 1) = ?";
        params = [year.toString(), quarter.toString()];
        break;
      default: // month
        dateFilter = "WHERE strftime('%Y-%m', transaction_date) = ?";
        params = [`${year}-${month.toString().padStart(2, '0')}`];
    }

    // Get overall stats
    const getStats = db.prepare(
      `SELECT 
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expense,
        COUNT(CASE WHEN type = 'income' THEN 1 END) as income_count,
        COUNT(CASE WHEN type = 'expense' THEN 1 END) as expense_count
       FROM transactions ${dateFilter}`
    );
    const stats = getStats.get(...params);

    // Get top expense categories
    const getTopExpenses = db.prepare(
      `SELECT category, SUM(amount) as total_amount, COUNT(*) as count
       FROM transactions 
       WHERE type = 'expense' ${dateFilter.replace('WHERE', 'AND')}
       GROUP BY category 
       ORDER BY total_amount DESC 
       LIMIT 5`
    );
    const topExpenses = getTopExpenses.all(...params);

    // Get top income categories
    const getTopIncome = db.prepare(
      `SELECT category, SUM(amount) as total_amount, COUNT(*) as count
       FROM transactions 
       WHERE type = 'income' ${dateFilter.replace('WHERE', 'AND')}
       GROUP BY category 
       ORDER BY total_amount DESC 
       LIMIT 5`
    );
    const topIncome = getTopIncome.all(...params);

    const netIncome = (stats.total_income || 0) - (stats.total_expense || 0);

    res.json({
      overview: {
        total_income: stats.total_income || 0,
        total_expense: stats.total_expense || 0,
        net_income: netIncome,
        income_count: stats.income_count || 0,
        expense_count: stats.expense_count || 0
      },
      top_expenses: topExpenses,
      top_income: topIncome
    });
  } catch (error) {
    console.error('Get financial stats error:', error);
    res.status(500).json({ message: 'Failed to fetch financial statistics' });
  }
});

module.exports = router;