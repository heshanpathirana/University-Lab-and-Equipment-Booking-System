const mongoose = require('mongoose');

const labBookingSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lab_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Laboratory',
      required: true,
    },
    booking_date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    start_time: {
      type: String,
      required: true,
    },
    end_time: {
      type: String,
      required: true,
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
      enum: ['pending', 'approved', 'rejected', 'cancelled'],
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
    collection: 'lab_bookings',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  }
);

labBookingSchema.index({ user_id: 1, created_at: -1 });
labBookingSchema.index({ lab_id: 1, booking_date: 1, status: 1, start_time: 1, end_time: 1 });
labBookingSchema.index({ status: 1, booking_date: 1 });
labBookingSchema.index({ approved_by: 1 });

module.exports = mongoose.models.LabBooking || mongoose.model('LabBooking', labBookingSchema);
