import { Schema, model, models } from "mongoose";

const BlogPostSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, trim: true, unique: true, maxlength: 180 },
    category: { type: String, default: "", trim: true, maxlength: 80 },
    author: { type: String, default: "", trim: true, maxlength: 100 },
    excerpt: { type: String, default: "", trim: true, maxlength: 300 },
    content: { type: String, required: true, trim: true },
    coverImage: { type: String, default: "" },
    status: {
      type: String,
      enum: ["DRAFT", "PUBLISHED"],
      default: "DRAFT",
    },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const BlogPost = models.BlogPost || model("BlogPost", BlogPostSchema);

export default BlogPost;
