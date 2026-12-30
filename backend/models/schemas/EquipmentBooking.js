const mongoose = require('mongoose');

const equipmentBookingSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    equipment_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Equipment',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    borrow_date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    expected_return_date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    actual_return_date: {
      type: String,
      default: null,
    },
    purpose: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    additional_description: {
      type: String,
      default: null,
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled', 'returned'],
      default: 'pending',
    },
    rejection_reason: {
      type: String,
      default: null,
      trim: true,
    },
    approved_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewed_at: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'equipment_bookings',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  }
);

equipmentBookingSchema.index({ user_id: 1, created_at: -1 });
equipmentBookingSchema.index({ equipment_id: 1, status: 1, borrow_date: 1, expected_return_date: 1 });
equipmentBookingSchema.index({ status: 1, borrow_date: 1, expected_return_date: 1 });
equipmentBookingSchema.index({ approved_by: 1 });

module.exports = mongoose.models.EquipmentBooking || mongoose.model('EquipmentBooking', equipmentBookingSchema);
