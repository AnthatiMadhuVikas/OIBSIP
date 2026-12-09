import { Router } from 'express';
import Ingredient from '../models/Ingredient.js';
import Pizza from '../models/Pizza.js';

const router = Router();

router.get('/ingredients', async (_req, res, next) => {
  try {
    const items = await Ingredient.find().select('category name price stock').sort('category name');
    res.json(items);
  } catch (e) { next(e); }
});

router.get('/pizzas', async (_req, res, next) => {
  try {
    const pizzas = await Pizza.find().populate('ingredients', 'name stock');
    res.json(
      pizzas.map((p) => ({
        _id: p._id,
        name: p.name,
        description: p.description,
        emoji: p.emoji,
        price: p.price,
        isVeg: p.isVeg,
        ingredients: p.ingredients.map((i) => i.name),
        available: p.ingredients.every((i) => i.stock > 0),
      }))
    );
  } catch (e) { next(e); }
});

export default router;
