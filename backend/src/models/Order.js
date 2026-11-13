import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 1 },
    quantity: { type: Number, required: true, min: 1 },
    sweetness: { type: String, required: true }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, minlength: 2, trim: true },
    pickupNote: { type: String, default: 'Dine-in', trim: true },
    items: { type: [orderItemSchema], required: true },
    totalAmount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['pending', 'completed'], default: 'completed' }
  },
  { timestamps: true }
);

export const Order = mongoose.model('Order', orderSchema);
