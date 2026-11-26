const faqs = [
  {
    question: 'What kind of files can I upload?',
    answer:
      'CSV files up to 5 MB. The first row should hold the column names. Files saved as UTF-8 or Latin-1 both work. Excel files (.xlsx) need to be saved as CSV first.',
  },
  {
    question: 'Is my data private?',
    answer:
      'Your file is kept in the server’s memory only while you explore it, and is deleted after 30 minutes. It is never written to disk or a database, and there are no accounts. Even so, please use public or anonymized data, not personal or confidential files. No data handy? Try one of the four sample datasets on the Upload page.',
  },
  {
    question: 'How are the insights generated?',
    answer:
      'With simple statistical rules, not an AI model. DataLens checks things like missing values, skewed distributions, outliers, strong correlations and day-of-week patterns, then writes what it finds in plain English with real numbers.',
  },
  {
    question: 'Does a correlation mean one column causes the other?',
    answer:
      'No. A strong correlation only means two columns tend to move together. DataLens reports correlations but never claims cause and effect.',
  },
  {
    question: 'Why does the first analysis take a while?',
    answer:
      'The free server goes to sleep when nobody is using it, so the first request can take up to a minute while it wakes up. After that, analyses take a few seconds.',
  },
  {
    question: 'What if a column’s type is detected wrong?',
    answer:
      'Types are guessed from the values, so it can happen. For example, ID numbers may be treated as numeric. The rest of the analysis still works, and the Explore tab lets you chart any columns you choose.',
  },
]

/** Frequently asked questions, as an accordion built on native <details> elements. */
export default function Faq() {
  return (
    <section className="mt-20" aria-labelledby="faq-heading">
      <p className="label-mono text-accent-dark">FAQ</p>
      <h2 id="faq-heading" className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        Frequently asked questions
      </h2>

      <div className="card mt-6 divide-y divide-line-soft">
        {faqs.map(({ question, answer }) => (
          <details key={question} className="group transition-colors open:bg-canvas/50">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-medium text-ink transition-colors hover:text-accent-dark [&::-webkit-details-marker]:hidden">
              {question}
              {/* A plus that rotates into an "x" when the answer is open. */}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="h-5 w-5 shrink-0 text-accent transition-transform duration-200 group-open:rotate-45"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
            </summary>
            {/* group-open: the answer slides in each time it's opened */}
            <p className="max-w-3xl px-5 pb-5 text-ink-soft group-open:animate-fade-up">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
