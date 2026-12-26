import sections from "../_data/sections.json" with { type: "json" };
export default {
  tags: ["post"],
  layout: "post.njk",
  permalink: (data) => {
    if (!sections.some((s) => s.slug === data.section)) throw new Error(`${data.page.inputPath}: unknown section "${data.section}"`);
    return `/blog/${data.section}/${data.page.fileSlug}/`;
  },
  eleventyComputed: { art: (data) => data.cover || `/art/${data.page.fileSlug}.svg` },
};
