import Markdown from 'react-markdown';

export function GuideAnswer({ text }: { text: string }) {
  return (
    <div className="guide-answer">
      <Markdown skipHtml allowedElements={['p', 'strong', 'em', 'code', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'br']} unwrapDisallowed>
        {text}
      </Markdown>
    </div>
  );
}
