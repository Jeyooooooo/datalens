import ColumnCard from '../../components/ColumnCard'
import { stagger } from '../../utils/motion'

export default function ColumnsTab({ analysis }) {
  return (
    // items-start: each card is only as tall as its own content, so opening one
    // card's data table doesn't stretch the card next to it.
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 min-[87.5rem]:grid-cols-3">
      {analysis.columns.map((column, index) => (
        <ColumnCard key={column.name} column={column} style={stagger(index, 70, 8)} />
      ))}
    </div>
  )
}
