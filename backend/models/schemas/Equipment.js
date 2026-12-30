const mongoose = require('mongoose');

const equipmentSchema = new mongoose.Schema(
  {
    equipment_name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
      index: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      index: true,
    },
    description: {
      type: String,
      default: null,
      trim: true,
    },
    total_quantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    condition: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'needs_repair'],
      default: 'good',
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    status: {
      type: String,
      enum: ['available', 'unavailable', 'inactive'],
      default: 'available',
      index: true,
    },
  },
  {
    collection: 'equipment',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  }
);

module.exports = mongoose.models.Equipment || mongoose.model('Equipment', equipmentSchema);
