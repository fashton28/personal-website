import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { remark } from "remark";
import gfm from "remark-gfm";
import html from "remark-html";

const postsDirectory = path.join(process.cwd(), "posts");

export interface PostMeta {
  slug: string;
  title: string;
  date: string;
  summary?: string;
  image?: string;
  /** Path (relative to /public) of an icon shown above the post title, e.g. "/penn.png". */
  icon?: string;
  /** Rendered icon size in px (width & height). Defaults to 56 when omitted. */
  iconSize?: number;
}

export interface Post extends PostMeta {
  contentHtml: string;
}

export function getAllPostsMeta(): PostMeta[] {
  const fileNames = fs.readdirSync(postsDirectory).filter((f) => f.endsWith(".md"));

  const posts: PostMeta[] = fileNames.map((fileName) => {
    const slug = fileName.replace(/\.md$/, "");
    const fullPath = path.join(postsDirectory, fileName);
    const fileContents = fs.readFileSync(fullPath, "utf8");
    const { data } = matter(fileContents);

    return {
      slug,
      title: data.title,
      date: data.date,
      summary: data.summary,
      image: data.image,
      icon: data.icon,
      iconSize: data.iconSize,
    };
  });

  return posts.sort((a, b) => (a.date > b.date ? -1 : 1));
}

export function getAllPostSlugs(): string[] {
  return fs
    .readdirSync(postsDirectory)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(/\.md$/, ""));
}

/**
 * Swaps each `{{figure:name}}` line for `posts/figures/<slug>/<name>.html`. Markdown itself is sanitized, so this is how
 * a post gets inline SVG, video and controls. `PostFigures` makes them interactive.
 */
function insertFigures(contentHtml: string, slug: string): string {
  return contentHtml.replace(/<p>\{\{figure:([\w-]+)\}\}<\/p>/g, (_, name: string) =>
    fs.readFileSync(path.join(postsDirectory, "figures", slug, `${name}.html`), "utf8")
  );
}

export async function getPostBySlug(slug: string): Promise<Post> {
  const fullPath = path.join(postsDirectory, `${slug}.md`);
  const fileContents = fs.readFileSync(fullPath, "utf8");
  const { data, content } = matter(fileContents);

  const processed = await remark().use(gfm).use(html).process(content);
  const contentHtml = insertFigures(processed.toString(), slug);

  return {
    slug,
    title: data.title,
    date: data.date,
    summary: data.summary,
    image: data.image,
    icon: data.icon,
    iconSize: data.iconSize,
    contentHtml,
  };
}
