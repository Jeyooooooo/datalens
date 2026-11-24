import ColumnCard from '../../components/ColumnCard'

export default function ColumnsTab({ analysis }) {
  return (
    // items-start: each card is only as tall as its own content, so opening one
    // card's data table doesn't stretch the card next to it.
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {analysis.columns.map((column) => (
        <ColumnCard key={column.name} column={column} />
      ))}
    </div>
  )
}
