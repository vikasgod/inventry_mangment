import { model, models, Schema } from "mongoose";

const ProductReviewSchema = new Schema(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    customerUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    customerName: { type: String, required: true, trim: true, maxlength: 100 },
    customerUsername: { type: String, required: true, trim: true, maxlength: 32 },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    rating: { type: Number, required: true, min: 1, max: 5 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    images: {
      type: [
        {
          url: { type: String, required: true },
          publicId: { type: String, required: true },
        },
      ],
      default: [],
    },
    verifiedPurchase: { type: Boolean, default: true },
  },
  { timestamps: true },
);

ProductReviewSchema.index(
  { productId: 1, customerUserId: 1, orderId: 1 },
  { unique: true },
);
ProductReviewSchema.index({ productId: 1, createdAt: -1 });

const ProductReview = models.ProductReview || model("ProductReview", ProductReviewSchema);

export default ProductReview;
