import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { highlight } from './highlight';

const components: Components = {
  code({ className, children }) {
    const lang = /language-([\w+-]+)/.exec(className ?? '')?.[1];
    const text = String(children).replace(/\n$/, '');
    const html = highlight(text, lang);
    if (html) return <code className={className} dangerouslySetInnerHTML={{ __html: html }} />;
    return <code className={className}>{children}</code>;
  },
};

export function Markdown({ children, className = '' }: { children: string; className?: string }) {
  return (
    <div className={`prose-content ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}

/** Inline Markdown for short texts such as options (no paragraph margins). */
export function InlineMarkdown({ children }: { children: string }) {
  return (
    <span className="prose-content [&_p]:my-0 [&_p]:inline">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
        allowedElements={['p', 'code', 'strong', 'em', 'pre']}
        unwrapDisallowed
      >
        {children}
      </ReactMarkdown>
    </span>
  );
}
