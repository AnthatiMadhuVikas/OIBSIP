import { Router } from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import Order from '../models/Order.js';
import Ingredient from '../models/Ingredient.js';
import Pizza from '../models/Pizza.js';
import { protect } from '../middleware/auth.js';
import { httpError } from '../utils/httpError.js';
import { sendMail } from '../utils/mailer.js';
import { checkLowStock } from '../utils/stock.js';

const router = Router();

const razorpay =
  process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
    ? new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      })
    : null;

// Prices and stock are always calculated on the server, never trusted from the browser.
async function buildOrderItems(rawItems) {
  if (!Array.isArray(rawItems) || !rawItems.length) throw httpError(400, 'Your cart is empty');

  const [ings, pizzas] = await Promise.all([Ingredient.find(), Pizza.find()]);
  const ingMap = new Map(ings.map((i) => [String(i._id), i]));
  const pizzaMap = new Map(pizzas.map((p) => [String(p._id), p]));
  const need = new Map();
  const use = (id, qty) => need.set(id, (need.get(id) || 0) + qty);
  const items = [];
  let total = 0;

  for (const r of rawItems) {
    const qty = Math.max(1, Math.min(10, parseInt(r.qty, 10) || 1));

    if (r.type === 'ready') {
      const p = pizzaMap.get(String(r.pizzaId));
      if (!p) throw httpError(400, 'A pizza in your cart is no longer on the menu');
      p.ingredients.forEach((id) => use(String(id), qty));
      items.push({
        type: 'ready',
        name: p.name,
        price: p.price,
        qty,
        ingredients: p.ingredients.map((id) => ingMap.get(String(id))?.name).filter(Boolean),
        ingredientIds: p.ingredients,
      });
      total += p.price * qty;
    } else if (r.type === 'custom') {
      const toppings = [...new Set((r.toppings || []).map(String))];
      const base = ingMap.get(String(r.base));
      const sauce = ingMap.get(String(r.sauce));
      const cheese = ingMap.get(String(r.cheese));
      const tops = toppings.map((id) => ingMap.get(id));
      if (base?.category !== 'base' || sauce?.category !== 'sauce' || cheese?.category !== 'cheese') {
        throw httpError(400, 'Pick a base, a sauce and a cheese');
      }
      if (tops.some((t) => !t || !['veggie', 'meat'].includes(t.category))) {
        throw httpError(400, 'Invalid topping selected');
      }
      const chosen = [base, sauce, cheese, ...tops];
      const price = chosen.reduce((s, i) => s + i.price, 0);
      chosen.forEach((i) => use(String(i._id), qty));
      items.push({
        type: 'custom',
        name: 'Custom pizza',
        price,
        qty,
        ingredients: chosen.map((i) => i.name),
        ingredientIds: chosen.map((i) => i._id),
      });
      total += price * qty;
    } else {
      throw httpError(400, 'Unknown item type');
    }
  }

  for (const [id, n] of need) {
    const ing = ingMap.get(id);
    if (!ing || ing.stock < n) {
      throw httpError(409, `Sorry, ${ing?.name || 'an ingredient'} is out of stock`);
    }
  }
  return { items, total };
}

// Step 1: validate cart, create our order and a Razorpay order
router.post('/checkout', protect, async (req, res, next) => {
  try {
    const { items: raw, address, phone } = req.body;
    if (!address || address.trim().length < 5) throw httpError(400, 'Enter a delivery address');
    if (!/^\d{10}$/.test(phone || '')) throw httpError(400, 'Enter a 10-digit phone number');

    const { items, total } = await buildOrderItems(raw);
    const order = await Order.create({
      user: req.user._id,
      items,
      total,
      address: address.trim(),
      phone,
    });

    if (razorpay) {
      const rzp = await razorpay.orders.create({
        amount: Math.round(total * 100),
        currency: 'INR',
        receipt: String(order._id),
      });
      order.payment.razorpayOrderId = rzp.id;
      await order.save();
      return res.json({
        mock: false,
        orderId: order._id,
        razorpayOrderId: rzp.id,
        amount: rzp.amount,
        currency: rzp.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
      });
    }
    order.payment.razorpayOrderId = `mock_${order._id}`;
    await order.save();
    res.json({ mock: true, orderId: order._id, amount: Math.round(total * 100) });
  } catch (e) { next(e); }
});

// Step 2: verify the payment signature, then deduct stock and send emails
router.post('/verify', protect, async (req, res, next) => {
  try {
    const { orderId, razorpay_payment_id, razorpay_signature } = req.body;
    const order = await Order.findOne({ _id: orderId, user: req.user._id });
    if (!order) throw httpError(404, 'Order not found');
    if (order.payment.status === 'paid') return res.json(order);

    if (razorpay) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${order.payment.razorpayOrderId}|${razorpay_payment_id}`)
        .digest('hex');
      if (expected !== razorpay_signature) {
        order.payment.status = 'failed';
        await order.save();
        throw httpError(400, 'Payment could not be verified');
      }
      order.payment.razorpayPaymentId = razorpay_payment_id;
    } else {
      order.payment.razorpayPaymentId = 'mock_payment';
    }
    order.payment.status = 'paid';
    await order.save();

    // Inventory update
    const used = new Map();
    for (const item of order.items) {
      for (const id of item.ingredientIds) {
        used.set(String(id), (used.get(String(id)) || 0) + item.qty);
      }
    }
    await Ingredient.bulkWrite(
      [...used].map(([id, n]) => ({
        updateOne: { filter: { _id: id }, update: { $inc: { stock: -n } } },
      }))
    );
    await checkLowStock();

    sendMail({
      to: req.user.email,
      subject: `Order confirmed - #${String(order._id).slice(-6).toUpperCase()}`,
      html: `<p>Thanks ${req.user.name}! We received your order of Rs. ${order.total}. Track it live under "My orders".</p>`,
    }).catch((e) => console.error('Mail error', e.message));

    res.json(order);
  } catch (e) { next(e); }
});

// My orders (paid only)
router.get('/mine', protect, async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id, 'payment.status': 'paid' }).sort('-createdAt');
    res.json(orders);
  } catch (e) { next(e); }
});

export default router;
