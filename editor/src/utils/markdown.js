import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// Keep partially typed/invalid frontmatter from crashing the live preview.
export const markdownBody = source => (source || '').replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');

function mathCodeBlocks() {
  return tree => {
    function visit(node) {
      if (node.type === 'code' && ['latex', 'tex'].includes(node.lang)) node.lang = 'math';
      node.children?.forEach(visit);
    }
    visit(tree);
  };
}

export const remarkPlugins = [remarkMath, mathCodeBlocks];
export const rehypePlugins = [[rehypeKatex, { trust: false, strict: 'ignore' }]];
