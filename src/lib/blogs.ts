import { randomUUID } from "crypto";
import { prisma } from "@/src/lib/db/prisma";

export type BlogStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  coverImageUrl: string | null;
  authorName: string | null;
  category: string | null;
  tags: string[];
  isFeatured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  status: BlogStatus;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type BlogInput = {
  title: string;
  slug: string;
  excerpt?: string | null;
  content: string;
  coverImageUrl?: string | null;
  authorName?: string | null;
  category?: string | null;
  tags?: string[];
  isFeatured?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  status: BlogStatus;
  publishedAt?: Date | null;
};

let ensured = false;

async function ensureBlogTable() {
  if (ensured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "BlogPost" (
      "id" TEXT PRIMARY KEY,
      "title" TEXT NOT NULL,
      "slug" TEXT NOT NULL UNIQUE,
      "excerpt" TEXT,
      "content" TEXT NOT NULL,
      "coverImageUrl" TEXT,
      "authorName" TEXT,
      "category" TEXT,
      "tags" TEXT,
      "isFeatured" BOOLEAN NOT NULL DEFAULT FALSE,
      "seoTitle" TEXT,
      "seoDescription" TEXT,
      "status" TEXT NOT NULL DEFAULT 'DRAFT',
      "publishedAt" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "BlogPost"
      ADD COLUMN IF NOT EXISTS "seoTitle" TEXT,
      ADD COLUMN IF NOT EXISTS "seoDescription" TEXT,
      ADD COLUMN IF NOT EXISTS "category" TEXT,
      ADD COLUMN IF NOT EXISTS "tags" TEXT,
      ADD COLUMN IF NOT EXISTS "isFeatured" BOOLEAN NOT NULL DEFAULT FALSE;
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "BlogPost_status_createdAt_idx"
    ON "BlogPost" ("status", "createdAt" DESC);
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "BlogPost_slug_idx"
    ON "BlogPost" ("slug");
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "BlogPost_featured_idx"
    ON "BlogPost" ("isFeatured", "publishedAt" DESC);
  `);
  ensured = true;
}

function splitTags(value: unknown): string[] {
  if (!value) return [];
  return String(value)
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function joinTags(value?: string[]): string | null {
  if (!value || value.length === 0) return null;
  return value.map((entry) => entry.trim()).filter(Boolean).join(", ");
}

function mapBlogRow(row: Record<string, unknown>): BlogPost {
  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    excerpt: row.excerpt == null ? null : String(row.excerpt),
    content: String(row.content ?? ""),
    coverImageUrl: row.coverImageUrl == null ? null : String(row.coverImageUrl),
    authorName: row.authorName == null ? null : String(row.authorName),
    category: row.category == null ? null : String(row.category),
    tags: splitTags(row.tags),
    isFeatured: Boolean(row.isFeatured),
    seoTitle: row.seoTitle == null ? null : String(row.seoTitle),
    seoDescription: row.seoDescription == null ? null : String(row.seoDescription),
    status: String(row.status ?? "DRAFT").toUpperCase() as BlogStatus,
    publishedAt: row.publishedAt == null ? null : new Date(String(row.publishedAt)),
    createdAt: new Date(String(row.createdAt)),
    updatedAt: new Date(String(row.updatedAt)),
  };
}

export async function listBlogs(options?: {
  includeContent?: boolean;
  status?: BlogStatus;
  q?: string;
  featuredOnly?: boolean;
}) {
  await ensureBlogTable();
  const includeContent = Boolean(options?.includeContent);
  const status = options?.status;
  const q = options?.q?.trim();
  const featuredOnly = options?.featuredOnly;

  const selectColumns = includeContent
    ? `"id","title","slug","excerpt","content","coverImageUrl","authorName","category","tags","isFeatured","seoTitle","seoDescription","status","publishedAt","createdAt","updatedAt"`
    : `"id","title","slug","excerpt","coverImageUrl","authorName","category","tags","isFeatured","seoTitle","seoDescription","status","publishedAt","createdAt","updatedAt"`;

  const filters: string[] = [];
  const values: unknown[] = [];

  if (status) {
    values.push(status);
    filters.push(`AND "status" = $${values.length}`);
  }

  if (q) {
    values.push(`%${q}%`);
    const idx = values.length;
    filters.push(
      `AND ("title" ILIKE $${idx} OR "slug" ILIKE $${idx} OR "excerpt" ILIKE $${idx})`,
    );
  }

  if (featuredOnly) {
    filters.push(`AND "isFeatured" = TRUE`);
  }

  const query = `
    SELECT ${selectColumns}
    FROM "BlogPost"
    WHERE 1 = 1
    ${filters.join("\n")}
    ORDER BY
      CASE WHEN "status" = 'PUBLISHED' THEN 0 ELSE 1 END,
      "publishedAt" DESC NULLS LAST,
      "createdAt" DESC;
  `;

  const rows = await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(query, ...values);

  return rows.map((row: Record<string, unknown>) => mapBlogRow(row));
}

export async function getBlogById(id: string) {
  await ensureBlogTable();
  const rows = await prisma.$queryRaw<Array<Record<string, unknown>>>`
    SELECT *
    FROM "BlogPost"
    WHERE "id" = ${id}
    LIMIT 1;
  `;
  return rows[0] ? mapBlogRow(rows[0]) : null;
}

export async function getBlogBySlug(slug: string, status?: BlogStatus) {
  await ensureBlogTable();
  const rows = status
    ? await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(
        `SELECT * FROM "BlogPost" WHERE "slug" = $1 AND "status" = $2 LIMIT 1;`,
        slug,
        status,
      )
    : await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(
        `SELECT * FROM "BlogPost" WHERE "slug" = $1 LIMIT 1;`,
        slug,
      );
  return rows[0] ? mapBlogRow(rows[0]) : null;
}

export async function createBlog(input: BlogInput) {
  await ensureBlogTable();
  const now = new Date();
  const id = randomUUID();
  const rows = await prisma.$queryRaw<Array<Record<string, unknown>>>`
    INSERT INTO "BlogPost" (
      "id",
      "title",
      "slug",
      "excerpt",
      "content",
      "coverImageUrl",
      "authorName",
      "category",
      "tags",
      "isFeatured",
      "seoTitle",
      "seoDescription",
      "status",
      "publishedAt",
      "createdAt",
      "updatedAt"
    )
    VALUES (
      ${id},
      ${input.title},
      ${input.slug},
      ${input.excerpt ?? null},
      ${input.content},
      ${input.coverImageUrl ?? null},
      ${input.authorName ?? null},
      ${input.category ?? null},
      ${joinTags(input.tags)},
      ${Boolean(input.isFeatured)},
      ${input.seoTitle ?? null},
      ${input.seoDescription ?? null},
      ${input.status},
      ${input.publishedAt ?? null},
      ${now},
      ${now}
    )
    RETURNING *;
  `;
  return mapBlogRow(rows[0]);
}

export async function updateBlog(
  id: string,
  input: Partial<BlogInput>,
) {
  await ensureBlogTable();
  const nextData = {
    title: input.title,
    slug: input.slug,
    excerpt: input.excerpt,
    content: input.content,
    coverImageUrl: input.coverImageUrl,
    authorName: input.authorName,
    category: input.category,
    tags: input.tags,
    isFeatured: input.isFeatured,
    seoTitle: input.seoTitle,
    seoDescription: input.seoDescription,
    status: input.status,
    publishedAt: input.publishedAt,
    updatedAt: new Date(),
  };

  const rows = await prisma.$queryRaw<Array<Record<string, unknown>>>`
    UPDATE "BlogPost"
    SET
      "title" = COALESCE(${nextData.title ?? null}, "title"),
      "slug" = COALESCE(${nextData.slug ?? null}, "slug"),
      "excerpt" = COALESCE(${nextData.excerpt ?? null}, "excerpt"),
      "content" = COALESCE(${nextData.content ?? null}, "content"),
      "coverImageUrl" = COALESCE(${nextData.coverImageUrl ?? null}, "coverImageUrl"),
      "authorName" = COALESCE(${nextData.authorName ?? null}, "authorName"),
      "category" = COALESCE(${nextData.category ?? null}, "category"),
      "tags" = COALESCE(${joinTags(nextData.tags) ?? null}, "tags"),
      "isFeatured" = COALESCE(${nextData.isFeatured ?? null}, "isFeatured"),
      "seoTitle" = COALESCE(${nextData.seoTitle ?? null}, "seoTitle"),
      "seoDescription" = COALESCE(${nextData.seoDescription ?? null}, "seoDescription"),
      "status" = COALESCE(${nextData.status ?? null}, "status"),
      "publishedAt" = COALESCE(${nextData.publishedAt ?? null}, "publishedAt"),
      "updatedAt" = ${nextData.updatedAt}
    WHERE "id" = ${id}
    RETURNING *;
  `;

  return rows[0] ? mapBlogRow(rows[0]) : null;
}

export async function deleteBlog(id: string) {
  await ensureBlogTable();
  await prisma.$executeRaw`
    DELETE FROM "BlogPost"
    WHERE "id" = ${id};
  `;
}
