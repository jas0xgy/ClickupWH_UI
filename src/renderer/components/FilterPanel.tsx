import React from 'react'
import { parseUtcDateTimeInput } from '@shared/dateTime'
import './FilterPanel.css'

interface FilterPanelProps {
  levels: string[]
  selectedLevels: string[]
  onLevelsChange: (levels: string[]) => void
  dateRange: { start?: Date; end?: Date }
  onDateRangeChange: (range: { start?: Date; end?: Date }) => void
}

function FilterPanel({
  levels,
  selectedLevels,
  onLevelsChange,
  dateRange,
  onDateRangeChange,
}: FilterPanelProps) {
  const handleLevelToggle = (level: string) => {
    const updated = selectedLevels.includes(level)
      ? selectedLevels.filter(l => l !== level)
      : [...selectedLevels, level]
    onLevelsChange(updated)
  }

  const handleStartDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onDateRangeChange({
      ...dateRange,
      start: parseUtcDateTimeInput(e.target.value),
    })
  }

  const handleEndDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onDateRangeChange({
      ...dateRange,
      end: parseUtcDateTimeInput(e.target.value),
    })
  }

  return (
    <div className="filter-panel">
      <div className="filter-section">
        <h3>Log Level</h3>
        <div className="filter-options">
          {levels.map(level => (
            <label key={level} className="filter-option">
              <input
                type="checkbox"
                checked={selectedLevels.includes(level)}
                onChange={() => handleLevelToggle(level)}
              />
              <span>{level}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="filter-section">
        <h3>Date Range (Zulu / UTC)</h3>
        <div className="date-inputs">
          <input
            type="datetime-local"
            aria-label="Start date (Zulu / UTC)"
            value={dateRange.start ? dateRange.start.toISOString().slice(0, 16) : ''}
            onChange={handleStartDateChange}
            placeholder="Start date"
            className="date-input"
          />
          <input
            type="datetime-local"
            aria-label="End date (Zulu / UTC)"
            value={dateRange.end ? dateRange.end.toISOString().slice(0, 16) : ''}
            onChange={handleEndDateChange}
            placeholder="End date"
            className="date-input"
          />
        </div>
      </div>
    </div>
  )
}

export default FilterPanel
