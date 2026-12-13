import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import BlogPost from "@/models/BlogPost";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalizeSlug(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function GET() {
  const authorization = await authorizeRequest("blogs");
  if (authorization) return authorization;

  try {
    await connectDB();
    const posts = await BlogPost.find()
      .select("title slug category author excerpt coverImage status createdAt")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return NextResponse.json({ success: true, posts });
  } catch (error) {
    console.error("GET blog posts error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load blog posts." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authorization = await authorizeRequest("blogs");
  if (authorization) return authorization;

  try {
    await connectDB();
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid blog post data." },
        { status: 400 }
      );
    }

    const stringFields = ["title", "slug", "category", "author", "excerpt", "content", "coverImage"];
    if (
      stringFields.some(
        (field) => body[field] !== undefined && typeof body[field] !== "string"
      )
    ) {
      return NextResponse.json(
        { success: false, message: "Blog post fields must be text." },
        { status: 400 }
      );
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const slug = normalizeSlug(
      typeof body.slug === "string" && body.slug.trim()
        ? body.slug
        : title
    );
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const author = typeof body.author === "string" ? body.author.trim() : "";
    const excerpt = typeof body.excerpt === "string" ? body.excerpt.trim() : "";
    const coverImage =
      typeof body.coverImage === "string" ? body.coverImage.trim() : "";
    const status = body.status === undefined ? "DRAFT" : body.status;

    if (!title || !slug || !content) {
      return NextResponse.json(
        { success: false, message: "Title, URL slug, and content are required." },
        { status: 400 }
      );
    }

    if (
      title.length > 160 ||
      slug.length > 180 ||
      category.length > 80 ||
      author.length > 100 ||
      excerpt.length > 300
    ) {
      return NextResponse.json(
        { success: false, message: "One or more fields exceed the allowed length." },
        { status: 400 }
      );
    }

    if (coverImage && !coverImage.startsWith("https://")) {
      return NextResponse.json(
        { success: false, message: "Cover image must be a valid HTTPS URL." },
        { status: 400 }
      );
    }

    if (status !== "DRAFT" && status !== "PUBLISHED") {
      return NextResponse.json(
        { success: false, message: "Invalid publication status." },
        { status: 400 }
      );
    }

    const post = await BlogPost.create({
      title,
      slug,
      category,
      author,
      excerpt,
      content,
      coverImage,
      status,
      publishedAt: status === "PUBLISHED" ? new Date() : null,
    });

    return NextResponse.json(
      {
        success: true,
        message:
          status === "PUBLISHED"
            ? "Blog post published successfully."
            : "Blog draft saved successfully.",
        post,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST blog post error:", error);
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return NextResponse.json(
        { success: false, message: "This URL slug is already in use." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to create blog post." },
      { status: 500 }
    );
  }
}
