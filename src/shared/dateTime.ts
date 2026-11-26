export function parseUtcDateTimeInput(value: string): Date | undefined {
  if (!value) return undefined
  const date = new Date(`${value}Z`)
  if (!Number.isFinite(date.getTime())) {
    throw new Error(`Invalid Zulu datetime: ${value}`)
  }
  return date
}
