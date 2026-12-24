import mongoose from 'mongoose';

export function isValidImageUrl(value) {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, minlength: 3, trim: true },
    nameKey: { type: String, required: true },
    category: { type: String, required: true, enum: ['coffee', 'tea', 'bakery'] },
    price: { type: Number, required: true, min: 1 },
    description: { type: String, required: true, trim: true },
    image: {
      type: String,
      default: '',
      trim: true,
      validate: {
        validator: isValidImageUrl,
        message: 'Image URL must start with http:// or https://'
      }
    },
    badge: { type: String, default: 'Floral Pick', trim: true },
    inStock: { type: Boolean, default: true }
  },
  { timestamps: true }
);

menuItemSchema.index({ nameKey: 1 }, { unique: true });

export const MenuItem = mongoose.model('MenuItem', menuItemSchema);