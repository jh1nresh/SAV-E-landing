import type { DirectAnswerEntry } from "../../lib/seo-direct-answers";

export default function DirectAnswerBlock({
  entry,
  id = "direct-answer",
}: {
  entry: DirectAnswerEntry;
  id?: string;
}) {
  const headingId = `${id}-heading`;
  return (
    <section className="guide-tldr" id={id} aria-labelledby={headingId}>
      <h2 id={headingId}>{entry.heading}</h2>
      <p className="guide-direct-answer-copy">{entry.answer}</p>
    </section>
  );
}
