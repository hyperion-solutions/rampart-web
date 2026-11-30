/**
 * Section title in the style of an OSRS interface title bar: the quill heading, then a
 * stepped pixel rule that runs to the edge and ends in a brass rivet.
 *
 * - `level`: 1 for the page's own title (one per page), 2 for sections.
 * - `note`: a short line under the title that adds information (a count, a status,
 *   a time range). Leave it out rather than repeating the title.
 * - `action`: a button or link shown at the end of the rule (e.g. "Link another account").
 */
export function SectionHeading({
  title,
  note,
  level = 2,
  action,
}: {
  title: string;
  note?: string;
  level?: 1 | 2;
  action?: React.ReactNode;
}) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Heading className="font-quill text-pixel-2x text-lightning text-shadow-pixel">{title}</Heading>
        <span aria-hidden className="pixel-rule hidden min-w-8 flex-1 sm:block" />
        {action}
      </div>
      {note && <p className="mt-1 text-steel text-shadow-pixel">{note}</p>}
    </div>
  );
}
