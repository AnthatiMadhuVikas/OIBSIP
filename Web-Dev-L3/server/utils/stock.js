import Ingredient from '../models/Ingredient.js';
import User from '../models/User.js';
import { sendMail } from './mailer.js';

// Emails admins once per ingredient when stock drops below its threshold.
export async function checkLowStock() {
  const low = await Ingredient.find({
    alertSent: false,
    $expr: { $lt: ['$stock', '$threshold'] },
  });
  if (!low.length) return;

  const admins = await User.find({ role: 'admin' });
  const recipients = new Set(admins.map((a) => a.email));
  if (process.env.ADMIN_EMAIL) recipients.add(process.env.ADMIN_EMAIL);

  const rows = low
    .map((i) => `<li>${i.name} (${i.category}) - <b>${i.stock}</b> left (threshold ${i.threshold})</li>`)
    .join('');

  for (const to of recipients) {
    await sendMail({
      to,
      subject: 'Low stock alert - Pizza Palace',
      html: `<p>These ingredients are running low:</p><ul>${rows}</ul><p>Please restock from the admin dashboard.</p>`,
    }).catch((e) => console.error('Mail error', e.message));
  }
  await Ingredient.updateMany(
    { _id: { $in: low.map((i) => i._id) } },
    { alertSent: true }
  );
}
