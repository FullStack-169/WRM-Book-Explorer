import mongoose from 'mongoose';

export const ALLOWED_SWEETNESS = ['0%', '25%', '50%', '100%'];
export const ALLOWED_PICKUP_NOTES = ['Dine-in', 'Takeaway', 'Delivery'];
export const ALLOWED_ORDER_STATUSES = ['pending', 'completed', 'cancelled'];

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 1 },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be an integer'
      }
    },
    sweetness: { type: String, required: true, enum: ALLOWED_SWEETNESS }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, minlength: 2, trim: true },
    pickupNote: {
      type: String,
      default: 'Dine-in',
      enum: ALLOWED_PICKUP_NOTES,
      trim: true
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: list => Array.isArray(list) && list.length > 0,
        message: 'Order must contain at least one item'
      }
    },
    totalAmount: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ALLOWED_ORDER_STATUSES,
      default: 'pending'
    }
  },
  { timestamps: true }
);

export const Order = mongoose.model('Order', orderSchema);