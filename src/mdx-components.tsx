import type { MDXComponents } from "mdx/types";

// Typography for lesson notes (MDX).
const components: MDXComponents = {
  h2: (props) => (
    <h2 className="mt-8 mb-3 text-xl font-semibold first:mt-0" {...props} />
  ),
  h3: (props) => <h3 className="mt-6 mb-2 text-lg font-semibold" {...props} />,
  p: (props) => <p className="my-3 leading-7" {...props} />,
  ul: (props) => <ul className="my-3 list-disc space-y-1.5 pl-6" {...props} />,
  ol: (props) => (
    <ol className="my-3 list-decimal space-y-1.5 pl-6" {...props} />
  ),
  strong: (props) => <strong className="font-semibold" {...props} />,
  blockquote: (props) => (
    <blockquote
      className="my-4 border-l-4 pl-4 text-muted-foreground"
      {...props}
    />
  ),
  table: (props) => (
    <table className="my-4 w-full border-collapse text-sm" {...props} />
  ),
  th: (props) => (
    <th className="border-b px-2 py-1.5 text-left font-semibold" {...props} />
  ),
  td: (props) => <td className="border-b px-2 py-1.5" {...props} />,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
