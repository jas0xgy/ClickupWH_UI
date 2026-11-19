import React from 'react'
import './FileUploadArea.css'

interface FileUploadAreaProps {
  onFileLoad: (content: string, name: string) => void
  onOpenClick: () => void
}

function FileUploadArea({ onFileLoad, onOpenClick }: FileUploadAreaProps) {
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.currentTarget.classList.add('drag-over')
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove('drag-over')
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.currentTarget.classList.remove('drag-over')

    const files = e.dataTransfer.files
    if (files.length > 0) {
      const file = files[0]
      const reader = new FileReader()
      reader.onload = e => {
        const content = e.target?.result as string
        onFileLoad(content, file.name)
      }
      reader.readAsText(file)
    }
  }

  return (
    <div
      className="file-upload-area"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="upload-content">
        <h2>Welcome to Log Viewer</h2>
        <p>Drag and drop a log file here, or click to browse</p>
        <button className="upload-button" onClick={onOpenClick}>
          Open Log File
        </button>
      </div>
    </div>
  )
}

export default FileUploadArea
