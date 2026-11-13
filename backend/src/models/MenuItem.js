import mongoose from 'mongoose';

const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, minlength: 3, trim: true },
    nameKey: { type: String, required: true },
    category: { type: String, required: true, enum: ['coffee', 'tea', 'bakery'] },
    price: { type: Number, required: true, min: 1 },
    description: { type: String, required: true, trim: true },
    badge: { type: String, default: 'Floral Pick' },
    inStock: { type: Boolean, default: true }
  },
  { timestamps: true }
);

menuItemSchema.index({ nameKey: 1 }, { unique: true });

export const MenuItem = mongoose.model('MenuItem', menuItemSchema);
