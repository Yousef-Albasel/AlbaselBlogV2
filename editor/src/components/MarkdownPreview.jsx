import { memo, useMemo, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import SyntaxHighlighter from "react-syntax-highlighter/dist/esm/prism-async-light";
import oneDark from "react-syntax-highlighter/dist/esm/styles/prism/one-dark";
import oneLight from "react-syntax-highlighter/dist/esm/styles/prism/one-light";
import remarkGfm from 'remark-gfm';
import { remarkPlugins, rehypePlugins, markdownBody } from '../utils/markdown';
import 'katex/dist/katex.min.css';
import ShaderPreview from "./ShaderPreview";

const CodeBlock = memo(({ language, value, isDarkMode }) => (
  <div className="relative w-full overflow-hidden my-3">
    <SyntaxHighlighter
      style={isDarkMode ? oneDark : oneLight}
      language={language || "text"}
      PreTag="div"
      className="rounded-lg font-mono text-sm"
      customStyle={{ 
        margin: 0, 
        padding: '1rem', 
        overflowX: 'auto', 
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box'
      }}
      wrapLongLines={false}
    >
      {value}
    </SyntaxHighlighter>
  </div>
));

const createComponents = (isDarkMode) => ({
  pre({ children }) {
    const child = Array.isArray(children) ? children[0] : children;
    const props = child?.props;
    if (!props) return <pre>{children}</pre>;
    const language = /language-([\w-]+)/.exec(props.className || '')?.[1];
    const value = String(props.children || '').replace(/\n$/, '');
    if (language === 'glsl-canvas') return <ShaderPreview shaderSource={value} isDarkMode={isDarkMode} />;
    return <CodeBlock language={language} value={value} isDarkMode={isDarkMode} />;
  },
  code({ children, className }) {
    return <code className={className || 'px-1 py-0.5 rounded font-mono bg-gray-500/10'}>{children}</code>;
  },
  h1: ({ children }) => <h1 className={`text-2xl font-bold mt-4 mb-2 break-words ${isDarkMode ? "text-gray-100" : "text-gray-900"}`}>{children}</h1>,
  h2: ({ children }) => <h2 className={`text-xl font-semibold mt-4 mb-2 break-words ${isDarkMode ? "text-gray-100" : "text-gray-900"}`}>{children}</h2>,
  h3: ({ children }) => <h3 className={`text-lg font-semibold mt-4 mb-2 break-words ${isDarkMode ? "text-gray-100" : "text-gray-900"}`}>{children}</h3>,
  p: ({ children }) => <p className={`mb-2 break-words ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>{children}</p>,
  a: ({ children, href }) => <a href={href} className={`break-words ${isDarkMode ? "text-blue-400 hover:text-blue-300" : "text-blue-600 hover:text-blue-800"} hover:underline`}>{children}</a>,
  ul: ({ children }) => <ul className={`list-disc pl-6 my-2 space-y-1 break-words ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>{children}</ul>,
  ol: ({ children }) => <ol className={`list-decimal pl-6 my-2 space-y-1 break-words ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed break-words">{children}</li>,
  img: ({ src, alt }) => {
    return (
      <img
        src={src}
        alt={alt}
        className="max-w-full h-auto my-2 rounded block"
      />
    );
  },
});

export default memo(function PreviewPane({ markdown, isDarkMode, cursorPercent = 0, isAtBottom = false }) {
  const content = useMemo(() => markdownBody(markdown), [markdown]);
  const components = useMemo(() => createComponents(isDarkMode), [isDarkMode]);

  const containerRef = useRef(null);
  const lastPercent = useRef(0);

  // Sync scroll with cursor position when typing
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    
    const maxScroll = container.scrollHeight - container.clientHeight;
    if (maxScroll <= 0) return;
    
    // If at the bottom, always scroll to absolute bottom
    if (isAtBottom) {
      container.scrollTop = container.scrollHeight;
      return;
    }
    
    // Only scroll if percent changed meaningfully
    if (Math.abs(cursorPercent - lastPercent.current) < 0.01) return;
    lastPercent.current = cursorPercent;
    
    // Calculate position and center it in the viewport
    const contentPosition = cursorPercent * container.scrollHeight;
    const halfViewport = container.clientHeight / 2;
    const targetScroll = Math.max(0, Math.min(maxScroll, contentPosition - halfViewport)) + 20;
    
    container.scrollTop = targetScroll;
  }, [cursorPercent, isAtBottom, content]);

  return (
    <div
      ref={containerRef}
      className={`h-full overflow-y-auto overflow-x-hidden p-4 prose max-w-none ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
      style={{ 
        wordWrap: 'break-word', 
        overflowWrap: 'break-word', 
        boxSizing: 'border-box',
        minWidth: 0
      }}
    >
      <div style={{ maxWidth: '100%', overflow: 'hidden' }}>
        <ReactMarkdown components={components} remarkPlugins={[remarkGfm, ...remarkPlugins]} rehypePlugins={rehypePlugins}>{content}</ReactMarkdown>
      </div>
    </div>
  );
});


