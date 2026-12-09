import mongoose from 'mongoose';

export const STATUSES = [
  'Order Received',
  'In the Kitchen',
  'Sent to Delivery',
  'Delivered',
];

const itemSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['ready', 'custom'], required: true },
    name: String,
    price: Number, // unit price, calculated on the server
    qty: Number,
    ingredients: [String], // names, for display
    ingredientIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient' }],
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: [itemSchema],
    total: Number,
    address: String,
    phone: String,
    status: { type: String, enum: STATUSES, default: STATUSES[0] },
    payment: {
      status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created' },
      razorpayOrderId: String,
      razorpayPaymentId: String,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Order', orderSchema);
