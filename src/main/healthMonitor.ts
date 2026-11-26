export interface HealthStatus {
  healthy: boolean | null
  checking: boolean
  checkedAt: string | null
  error: string | null
}

export function createHealthMonitor(onChange: (status: HealthStatus) => void) {
  let status: HealthStatus = { healthy: null, checking: false, checkedAt: null, error: null }
  let interval: ReturnType<typeof setInterval> | undefined
  let displayTimer: ReturnType<typeof setTimeout> | undefined
  let requestTimer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined
  let generation = 0

  const publish = (next: HealthStatus) => {
    status = next
    onChange({ ...status })
  }

  const check = async () => {
    if (status.checking) return
    const currentGeneration = generation
    const startedAt = Date.now()
    publish({ ...status, checking: true })
    const requestController = new AbortController()
    controller = requestController
    const timeout = setTimeout(() => requestController.abort(), 10_000)
    requestTimer = timeout
    let result: HealthStatus
    try {
      const response = await fetch('http://localhost:3000/health', {
        signal: requestController.signal,
        redirect: 'manual',
        cache: 'no-store',
      })
      await response.body?.cancel()
      const healthy = response.status >= 200 && response.status < 300
      const error = healthy ? null : `Health check returned HTTP ${response.status}`
      if (error) console.error(error)
      result = { healthy, checking: false, checkedAt: new Date().toISOString(), error }
    } catch (error) {
      const message = requestController.signal.aborted
        ? 'Health check timed out after 10 seconds'
        : `Health check failed: ${error instanceof Error ? error.message : String(error)}`
      if (currentGeneration === generation) console.error(message)
      result = { healthy: false, checking: false, checkedAt: new Date().toISOString(), error: message }
    } finally {
      clearTimeout(timeout)
      if (currentGeneration === generation) {
        requestTimer = undefined
        controller = undefined
      }
    }
    if (currentGeneration !== generation) return
    const remaining = Math.max(0, 5_000 - (Date.now() - startedAt))
    if (remaining === 0) {
      publish(result)
    } else {
      displayTimer = setTimeout(() => {
        displayTimer = undefined
        publish(result)
      }, remaining)
    }
  }

  return {
    getStatus: () => ({ ...status }),
    start: () => {
      if (interval !== undefined) return
      void check()
      interval = setInterval(() => void check(), 15 * 60_000)
    },
    stop: () => {
      generation++
      clearInterval(interval)
      clearTimeout(displayTimer)
      clearTimeout(requestTimer)
      controller?.abort()
      interval = undefined
      displayTimer = undefined
      requestTimer = undefined
      controller = undefined
      status = { ...status, checking: false }
    },
  }
}
