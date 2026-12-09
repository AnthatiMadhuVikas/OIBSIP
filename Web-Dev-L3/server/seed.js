import 'dotenv/config';
import connectDB from './config/db.js';
import User from './models/User.js';
import Ingredient from './models/Ingredient.js';
import Pizza from './models/Pizza.js';
import Order from './models/Order.js';

const data = {
  base: [['Classic Hand-Tossed', 120], ['Thin Crust', 110], ['Cheese Burst', 160], ['Whole Wheat', 130], ['Multigrain', 140]],
  sauce: [['Tomato Basil', 30], ['Spicy Arrabbiata', 35], ['Creamy White', 40], ['Smoky BBQ', 40], ['Pesto', 45]],
  cheese: [['Mozzarella', 50], ['Cheddar', 45], ['Parmesan', 55], ['Vegan Cheese', 60], ['Feta', 55]],
  veggie: [['Onion', 20], ['Capsicum', 25], ['Mushroom', 35], ['Black Olives', 30], ['Sweet Corn', 25], ['Tomato', 20], ['Jalapeno', 25], ['Paneer', 50]],
  meat: [['Chicken Tikka', 70], ['Pepperoni', 75], ['Chicken Sausage', 65]],
};

await connectDB();
await Promise.all([User.deleteMany({}), Ingredient.deleteMany({}), Pizza.deleteMany({}), Order.deleteMany({})]);

await User.create([
  { name: 'Admin', email: 'admin@pizza.com', password: 'admin123', role: 'admin', isVerified: true },
  { name: 'Test User', email: 'user@pizza.com', password: 'user123', role: 'user', isVerified: true },
]);

const docs = [];
for (const [category, list] of Object.entries(data)) {
  for (const [name, price] of list) {
    // Feta starts low on purpose so the low-stock alert is easy to demo.
    docs.push({ category, name, price, stock: name === 'Feta' ? 21 : 100, threshold: 20 });
  }
}
const created = await Ingredient.insertMany(docs);
const id = (n) => created.find((i) => i.name === n)._id;
const ids = (...names) => names.map(id);

await Pizza.insertMany([
  { name: 'Margherita', emoji: '🍅', description: 'Tomato, mozzarella and a lot of basil.', price: 249, isVeg: true, ingredients: ids('Classic Hand-Tossed', 'Tomato Basil', 'Mozzarella', 'Tomato') },
  { name: 'Farmhouse', emoji: '🌽', description: 'Garden vegetables on a hand-tossed base.', price: 349, isVeg: true, ingredients: ids('Classic Hand-Tossed', 'Tomato Basil', 'Mozzarella', 'Onion', 'Capsicum', 'Mushroom', 'Sweet Corn') },
  { name: 'Paneer Tikka', emoji: '🧀', description: 'Spicy sauce, paneer and crunchy peppers.', price: 369, isVeg: true, ingredients: ids('Thin Crust', 'Spicy Arrabbiata', 'Cheddar', 'Paneer', 'Onion', 'Capsicum') },
  { name: 'Cheese Burst Supreme', emoji: '🫒', description: 'Molten cheese in the crust, olives and jalapeno on top.', price: 399, isVeg: true, ingredients: ids('Cheese Burst', 'Creamy White', 'Mozzarella', 'Black Olives', 'Jalapeno') },
  { name: 'Pepperoni Feast', emoji: '🍖', description: 'Double pepperoni with smoky BBQ sauce.', price: 429, isVeg: false, ingredients: ids('Classic Hand-Tossed', 'Smoky BBQ', 'Mozzarella', 'Pepperoni') },
  { name: 'Chicken Tikka', emoji: '🍗', description: 'Chicken tikka, onion and capsicum on thin crust.', price: 449, isVeg: false, ingredients: ids('Thin Crust', 'Spicy Arrabbiata', 'Cheddar', 'Chicken Tikka', 'Onion', 'Capsicum') },
]);

console.log('Seeded.\nAdmin: admin@pizza.com / admin123\nUser:  user@pizza.com / user123');
process.exit(0);
