const marks = {
  search: "M30 9C7 7 3 38 23 42C47 48 55 10 30 9ZM40 38L55 54M18 24Q19 17 26 16",
  train: "M19 48Q12 47 12 39V15Q12 5 30 5T48 15V39Q48 48 40 48ZM13 29H47M23 12H37M21 48L15 56M39 48L45 56M21 38H22M38 38H39",
  map: "M6 15L22 8L38 15L54 8V44L38 52L22 45L6 52ZM22 9V45M38 15V52M12 33L16 29M28 25L32 27M44 25L48 21",
  posts: "M6 15L42 7L51 46L15 54ZM11 39L20 24L33 33L39 25L49 33M32 18A3 3 0 1 1 31.9 18Z",
  plan: "M9 14Q9 10 13 10H47Q51 10 51 14V48Q51 52 47 52H13Q9 52 9 48ZM9 23H51M20 5V15M40 5V15M21 36L28 42L40 30"
};
export default function SectionMark({kind}:{kind:keyof typeof marks}) {
  return <svg aria-hidden="true" className="section-mark" viewBox="0 0 60 60" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round"><path d={marks[kind]}/></svg>;
}
