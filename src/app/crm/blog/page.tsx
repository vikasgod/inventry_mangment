"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  BookOpen,
  CheckCircle2,
  Clock3,
  FileText,
  ImagePlus,
  LoaderCircle,
  Send,
} from "lucide-react";

type BlogPost = {
  _id: string;
  title: string;
  slug: string;
  category: string;
  author: string;
  excerpt: string;
  coverImage: string;
  status: "DRAFT" | "PUBLISHED";
  createdAt: string;
};

type BlogForm = {
  title: string;
  slug: string;
  category: string;
  author: string;
  excerpt: string;
  content: string;
  coverImage: string;
  status: "DRAFT" | "PUBLISHED";
};

const emptyForm: BlogForm = {
  title: "",
  slug: "",
  category: "",
  author: "",
  excerpt: "",
  content: "",
  coverImage: "",
  status: "DRAFT",
};

function createSlug(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
}

export default function BlogPage() {
  const [form, setForm] = useState<BlogForm>(emptyForm);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [slugEdited, setSlugEdited] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPosts() {
      try {
        const response = await fetch("/api/blogs", { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || "Unable to load blog posts.");
        }
        if (active) setPosts(result.posts);
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load blog posts."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPosts();
    return () => {
      active = false;
    };
  }, []);

  async function createPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/blogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Unable to create blog post.");
      }

      setPosts((current) => [result.post, ...current]);
      setForm(emptyForm);
      setSlugEdited(false);
      setMessage(result.message || "Blog post created successfully.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to create blog post."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex items-center gap-3">
        <div className="rounded-2xl bg-blue-100 p-3 text-blue-700">
          <BookOpen size={23} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Create a blog post</h1>
          <p className="mt-1 text-sm text-slate-500">
            Write and save news, guides, and updates for your store.
          </p>
        </div>
      </header>

      {message && (
        <p
          role="status"
          className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {message}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="mb-6 flex items-center gap-2 text-lg font-semibold text-slate-900">
          <FileText size={19} /> Blog details
        </h2>

        <form onSubmit={createPost} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Blog title
              <input
                required
                maxLength={160}
                value={form.title}
                onChange={(event) => {
                  const title = event.target.value;
                  setForm((current) => ({
                    ...current,
                    title,
                    slug: slugEdited ? current.slug : createSlug(title),
                  }));
                }}
                placeholder="Enter a clear, engaging title"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
              />
            </label>

            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              URL slug
              <input
                required
                maxLength={180}
                value={form.slug}
                onChange={(event) => {
                  setSlugEdited(true);
                  setForm((current) => ({
                    ...current,
                    slug: createSlug(event.target.value),
                  }));
                }}
                placeholder="blog-post-url"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
              />
              <span className="mt-1 block text-xs font-normal text-slate-500">
                Generated from the title; you can edit it.
              </span>
            </label>

            <label className="text-sm font-medium text-slate-700">
              Category
              <input
                maxLength={80}
                value={form.category}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    category: event.target.value,
                  }))
                }
                placeholder="e.g. Product guides"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Author
              <input
                maxLength={100}
                value={form.author}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    author: event.target.value,
                  }))
                }
                placeholder="Author name"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
              />
            </label>

            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Cover image URL
              <span className="relative mt-2 block">
                <ImagePlus
                  size={17}
                  className="absolute left-3 top-3 text-slate-400"
                />
                <input
                  type="url"
                  value={form.coverImage}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      coverImage: event.target.value,
                    }))
                  }
                  placeholder="https://example.com/image.jpg"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 outline-none focus:border-blue-500"
                />
              </span>
            </label>

            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Short summary
              <textarea
                maxLength={300}
                rows={3}
                value={form.excerpt}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    excerpt: event.target.value,
                  }))
                }
                placeholder="A short introduction shown in blog previews"
                className="mt-2 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
              />
              <span className="mt-1 block text-right text-xs font-normal text-slate-500">
                {form.excerpt.length}/300
              </span>
            </label>

            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Blog content
              <textarea
                required
                rows={12}
                value={form.content}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    content: event.target.value,
                  }))
                }
                placeholder="Write your blog post here..."
                className="mt-2 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Publication status
              <select
                value={form.status}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    status: event.target.value as BlogForm["status"],
                  }))
                }
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-blue-500"
              >
                <option value="DRAFT">Save as draft</option>
                <option value="PUBLISHED">Publish</option>
              </select>
            </label>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : form.status === "PUBLISHED" ? (
                <Send size={17} />
              ) : (
                <FileText size={17} />
              )}
              {saving
                ? "Saving..."
                : form.status === "PUBLISHED"
                  ? "Publish post"
                  : "Save draft"}
            </button>
          </div>
        </form>
      </section>

      <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h2 className="font-semibold text-slate-900">Recent blog posts</h2>
        </div>
        {loading ? (
          <p className="px-6 py-8 text-sm text-slate-500">Loading blog posts...</p>
        ) : posts.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <BookOpen className="mx-auto text-slate-300" size={32} />
            <p className="mt-3 font-semibold text-slate-800">No blog posts yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Create your first post using the form above.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {posts.map((post) => (
              <article
                key={post._id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6"
              >
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-slate-900">
                    {post.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {[post.category, post.author, post.slug]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      post.status === "PUBLISHED"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {post.status === "PUBLISHED" ? (
                      <CheckCircle2 size={14} />
                    ) : (
                      <Clock3 size={14} />
                    )}
                    {post.status === "PUBLISHED" ? "Published" : "Draft"}
                  </span>
                  <time className="text-xs text-slate-500">
                    {new Date(post.createdAt).toLocaleDateString("en-IN")}
                  </time>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
