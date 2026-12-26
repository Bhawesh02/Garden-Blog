import { cover } from "./assets/js/covers.js";
export default class {
  data() {
    return {
      pagination: { data: "collections.guides", size: 1, alias: "post" },
      permalink: ({ post }) => `/art/${post.fileSlug}.svg`,
      eleventyExcludeFromCollections: true,
    };
  }
  render({ post, sections }) {
    const s = sections.find((x) => x.slug === post.data.section);
    return cover({ slug: post.fileSlug, stage: s.stage, ground: s.ground, shape: s.shape });
  }
}
