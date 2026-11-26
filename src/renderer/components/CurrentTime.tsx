import { useEffect, useState } from 'react'

export default function CurrentTime() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const timestamp = now.toISOString()
  const format: Intl.DateTimeFormatOptions = {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false, timeZoneName: 'shortOffset',
  }
  const local = now.toLocaleString(undefined, format)
  const zulu = now.toLocaleString(undefined, { ...format, timeZone: 'UTC' })

  return (
    <div className="current-time">
      <div><span>Zulu (UTC): </span><time dateTime={timestamp}>{zulu}</time></div>
      <div><span>Local: </span><time dateTime={timestamp}>{local}</time></div>
    </div>
  )
}
