import { StudentFeeLedger, Payment, Student, User, FeeTemplate, College, ParentLink } from '../models/index.js';

const STAFF_ROLES = ['admin', 'super_admin', 'accounts'];

// Student id the logged-in user is allowed to access (own record, or linked child for parents)
const resolveOwnStudentId = async (user) => {
  if (user.role === 'student') {
    const s = await Student.findOne({ where: { userId: user.id } });
    return s ? s.id : null;
  }
  if (user.role === 'parent') {
    const link = await ParentLink.findOne({ where: { parentUserId: user.id } });
    return link ? link.studentId : null;
  }
  return null;
};

export const getStudentLedger = async (req, res) => {
  try {
    let studentId = null;

    if (STAFF_ROLES.includes(req.user.role)) {
      studentId = req.query.studentId || null;
    } else {
      studentId = await resolveOwnStudentId(req.user);
      // A non-staff user may only view their own (or linked child's) ledger
      if (!studentId || (req.query.studentId && String(req.query.studentId) !== String(studentId))) {
        return res.json({ success: true, ledger: null });
      }
    }

    const ledger = await StudentFeeLedger.findOne({
      where: studentId ? { studentId } : {},
      include: [
        { model: FeeTemplate, as: 'template' },
        { model: Payment, as: 'payments' },
        { 
          model: Student, 
          as: 'student', 
          include: [
            { model: User, as: 'user', attributes: ['fullName', 'email', 'phone'] },
            { model: College, as: 'college', attributes: ['name', 'logoUrl'] }
          ]
        }
      ]
    });

    return res.json({ success: true, ledger });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Error fetching fee ledger', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const payFee = async (req, res) => {
  try {
    const { ledgerId, amount, paymentMethod = 'UPI' } = req.body;
    const ledger = await StudentFeeLedger.findByPk(ledgerId);
    if (!ledger) {
      return res.status(404).json({ success: false, message: 'Fee ledger not found' });
    }

    if (!STAFF_ROLES.includes(req.user.role)) {
      const ownId = await resolveOwnStudentId(req.user);
      if (!ownId || String(ownId) !== String(ledger.studentId)) {
        return res.status(403).json({ success: false, message: 'You can only pay your own fee ledger' });
      }
    }

    const payAmount = parseFloat(amount);
    if (!Number.isFinite(payAmount) || payAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Amount must be a positive number' });
    }
    if (payAmount > parseFloat(ledger.balanceDue ?? ledger.totalAmount)) {
      return res.status(400).json({ success: false, message: 'Amount exceeds balance due' });
    }
    const txnId = 'PAY_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const receiptNum = 'RCPT-' + Math.floor(100000 + Math.random() * 900000);

    const payment = await Payment.create({
      studentId: ledger.studentId,
      ledgerId: ledger.id,
      transactionId: txnId,
      paymentGateway: 'Razorpay / UPI Gateway',
      amount: payAmount,
      paymentMethod,
      status: 'Success',
      receiptNumber: receiptNum
    });

    const newPaid = parseFloat(ledger.paidAmount || 0) + payAmount;
    const newBalance = Math.max(0, parseFloat(ledger.totalAmount) - newPaid);

    ledger.paidAmount = newPaid;
    ledger.balanceDue = newBalance;
    ledger.status = newBalance === 0 ? 'Paid' : 'Partial';
    await ledger.save();

    return res.json({
      success: true,
      message: 'Payment completed successfully!',
      payment,
      updatedLedger: ledger
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Payment processing failed', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const getAccountsSummary = async (req, res) => {
  try {
    const ledgers = await StudentFeeLedger.findAll({
      include: [
        { 
          model: Student, 
          as: 'student', 
          include: [
            { model: User, as: 'user', attributes: ['fullName', 'phone', 'email'] },
            { model: College, as: 'college', attributes: ['id', 'name'] }
          ]
        },
        { model: Payment, as: 'payments' }
      ]
    });

    let totalReceivable = 0;
    let totalCollected = 0;
    let totalDues = 0;

    ledgers.forEach(l => {
      totalReceivable += parseFloat(l.totalAmount || 0);
      totalCollected += parseFloat(l.paidAmount || 0);
      totalDues += parseFloat(l.balanceDue || 0);
    });

    return res.json({
      success: true,
      metrics: {
        totalReceivable,
        totalCollected,
        totalDues,
        collectionRate: totalReceivable > 0 ? Math.round((totalCollected / totalReceivable) * 100) : 0
      },
      ledgers
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
