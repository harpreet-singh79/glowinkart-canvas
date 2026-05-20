import type { Metadata } from "next";
import Link from "next/link";
import { listBlogs } from "@/src/lib/blogs";
import { SITE_NAME, SITE_TAGLINE, absoluteUrl } from "@/src/lib/seo";

export const revalidate = 600; // Revalidate every 10 minutes for blogs

export const metadata: Metadata = {
  title: `Blog | ${SITE_NAME}`,
  description: "Design tips, product stories, and inspiration for canvas and neon decor.",
  alternates: {
    canonical: "/blogs",
  },
};

export default async function BlogsPage() {
  const items = await listBlogs({ includeContent: false, status: "PUBLISHED" });
  const featured = items.filter((post: (typeof items)[number]) => post.isFeatured).slice(0, 3);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-zinc-500">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-[var(--brand-pink)]">
              Home
            </Link>
          </li>
          <li>/</li>
          <li className="text-zinc-300">Blog</li>
        </ol>
      </nav>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Blog",
            name: `${SITE_NAME} Blog`,
            description: SITE_TAGLINE,
            url: absoluteUrl("/blogs"),
            blogPost: items.map((post: (typeof items)[number]) => ({
              "@type": "BlogPosting",
              headline: post.title,
              url: absoluteUrl(`/blogs/${post.slug}`),
              datePublished: post.publishedAt ? post.publishedAt.toISOString() : undefined,
              image: post.coverImageUrl ? [post.coverImageUrl] : undefined,
            })),
          }),
        }}
      />
      <div className="rounded-3xl border border-zinc-800/70 bg-gradient-to-br from-[#0b0b12] via-[#140b1a] to-[#0c0b16] p-8 text-zinc-100">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-zinc-400">GlowinKart Journal</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Stories, Guides, and Design Ideas</h1>
        <p className="mt-3 max-w-2xl text-sm text-zinc-300">
          Explore customer spotlights, creative tips, and behind-the-scenes production notes from our studio.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-zinc-300 p-8 text-center text-zinc-500">
          No blogs published yet.
        </div>
      ) : (
        <>
          {featured.length > 0 && (
            <section className="mt-8 rounded-2xl border border-zinc-800/20 bg-gradient-to-r from-[#0d0e14] via-[#130c1b] to-[#0d0e14] p-6 text-zinc-100">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-semibold">Featured Stories</h2>
                <span className="text-xs uppercase tracking-[0.2em] text-zinc-400">Editor Picks</span>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {featured.map((post: (typeof featured)[number]) => (
                  <Link
                    key={post.id}
                    href={`/blogs/${post.slug}`}
                    className="group rounded-xl border border-white/10 bg-white/5 p-4 transition hover:-translate-y-1 hover:bg-white/10"
                  >
                    <p className="text-xs text-zinc-300">{post.category || "Featured"}</p>
                    <p className="mt-2 text-lg font-semibold text-white group-hover:underline">{post.title}</p>
                    <p className="mt-2 text-sm text-zinc-300">
                      {post.excerpt || "Read the full story for design tips and inspiration."}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {items.map((post: (typeof items)[number]) => (
            <article key={post.id} className="group overflow-hidden rounded-2xl border border-zinc-800/30 bg-white shadow-sm">
              <Link href={`/blogs/${post.slug}`} className="block">
                <div className="aspect-[4/3] overflow-hidden bg-zinc-100">
                  {post.coverImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.coverImageUrl}
                      alt={post.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-zinc-500">
                      No cover image
                    </div>
                  )}
                </div>
              </Link>
              <div className="space-y-3 p-5">
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span>{post.authorName || "GlowinKart Team"}</span>
                  <span>{post.publishedAt ? post.publishedAt.toLocaleDateString("en-CA") : "Draft"}</span>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] uppercase tracking-wide text-zinc-400">
                  {post.category && <span className="rounded-full border border-zinc-200 px-2 py-0.5">{post.category}</span>}
                  {post.tags.slice(0, 2).map((tag: string) => (
                    <span key={`${post.id}-${tag}`} className="rounded-full border border-zinc-200 px-2 py-0.5">
                      {tag}
                    </span>
                  ))}
                </div>
                <Link href={`/blogs/${post.slug}`} className="block text-xl font-semibold leading-snug text-zinc-900">
                  {post.title}
                </Link>
                  <p className="text-sm text-zinc-600">
                    {post.excerpt || "Read the full story for tips, product highlights, and inspiration."}
                  </p>
                  <div className="text-sm font-semibold text-zinc-900">
                    Read article
                  </div>
                </div>
            </article>
          ))}
          </div>
        </>
      )}
    </main>
  );
}
