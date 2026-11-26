import Prism from 'prismjs';
import 'prismjs/components/prism-clike';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-markup';
import 'prismjs/components/prism-markup-templating';
import 'prismjs/components/prism-php';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-json';

const ALIASES: Record<string, string> = {
  html: 'markup',
  xml: 'markup',
  sh: 'bash',
  shell: 'bash',
  js: 'javascript',
  ts: 'typescript',
  'c++': 'cpp',
};

/** Returns highlighted HTML (Prism escapes the input), or null for unknown languages. */
export function highlight(code: string, lang: string | undefined): string | null {
  if (!lang) return null;
  const name = ALIASES[lang] ?? lang;
  const grammar = Prism.languages[name];
  return grammar ? Prism.highlight(code, grammar, name) : null;
}
