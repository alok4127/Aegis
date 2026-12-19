export function frameDifference(left: Uint8ClampedArray, right: Uint8ClampedArray) {
  if (!left.length || left.length !== right.length || left.length % 4 !== 0)
    throw Error('Inconsistent video sample.')
  let delta = 0
  for (let i = 0; i < left.length; i += 4) {
    for (let c = 0; c < 3; c++) delta += Math.abs(left[i + c] - right[i + c])
  }
  return delta / ((left.length / 4) * 3 * 255)
}
export function describeTimeline(points: { time: number; change: number }[]) {
  if (points.length < 2) return 'Too few frames for comparison.'
  const strongest = points.reduce((best, item) => (item.change > best.change ? item : best))
  const index = points.indexOf(strongest)
  const lead = 'Visual changes · ' + points.length + ' samples. '
  if (index === 0 || strongest.change < 0.03)
    return lead + 'Little change between these samples. Short edits may still be missed.'
  return (
    lead +
    'The largest visual change was between ' +
    points[index - 1].time.toFixed(1) +
    's and ' +
    strongest.time.toFixed(1) +
    's. Motion, lighting or a normal scene cut can cause this. This cannot establish manipulation.'
  )
}
