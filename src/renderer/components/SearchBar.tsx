import { useState } from 'react'
import './SearchBar.css'

interface SearchBarProps {
  value: string
  onChange: (value: string) => void
}

function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <div className="search-bar">
      <input
        type="text"
        placeholder="Search logs..."
        value={value}
        onChange={e => onChange(e.target.value)}
        className="search-input"
      />
    </div>
  )
}

export default SearchBar
