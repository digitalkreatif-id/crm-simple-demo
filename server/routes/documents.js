const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { body, validationResult } = require('express-validator');
const { db } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/signatures');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'signature-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|svg/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed for signatures'));
    }
  }
});

// Get all documents with pagination and filters
router.get('/', authenticateToken, (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';
    const type = req.query.type || '';
    const status = req.query.status || '';
    const client_id = req.query.client_id || '';
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    let queryParams = [];

    if (search) {
      whereClause += ' AND d.title LIKE ?';
      queryParams.push(`%${search}%`);
    }

    if (type) {
      whereClause += ' AND d.type = ?';
      queryParams.push(type);
    }

    if (status) {
      whereClause += ' AND d.status = ?';
      queryParams.push(status);
    }

    if (client_id) {
      whereClause += ' AND d.client_id = ?';
      queryParams.push(client_id);
    }

    // Get total count
    const getCount = db.prepare(
      `SELECT COUNT(*) as total FROM documents d ${whereClause}`
    );
    const countResult = getCount.get(...queryParams);
    const total = countResult.total;

    // Get documents with related data
    const getDocuments = db.prepare(
      `SELECT d.*, c.name as client_name, p.name as project_name, u.full_name as created_by_name
       FROM documents d 
       LEFT JOIN clients c ON d.client_id = c.id 
       LEFT JOIN projects p ON d.project_id = p.id 
       LEFT JOIN users u ON d.created_by = u.id 
       ${whereClause} 
       ORDER BY d.created_at DESC 
       LIMIT ? OFFSET ?`
    );
    const documents = getDocuments.all(...queryParams, limit, offset);

    res.json({
      documents,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ message: 'Failed to fetch documents' });
  }
});

// Get single document
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const documentId = req.params.id;

    const getDocument = db.prepare(
      `SELECT d.*, c.name as client_name, c.email as client_email,
              p.name as project_name, u.full_name as created_by_name
       FROM documents d 
       LEFT JOIN clients c ON d.client_id = c.id 
       LEFT JOIN projects p ON d.project_id = p.id 
       LEFT JOIN users u ON d.created_by = u.id 
       WHERE d.id = ?`
    );
    const document = getDocument.get(documentId);

    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    res.json({ document });
  } catch (error) {
    console.error('Get document error:', error);
    res.status(500).json({ message: 'Failed to fetch document' });
  }
});

