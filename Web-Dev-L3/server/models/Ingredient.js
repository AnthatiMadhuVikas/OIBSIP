import mongoose from 'mongoose';

export const CATEGORIES = ['base', 'sauce', 'cheese', 'veggie', 'meat'];

const ingredientSchema = new mongoose.Schema(
  {
    category: { type: String, enum: CATEGORIES, required: true },
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 100 },
    threshold: { type: Number, default: 20 },
    alertSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('Ingredient', ingredientSchema);
