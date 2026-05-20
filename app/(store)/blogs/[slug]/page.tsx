import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBlogBySlug, listBlogs } from "@/src/lib/blogs";
import { SITE_NAME, absoluteUrl } from "@/src/lib/seo";

export const revalidate = 600; // Revalidate every 10 minutes for blog posts

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogBySlug(slug, "PUBLISHED");
  if (!post) {
    return { title: "Blog not found" };
  }

  const title = post.seoTitle || post.title;
  const description =
    post.seoDescription ||
    post.excerpt ||
    "Read the full story on GlowinKart for design tips and product inspiration.";

  return {
    title: `${title} | GlowinKart Blog`,
    description,
    alternates: {
      canonical: `/blogs/${post.slug}`,
    },
    openGraph: post.coverImageUrl
      ? {
          title,
          description,
          images: [{ url: post.coverImageUrl }],
        }
      : {
          title,
          description,
        },
  };
}

export default async function BlogDetailPage({ params }: Props) {
  const { slug } = await params;
  const post = await getBlogBySlug(slug, "PUBLISHED");
  if (!post) {
    notFound();
  }

  const otherPosts = await listBlogs({ includeContent: false, status: "PUBLISHED" });
  const related = otherPosts.filter((item: typeof post) => item.slug !== post.slug).slice(0, 3);
  const postUrl = absoluteUrl(`/blogs/${post.slug}`);
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: "Blog", item: absoluteUrl("/blogs") },
      { "@type": "ListItem", position: 3, name: post.title, item: postUrl },
    ],
  };
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description:
      post.seoDescription ||
      post.excerpt ||
      "Read the full story on GlowinKart for design tips and product inspiration.",
    image: post.coverImageUrl ? [post.coverImageUrl] : undefined,
    datePublished: post.publishedAt ? post.publishedAt.toISOString() : undefined,
    dateModified: post.updatedAt.toISOString(),
    author: {
      "@type": "Person",
      name: post.authorName || `${SITE_NAME} Team`,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/glowinkart-logo.webp"),
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": postUrl,
    },
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-zinc-500">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-[var(--brand-pink)]">
              Home
            </Link>
          </li>
          <li>/</li>
          <li>
            <Link href="/blogs" className="hover:text-[var(--brand-pink)]">
              Blog
            </Link>
          </li>
          <li>/</li>
          <li className="text-zinc-300">{post.title}</li>
        </ol>
      </nav>
      <article className="space-y-6">
        <header className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-zinc-500">GlowinKart Blog</p>
          <h1 className="text-4xl font-semibold tracking-tight text-zinc-900">{post.title}</h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-500">
            <span>{post.authorName || "GlowinKart Team"}</span>
            <span>•</span>
            <span>{post.publishedAt ? post.publishedAt.toLocaleDateString("en-CA") : "Draft"}</span>
            {post.category && (
              <>
                <span>•</span>
                <span className="font-medium text-zinc-700">{post.category}</span>
              </>
            )}
          </div>
          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 text-xs text-zinc-500">
              {post.tags.map((tag) => (
                <span key={`${post.id}-${tag}`} className="rounded-full border border-zinc-200 px-2 py-0.5">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </header>

        {post.coverImageUrl && (
          <div className="aspect-[16/9] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.coverImageUrl} alt={post.title} className="h-full w-full object-cover" />
          </div>
        )}

        {post.excerpt && (
          <p className="rounded-xl border border-zinc-200 bg-zinc-50 px-5 py-4 text-lg text-zinc-700">
            {post.excerpt}
          </p>
        )}

        <div
          className="blog-content space-y-4 text-base leading-relaxed text-zinc-700"
          dangerouslySetInnerHTML={{ __html: post.content }}
        />
      </article>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl font-semibold text-zinc-900">More from the blog</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item: typeof post) => (
              <a key={item.id} href={`/blogs/${item.slug}`} className="group rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-zinc-500">{item.publishedAt ? item.publishedAt.toLocaleDateString("en-CA") : "Draft"}</p>
                <p className="mt-2 text-lg font-semibold text-zinc-900 group-hover:underline">{item.title}</p>
                <p className="mt-2 text-sm text-zinc-600">
                  {item.excerpt || "Read the full story for tips and inspiration."}
                </p>
              </a>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
