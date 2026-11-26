import React, { useMemo, useState } from 'react'
import { ParsedEvent, EventFilterCriteria } from '@shared/types'
import { filterEvents } from '@shared/logParser'
import { parseUtcDateTimeInput } from '@shared/dateTime'
import './EventsViewer.css'

interface EventsViewerProps {
  events: ParsedEvent[]
  loading: boolean
}

function EventsViewer({ events, loading }: EventsViewerProps) {
  const [searchText, setSearchText] = useState('')
  const [selectedUser, setSelectedUser] = useState<string>('')
  const [selectedTaskId, setSelectedTaskId] = useState<string>('')
  const [selectedWebhookId, setSelectedWebhookId] = useState<string>('')
  const [selectedEventType, setSelectedEventType] = useState<string>('')
  const [dateRange, setDateRange] = useState<{ start?: Date; end?: Date }>({})

  const availableUsers = useMemo(() => {
    const users = new Set(events.map(e => e.user).filter(Boolean))
    return Array.from(users).sort()
  }, [events])

  const availableTaskIds = useMemo(() => {
    const ids = new Set(events.map(e => e.taskId).filter(Boolean))
    return Array.from(ids).sort()
  }, [events])

  const availableWebhookIds = useMemo(() => {
    const ids = new Set(events.map(e => e.webhookId).filter(Boolean))
    return Array.from(ids).sort()
  }, [events])

  const availableEventTypes = useMemo(() => {
    const types = new Set(events.map(e => e.event))
    return Array.from(types).sort()
  }, [events])

  const filteredEvents = useMemo(() => {
    return filterEvents(events, {
      searchText,
      user: selectedUser || undefined,
      taskId: selectedTaskId || undefined,
      webhookId: selectedWebhookId || undefined,
      eventType: selectedEventType || undefined,
      startDate: dateRange.start,
      endDate: dateRange.end,
    })
  }, [events, searchText, selectedUser, selectedTaskId, selectedWebhookId, selectedEventType, dateRange])

  if (loading) {
    return <div className="events-viewer loading">Loading...</div>
  }

  if (events.length === 0) {
    return <div className="events-viewer empty">No events found in logs</div>
  }

  return (
    <div className="events-viewer">
      <div className="events-filters">
        <div className="filter-group">
          <label>Search</label>
          <input
            type="text"
            placeholder="Search events..."
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            className="filter-input"
          />
        </div>

        <div className="filter-group">
          <label>User</label>
          <select
            value={selectedUser}
            onChange={e => setSelectedUser(e.target.value)}
            className="filter-select"
          >
            <option value="">All Users</option>
            {availableUsers.map(user => (
              <option key={user} value={user}>
                {user}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Task ID</label>
          <select
            value={selectedTaskId}
            onChange={e => setSelectedTaskId(e.target.value)}
            className="filter-select"
          >
            <option value="">All Tasks</option>
            {availableTaskIds.map(id => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Webhook ID</label>
          <select
            value={selectedWebhookId}
            onChange={e => setSelectedWebhookId(e.target.value)}
            className="filter-select"
          >
            <option value="">All Webhooks</option>
            {availableWebhookIds.map(id => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Event Type</label>
          <select
            value={selectedEventType}
            onChange={e => setSelectedEventType(e.target.value)}
            className="filter-select"
          >
            <option value="">All Events</option>
            {availableEventTypes.map(type => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label htmlFor="event-start-date">Start Date (Zulu / UTC)</label>
          <input
            type="datetime-local"
            id="event-start-date"
            value={dateRange.start ? dateRange.start.toISOString().slice(0, 16) : ''}
            onChange={e =>
              setDateRange({
                ...dateRange,
                start: parseUtcDateTimeInput(e.target.value),
              })
            }
            className="filter-input"
          />
        </div>

        <div className="filter-group">
          <label htmlFor="event-end-date">End Date (Zulu / UTC)</label>
          <input
            type="datetime-local"
            id="event-end-date"
            value={dateRange.end ? dateRange.end.toISOString().slice(0, 16) : ''}
            onChange={e =>
              setDateRange({
                ...dateRange,
                end: parseUtcDateTimeInput(e.target.value),
              })
            }
            className="filter-input"
          />
        </div>
      </div>

      <div className="events-results">
        <div className="results-info">
          Showing {filteredEvents.length} of {events.length} events
        </div>

        <div className="events-list">
          {filteredEvents.map((event, index) => (
            <EventRow key={index} event={event} />
          ))}
        </div>
      </div>
    </div>
  )
}

function EventRow({ event }: { event: ParsedEvent }) {
  const [expanded, setExpanded] = React.useState(false)

  return (
    <div className={`event-row ${expanded ? 'expanded' : ''}`}>
      <div className="event-header" onClick={() => setExpanded(!expanded)}>
        <span className="event-timestamp">{event.timestamp.toISOString()}</span>
        <span className="event-type">{event.event}</span>
        <span className="event-user">{event.user || 'Unknown'}</span>
        <span className="event-task-id">{event.taskId || '-'}</span>
      </div>

      {expanded && (
        <div className="event-details">
          <div className="detail-section">
            <div className="detail-item">
              <strong>Event:</strong> {event.event}
            </div>
            <div className="detail-item">
              <strong>User:</strong> {event.user || 'N/A'}
            </div>
            <div className="detail-item">
              <strong>Task ID:</strong> {event.taskId || 'N/A'}
            </div>
            <div className="detail-item">
              <strong>Webhook ID:</strong> {event.webhookId || 'N/A'}
            </div>
            <div className="detail-item">
              <strong>Timestamp:</strong> {event.timestamp.toISOString()}
            </div>
          </div>

          {event.changes && event.changes.length > 0 && (
            <div className="detail-section">
              <strong>Changes:</strong>
              <pre className="detail-json">{JSON.stringify(event.changes, null, 2)}</pre>
            </div>
          )}

          <div className="detail-section">
            <strong>Raw Data:</strong>
            <pre className="detail-json">{JSON.stringify(event.raw.data, null, 2)}</pre>
          </div>
        </div>
      )}
    </div>
  )
}

export default EventsViewer
