import { model, models, Schema } from "mongoose";

const DeliveryEstimateSchema = new Schema(
  {
    pincode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: /^\d{6}$/,
    },
    days: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
    },
  },
  { timestamps: true }
);

const DeliveryEstimate =
  models.DeliveryEstimate || model("DeliveryEstimate", DeliveryEstimateSchema);

export default DeliveryEstimate;
