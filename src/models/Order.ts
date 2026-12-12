
import mongoose, { Schema, models, model } from "mongoose";

const OrderItemSchema = new Schema(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: false,
    },
    name: {
      type: String,
      required: true,
    },
    sku: {
      type: String,
      default: "",
    },
    image: {
      type: String,
      default: "",
    },
    variant: {
      type: String,
      default: "",
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    unitCost: {
      type: Number,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    variantSku: {
      type: String,
      default: "",
    },
    total: {
      type: Number,
      required: true,
      min: 0,
    },
    discount: { type: Number, min: 0, default: 0 },
    cgstRate: { type: Number, min: 0, max: 100, default: 0 },
    sgstRate: { type: Number, min: 0, max: 100, default: 0 },
  },
  { _id: false }
);

const OrderSchema = new Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customerUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    razorpayOrderId: { type: String, default: "", index: true },
    razorpayPaymentId: { type: String, default: "" },

    channel: {
      type: String,
      enum: ["Website", "Amazon", "Flipkart", "Meesho"],
      required: true,
      index: true,
    },

    warehouse: {
      type: String,
      default: "",
      trim: true,
    },

    stockAllocations: [
      {
        productId: {
          type: Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        variantSku: {
          type: String,
          default: "",
        },
        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
      },
    ],

    inventoryStatus: {
      type: String,
      enum: ["not_tracked", "reserved", "deducted", "released"],
      default: "not_tracked",
    },

    // External marketplace order ID
    externalOrderId: {
      type: String,
      default: undefined,
      trim: true,
    },

    customer: {
      name: {
        type: String,
        required: true,
      },
      phone: {
        type: String,
        default: "",
      },
      email: {
        type: String,
        default: "",
      },
      address: {
        type: String,
        default: "",
      },
      pincode: {
        type: String,
        default: "",
      },
      billingAddress: { type: String, default: "" },
      shippingAddress: { type: String, default: "" },
    },

    items: {
      type: [OrderItemSchema],
      default: [],
    },

    subtotal: {
      type: Number,
      default: 0,
      min: 0,
    },

    shipping: {
      type: Number,
      default: 0,
      min: 0,
    },

    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    appliedOfferCode: { type: String, default: "" },

    totalAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    status: {
      type: String,
      enum: [
        "Pending",
        "Processing",
        "Shipped",
        "Delivered",
        "Cancelled",
      ],
      default: "Pending",
      index: true,
    },

    paymentMethod: {
      type: String,
      default: "Cash on Delivery (COD)",
    },

    paymentStatus: {
      type: String,
      default: "Pending Payment",
    },

    shippingMethod: {
      type: String,
      default: "Standard Delivery (3-5 days)",
    },

    trackingNumber: {
      type: String,
      default: "",
    },

    placedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },

    statusHistory: [
      {
        status: String,
        note: String,
        at: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true }
);

// Unique external order ID per channel.
// Orders without an external ID are excluded.
OrderSchema.index(
  {
    channel: 1,
    externalOrderId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      externalOrderId: {
        $type: "string",
      },
    },
  }
);

const Order =
  models.Order || model("Order", OrderSchema);

export default Order;
