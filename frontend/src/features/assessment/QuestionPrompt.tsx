import { memo } from 'react';

// TOEIC passages include speaker initials, numbered speakers and named chat participants.
const speaker =
  /(?:^|\s+)((?:[MW]\d*|[A-Z][A-Z-]* \d{1,2}:\d{2}|[A-Z][a-z]+ (?:[A-Z][a-z]+|[A-Z]\.)):)\s+/;
const sentences =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('en', { granularity: 'sentence' })
    : null;

function paragraphs(text: string) {
  if (!sentences || text.length <= 320) return [text];
  const blocks: string[] = [];
  let paragraph = '';
  for (const { segment, index } of sentences.segment(text)) {
    paragraph += segment;
    const remaining = text.length - index - segment.length;
    if (paragraph.length >= 180 && remaining >= 80) {
      blocks.push(paragraph.trim());
      paragraph = '';
    }
  }
  if (paragraph) blocks.push(paragraph.trim());
  return blocks;
}

function Paragraphs({ text }: { text: string }) {
  return paragraphs(text).map((block, i) => <p key={i}>{block}</p>);
}

function Passage({ text }: { text: string }) {
  const [intro, ...turns] = text.split(speaker);
  if (intro) return <Paragraphs text={text} />;

  const dialogue = [];
  for (let i = 0; i < turns.length; i += 2) {
    dialogue.push(
      <div className={turns[i].includes(' ') ? 'question-turn named' : 'question-turn'} key={i}>
        <strong>{turns[i]}</strong>
        <div>
          <Paragraphs text={turns[i + 1]} />
        </div>
      </div>,
    );
  }
  return dialogue;
}

export const QuestionPrompt = memo(function QuestionPrompt({ content }: { content: string }) {
  const lines = content
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const prompt = lines.pop() ?? '';
  const instruction = lines[0]?.length <= 110 && !speaker.test(lines[0]) ? lines.shift() : null;
  const completion = prompt.match(/^(Complete this sentence:)\s+(.+)$/i);

  return (
    <div className="question-prompt">
      {instruction && <p className="question-instruction">{instruction}</p>}
      {lines.length > 0 && (
        <div className="question-passage">
          {lines.map((line, i) => (
            <Passage key={i} text={line} />
          ))}
        </div>
      )}
      <h1 id="attempt-question">
        {completion && <span className="question-instruction">{completion[1]}</span>}
        {completion ? completion[2] : prompt}
      </h1>
    </div>
  );
});
