/**
 * Expense Ledger Service with Net Summary & Debt Splitting
 */

const ExpenseModel = require('./expense.model');
const GroupModel = require('../groups/group.model');
const { calculateExpenseSummary, roundToTwo } = require('../../utils/calculation.util');
const { isValidAmount, sanitizeText } = require('../../utils/validation.util');
const { ROLES, EXPENSE_SPLIT_TYPE } = require('../../config/constants');
const { isAdminRole } = require('../../config/constants');

async function addExpense({ groupId, title, amount, category, paidByUserId, splitType = 'EQUAL', participantUserIds = [], customSplits = [], date, notes, receiptAttachment = null, actorName }) {
  const cleanTitle = sanitizeText(title);
  if (!cleanTitle) {
    throw new Error('Expense description/title is required.');
  }

  const numAmount = roundToTwo(amount);
  if (!isValidAmount(amount) || numAmount <= 0) {
    throw new Error('Please enter a valid positive expense amount.');
  }

  const members = await GroupModel.findMembersByGroup(groupId);

  let splits = [];
  if (['EXACT', 'PERCENT', 'SHARES'].includes(splitType) && customSplits.length > 0) {
    // Validate custom splits total matches amount
    let sum = 0;
    splits = customSplits.map(s => {
      const splitAmt = roundToTwo(s.amount);
      sum = roundToTwo(sum + splitAmt);
      return { userId: Number(s.userId), amount: splitAmt };
    });

    if (Math.abs(sum - numAmount) > 0.05) {
      throw new Error(`Custom split amounts (₱${sum.toFixed(2)}) must equal total expense amount (₱${numAmount.toFixed(2)}).`);
    }
  } else {
    // Equal split among participants (or all members if none selected)
    let participants = participantUserIds.length > 0
      ? participantUserIds.map(Number)
      : members.map(m => m.user_id);

    // Remove duplicates
    participants = [...new Set(participants)];
    const count = participants.length || 1;
    const perPerson = roundToTwo(numAmount / count);
    const remainder = roundToTwo(numAmount - roundToTwo(perPerson * count));

    splits = participants.map((uid, idx) => ({
      userId: uid,
      amount: idx === participants.length - 1 ? roundToTwo(perPerson + remainder) : perPerson
    }));
  }

  const expenseId = await ExpenseModel.create({
    groupId,
    title: cleanTitle,
    amount: numAmount,
    category: sanitizeText(category) || 'General',
    paidByUserId: Number(paidByUserId),
    splitType,
    date,
    notes: sanitizeText(notes),
    receiptAttachment: receiptAttachment || null,
    splits
  });

  await GroupModel.logActivity({
    groupId,
    userId: paidByUserId,
    actionType: 'EXPENSE_LOGGED',
    description: `${actorName || 'A member'} logged expense: "${cleanTitle}" (₱${numAmount.toFixed(2)}).`
  });

  return await ExpenseModel.findById(expenseId);
}

async function getGroupExpenses(groupId) {
  return await ExpenseModel.findByGroup(groupId);
}

async function getExpenseSummary(groupId) {
  const expenses = await ExpenseModel.findByGroup(groupId);
  const members = await GroupModel.findMembersByGroup(groupId);
  return calculateExpenseSummary(expenses, members);
}

async function deleteExpense({ expenseId, groupId, userId, userRole }) {
  const exp = await ExpenseModel.findById(expenseId);
  if (!exp || exp.group_id !== Number(groupId)) {
    throw new Error('Expense not found in this workspace.');
  }

  if (exp.paid_by_user_id !== userId && !isAdminRole(userRole)) {
    throw new Error('Only the member who paid or a workspace Leader can delete this expense.');
  }

  await ExpenseModel.delete(expenseId);
  return { success: true };
}

async function recordSettlement({ groupId, fromUserId, toUserId, amount, notes, receiptAttachment = null, actorName }) {
  if (!fromUserId || !toUserId) {
    throw new Error('Both payer and recipient are required for a settlement.');
  }
  if (Number(fromUserId) === Number(toUserId)) {
    throw new Error('Cannot record a settlement payment to yourself.');
  }
  const numAmount = roundToTwo(amount);
  if (!isValidAmount(amount) || numAmount <= 0) {
    throw new Error('Please enter a valid positive settlement amount.');
  }

  const members = await GroupModel.findMembersByGroup(groupId);
  const fromMember = members.find(m => Number(m.user_id) === fromUserId);
  const toMember = members.find(m => Number(m.user_id) === toUserId);

  const fromName = fromMember ? fromMember.full_name : `Member #${fromUserId}`;
  const toName = toMember ? toMember.full_name : `Member #${toUserId}`;

  return await addExpense({
    groupId,
    title: `Settlement: ${fromName} → ${toName}`,
    amount: numAmount,
    category: 'Settlement',
    paidByUserId: fromUserId,
    splitType: EXPENSE_SPLIT_TYPE.EXACT,
    customSplits: [{ userId: toUserId, amount: numAmount }],
    date: new Date().toISOString().split('T')[0],
    notes: notes || 'Settlement payment recorded in GroupSpace',
    receiptAttachment: receiptAttachment || null,
    actorName: actorName || fromName
  });
}

module.exports = {
  addExpense,
  getGroupExpenses,
  getExpenseSummary,
  deleteExpense,
  recordSettlement
};
