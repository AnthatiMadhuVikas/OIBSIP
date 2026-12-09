import mongoose from 'mongoose';

const pizzaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: String,
    emoji: { type: String, default: '🍕' },
    price: { type: Number, required: true },
    isVeg: { type: Boolean, default: true },
    ingredients: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient' }],
  },
  { timestamps: true }
);

export default mongoose.model('Pizza', pizzaSchema);
