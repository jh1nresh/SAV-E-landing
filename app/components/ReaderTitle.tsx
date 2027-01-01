/** Keep the search headline intact while giving its qualifier a separate line. */
export default function ReaderTitle({ title }: { title: string }) {
  const split = title.indexOf("｜");
  if (split <= 0 || split === title.length - 1) return title;
  return (
    <>
      {title.slice(0, split)}
      <span className="reader-qualifier"><span>｜</span>{title.slice(split + 1)}</span>
    </>
  );
}
