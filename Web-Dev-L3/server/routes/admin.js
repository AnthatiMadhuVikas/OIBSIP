import { Router } from 'express';
import Order, { STATUSES } from '../models/Order.js';
import Ingredient, { CATEGORIES } from '../models/Ingredient.js';
import User from '../models/User.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { httpError } from '../utils/httpError.js';
import { sendMail } from '../utils/mailer.js';
import { checkLowStock } from '../utils/stock.js';

const router = Router();
router.use(protect, adminOnly);

router.get('/stats', async (_req, res, next) => {
  try {
    const paid = { 'payment.status': 'paid' };
    const [orders, revenue, users, low] = await Promise.all([
      Order.countDocuments(paid),
      Order.aggregate([{ $match: paid }, { $group: { _id: null, sum: { $sum: '$total' } } }]),
      User.countDocuments({ role: 'user' }),
      Ingredient.find({ $expr: { $lt: ['$stock', '$threshold'] } }).select('name stock threshold'),
    ]);
    res.json({ orders, revenue: revenue[0]?.sum || 0, users, lowStock: low });
  } catch (e) { next(e); }
});

router.get('/orders', async (_req, res, next) => {
  try {
    const orders = await Order.find({ 'payment.status': 'paid' })
      .populate('user', 'name email')
      .sort('-createdAt');
    res.json(orders);
  } catch (e) { next(e); }
});

router.patch('/orders/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!STATUSES.includes(status)) throw httpError(400, 'Invalid status');
    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true }).populate('user', 'name email');
    if (!order) throw httpError(404, 'Order not found');
    sendMail({
      to: order.user.email,
      subject: `Your pizza order: ${status}`,
      html: `<p>Hi ${order.user.name}, your order #${String(order._id).slice(-6).toUpperCase()} is now <b>${status}</b>.</p>`,
    }).catch((e) => console.error('Mail error', e.message));
    res.json(order);
  } catch (e) { next(e); }
});

router.get('/inventory', async (_req, res, next) => {
  try {
    res.json(await Ingredient.find().sort('category name'));
  } catch (e) { next(e); }
});

router.post('/inventory', async (req, res, next) => {
  try {
    const { category, name, price, stock, threshold } = req.body;
    if (!CATEGORIES.includes(category) || !name) throw httpError(400, 'Category and name are required');
    const item = await Ingredient.create({ category, name, price, stock, threshold });
    res.status(201).json(item);
  } catch (e) { next(e); }
});

router.put('/inventory/:id', async (req, res, next) => {
  try {
    const item = await Ingredient.findById(req.params.id);
    if (!item) throw httpError(404, 'Ingredient not found');
    for (const k of ['name', 'price', 'stock', 'threshold']) {
      if (req.body[k] !== undefined) item[k] = req.body[k];
    }
    if (item.stock >= item.threshold) item.alertSent = false; // re-arm the alert after restock
    await item.save();
    await checkLowStock();
    res.json(item);
  } catch (e) { next(e); }
});

router.delete('/inventory/:id', async (req, res, next) => {
  try {
    await Ingredient.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (e) { next(e); }
});

export default router;
