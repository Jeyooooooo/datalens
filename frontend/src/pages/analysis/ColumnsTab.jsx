import ColumnCard from '../../components/ColumnCard'

export default function ColumnsTab({ analysis }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {analysis.columns.map((column) => (
        <ColumnCard key={column.name} column={column} />
      ))}
    </div>
  )
}
