import CardColumns from '../../components/CardColumns'
import ColumnCard from '../../components/ColumnCard'
import { statRows } from '../../utils/columnStats'
import { stagger } from '../../utils/motion'

/** Roughly how tall a column's card is, in pixels, so the cards can be spread evenly. */
function cardHeight(column) {
  const stats = Math.ceil((2 + statRows(column).length) / 3) * 40 // three stats per row
  if (!column.chart?.data.length) return 80 + stats
  const chart = column.chart.kind === 'bar' ? column.chart.data.length * 30 + 60 : 220
  return 190 + stats + chart // 190: the card's and chart's titles, padding and table link
}

export default function ColumnsTab({ analysis }) {
  return (
    <CardColumns max={3} heights={analysis.columns.map(cardHeight)}>
      {analysis.columns.map((column, index) => (
        <ColumnCard key={column.name} column={column} style={stagger(index, 70, 8)} />
      ))}
    </CardColumns>
  )
}
