const mongoose = require('mongoose');

const laboratorySchema = new mongoose.Schema(
  {
    lab_name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    department: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      index: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
    },
    description: {
      type: String,
      default: null,
      trim: true,
    },
    image_url: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['available', 'maintenance', 'inactive'],
      default: 'available',
      index: true,
    },
  },
  {
    collection: 'laboratories',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  }
);

laboratorySchema.index({ lab_name: 1, location: 1 }, { unique: true });

module.exports = mongoose.models.Laboratory || mongoose.model('Laboratory', laboratorySchema);
