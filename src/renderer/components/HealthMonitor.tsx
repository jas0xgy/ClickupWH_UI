import { useEffect, useState } from 'react'
import type { HealthStatus } from '@main/healthMonitor'

export default function HealthMonitor() {
  const [status, setStatus] = useState<HealthStatus>({
    healthy: null, checking: false, checkedAt: null, error: null,
  })

  useEffect(() => {
    let active = true
    let receivedUpdate = false
    const fail = (error: unknown) => {
      console.error('Unable to read server health status:', error)
      if (active) {
        setStatus({ healthy: false, checking: false, checkedAt: null, error: 'Health monitor unavailable' })
      }
    }
    if (!window.electronAPI) {
      fail(new Error('Electron API is unavailable'))
      return () => { active = false }
    }
    const unsubscribe = window.electronAPI.onHealthStatus((next) => {
      receivedUpdate = true
      if (active) setStatus(next)
    })
    window.electronAPI.getHealthStatus().then((next) => {
      if (active && !receivedUpdate) setStatus(next)
    }).catch(fail)
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const state = status.checking ? 'checking'
    : status.healthy === null ? 'unknown'
    : status.healthy ? 'healthy' : 'unhealthy'
  const label = status.checking ? 'Checking server health'
    : status.healthy === null ? 'Server health not checked yet'
    : status.healthy ? 'Server healthy' : 'Server unhealthy'
  const details = [
    label,
    status.checkedAt ? `Last check (Zulu / UTC): ${status.checkedAt}` : 'No completed check',
    status.error,
  ].filter(Boolean).join('\n')

  return (
    <span
      className={`health-monitor health-monitor--${state}`}
      role="status"
      aria-label={details}
      title={details}
      tabIndex={0}
    />
  )
}
