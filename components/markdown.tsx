import ReactMarkdown from "react-markdown"
import rehypeRaw from "rehype-raw"

interface MarkdownProps {
  content?: string
  children?: string
  className?: string
}

export function Markdown({ content, children, className }: MarkdownProps) {
  const source = content ?? children ?? ""

  return (
    <div data-slot="markdown" className={className}>
      <ReactMarkdown rehypePlugins={[rehypeRaw]}>{source}</ReactMarkdown>
    </div>
  )
}