// Create new document
router.post('/', authenticateToken, [
  body('title').notEmpty().withMessage('Document title is required'),
  body('type').isIn(['contract', 'proposal', 'agreement', 'other']).withMessage('Invalid document type'),
  body('content').notEmpty().withMessage('Document content is required')
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      title,
      content,
      type,
      client_id,
      project_id,
      status = 'draft'
    } = req.body;

    const insertDocument = db.prepare(
      `INSERT INTO documents (title, content, type, client_id, project_id, status, created_by) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const result = insertDocument.run(title, content, type, client_id, project_id, status, req.user.id);

    // Get the created document with details
    const getDocument = db.prepare(
      `SELECT d.*, c.name as client_name, p.name as project_name, u.full_name as created_by_name
       FROM documents d 
       LEFT JOIN clients c ON d.client_id = c.id 
       LEFT JOIN projects p ON d.project_id = p.id 
       LEFT JOIN users u ON d.created_by = u.id 
       WHERE d.id = ?`
    );
    const newDocument = getDocument.get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Document created successfully',
      document: newDocument
    });
  } catch (error) {
    console.error('Create document error:', error);
    res.status(500).json({ message: 'Failed to create document' });
  }
});

// Update document
router.put('/:id', authenticateToken, [
  body('title').optional().notEmpty().withMessage('Document title cannot be empty'),
  body('type').optional().isIn(['contract', 'proposal', 'agreement', 'other']).withMessage('Invalid document type'),
  body('status').optional().isIn(['draft', 'sent', 'signed', 'archived']).withMessage('Invalid document status')
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const documentId = req.params.id;
    const updateFields = [];
    const updateValues = [];

    // Build dynamic update query
    Object.keys(req.body).forEach(key => {
      if (['title', 'content', 'type', 'client_id', 'project_id', 'status'].includes(key)) {
        updateFields.push(`${key} = ?`);
        updateValues.push(req.body[key]);
      }
    });

    if (updateFields.length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }

    updateFields.push('updated_at = datetime(\'now\')');
    updateValues.push(documentId);

    const updateDocument = db.prepare(
      `UPDATE documents SET ${updateFields.join(', ')} WHERE id = ?`
    );
    const result = updateDocument.run(...updateValues);

    if (result.changes === 0) {
      return res.status(404).json({ message: 'Document not found' });
    }

    res.json({ message: 'Document updated successfully' });
  } catch (error) {
    console.error('Update document error:', error);
    res.status(500).json({ message: 'Failed to update document' });
  }
});

// Add signature to document
router.post('/:id/signature', authenticateToken, upload.single('signature'), (req, res) => {
  try {
    const documentId = req.params.id;
    const { signer_name, signer_email } = req.body;

    if (!req.file) {
      return res.status(400).json({ message: 'Signature file is required' });
    }

    const signaturePath = `/uploads/signatures/${req.file.filename}`;

    // Check if document exists
    const getDocument = db.prepare('SELECT id FROM documents WHERE id = ?');
    const document = getDocument.get(documentId);

    if (!document) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ message: 'Document not found' });
    }

    // Update document with signature
    const updateDocument = db.prepare(
      `UPDATE documents SET 
       signature_path = ?, 
       signer_name = ?, 
       signer_email = ?, 
       signed_at = datetime('now'), 
       status = 'signed',
       updated_at = datetime('now')
       WHERE id = ?`
    );
    updateDocument.run(signaturePath, signer_name, signer_email, documentId);

    res.json({
      message: 'Signature added successfully',
      signature_path: signaturePath
    });
  } catch (error) {
    console.error('Add signature error:', error);
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ message: 'Failed to add signature' });
  }
});

// Delete document
router.delete('/:id', authenticateToken, (req, res) => {
  try {
    const documentId = req.params.id;

    // Get document to check signature file
    const getDocument = db.prepare('SELECT signature_path FROM documents WHERE id = ?');
    const document = getDocument.get(documentId);

    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    // Delete signature file if exists
    if (document.signature_path) {
      const filePath = path.join(__dirname, '..', document.signature_path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    // Delete document
    const deleteDocument = db.prepare('DELETE FROM documents WHERE id = ?');
    deleteDocument.run(documentId);

    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ message: 'Failed to delete document' });
  }
});

// Get document templates
router.get('/templates/list', authenticateToken, (req, res) => {
  try {
    const templates = [
      {
        id: 'contract_template',
        name: 'Service Contract Template',
        type: 'contract',
        description: 'Standard service agreement template',
        content: `
# SERVICE AGREEMENT

**Agreement Date:** [DATE]
**Client:** [CLIENT_NAME]
**Service Provider:** [COMPANY_NAME]

## 1. SERVICES
The Service Provider agrees to provide the following services:
- [SERVICE_DESCRIPTION]

## 2. PAYMENT TERMS
- Total Amount: $[AMOUNT]
- Payment Schedule: [PAYMENT_SCHEDULE]
- Payment Method: [PAYMENT_METHOD]

## 3. TIMELINE
- Start Date: [START_DATE]
- Completion Date: [END_DATE]

## 4. TERMS AND CONDITIONS
[TERMS_AND_CONDITIONS]

## 5. SIGNATURES

**Client Signature:** _________________________
Name: [CLIENT_NAME]
Date: [DATE]

**Service Provider Signature:** _________________________
Name: [PROVIDER_NAME]
Date: [DATE]
        `
      },
      {
        id: 'proposal_template',
        name: 'Project Proposal Template',
        type: 'proposal',
        description: 'Standard project proposal template',
        content: `
# PROJECT PROPOSAL

**Proposal Date:** [DATE]
**Client:** [CLIENT_NAME]
**Project:** [PROJECT_NAME]

## EXECUTIVE SUMMARY
[EXECUTIVE_SUMMARY]

## PROJECT SCOPE
[PROJECT_SCOPE]

## DELIVERABLES
- [DELIVERABLE_1]
- [DELIVERABLE_2]
- [DELIVERABLE_3]

## TIMELINE
| Phase | Description | Duration |
|-------|-------------|----------|
| Phase 1 | [PHASE_1_DESC] | [DURATION] |
| Phase 2 | [PHASE_2_DESC] | [DURATION] |
| Phase 3 | [PHASE_3_DESC] | [DURATION] |

## INVESTMENT
| Item | Cost |
|------|------|
| [ITEM_1] | $[COST_1] |
| [ITEM_2] | $[COST_2] |
| **Total** | **$[TOTAL_COST]** |

## TERMS
- Payment Terms: [PAYMENT_TERMS]
- Validity: [VALIDITY_PERIOD]

## NEXT STEPS
[NEXT_STEPS]

---
**Prepared by:** [PREPARER_NAME]
**Contact:** [CONTACT_INFO]
        `
      },
      {
        id: 'agreement_template',
        name: 'Non-Disclosure Agreement',
        type: 'agreement',
        description: 'Standard NDA template',
        content: `
# NON-DISCLOSURE AGREEMENT

**Effective Date:** [DATE]
**Disclosing Party:** [COMPANY_NAME]
**Receiving Party:** [CLIENT_NAME]

## 1. DEFINITION OF CONFIDENTIAL INFORMATION
For purposes of this Agreement, "Confidential Information" shall include all information or material that has or could have commercial value or other utility in the business in which Disclosing Party is engaged.

## 2. EXCLUSIONS FROM CONFIDENTIAL INFORMATION
Receiving Party's obligations under this Agreement do not extend to information that is:
- publicly known at the time of disclosure
- discovered or created by the Receiving Party before disclosure
- learned by the Receiving Party through legitimate means other than from the Disclosing Party

## 3. OBLIGATIONS OF RECEIVING PARTY
Receiving Party agrees to:
- Hold and maintain the Confidential Information in strict confidence
- Not disclose the Confidential Information to third parties
- Not use the Confidential Information for any purpose except evaluation

## 4. TIME PERIODS
This Agreement shall remain in effect for [DURATION] years from the Effective Date.

## 5. SIGNATURES

**Disclosing Party:**
Signature: _________________________
Name: [COMPANY_REP_NAME]
Title: [TITLE]
Date: [DATE]

**Receiving Party:**
Signature: _________________________
Name: [CLIENT_NAME]
Title: [CLIENT_TITLE]
Date: [DATE]
        `
      }
    ];

    res.json({ templates });
  } catch (error) {
    console.error('Get templates error:', error);
    res.status(500).json({ message: 'Failed to fetch templates' });
  }
});

// Get document statistics
router.get('/stats/overview', authenticateToken, (req, res) => {
  try {
    // Get document counts by status
    const getStats = db.prepare(
      `SELECT 
        COUNT(*) as total_documents,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft_count,
        SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent_count,
        SUM(CASE WHEN status = 'signed' THEN 1 ELSE 0 END) as signed_count,
        SUM(CASE WHEN status = 'archived' THEN 1 ELSE 0 END) as archived_count
       FROM documents`
    );
    const stats = getStats.get();

    res.json({
      overview: {
        total_documents: stats.total_documents || 0,
        draft_count: stats.draft_count || 0,
        sent_count: stats.sent_count || 0,
        signed_count: stats.signed_count || 0,
        archived_count: stats.archived_count || 0
      }
    });
  } catch (error) {
    console.error('Get document stats error:', error);
    res.status(500).json({ message: 'Failed to fetch document statistics' });
  }
});

module.exports = router;