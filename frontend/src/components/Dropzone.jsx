import { useDropzone } from 'react-dropzone'

export const MAX_UPLOAD_MB = 5

const REJECTION_MESSAGES = {
  'file-invalid-type': 'Please choose a CSV file (ending in .csv).',
  'file-too-large': `The file is too large. The limit is ${MAX_UPLOAD_MB} MB.`,
  'too-many-files': 'Please choose one file at a time.',
}

/**
 * Drag-and-drop area (or click to browse) that accepts a single CSV file.
 * Calls onFile(file) for a valid file, or onError(message) otherwise.
 */
export default function Dropzone({ onFile, onError }) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    // The ".csv" extension is matched too, because Windows often reports CSV
    // files as "application/vnd.ms-excel" rather than "text/csv".
    accept: { 'text/csv': ['.csv'] },
    maxSize: MAX_UPLOAD_MB * 1024 * 1024,
    multiple: false,
    onDropAccepted: (files) => onFile(files[0]),
    onDropRejected: (rejections) => {
      const code = rejections[0]?.errors[0]?.code
      onError(REJECTION_MESSAGES[code] ?? 'That file could not be used. Please try another.')
    },
  })

  return (
    <div
      {...getRootProps()}
      className={`flex grow cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-12 text-center transition-[color,background-color,border-color,scale] duration-200 ${
        isDragActive
          ? 'scale-[1.01] border-accent bg-accent-light'
          : 'border-line-strong bg-surface hover:border-accent hover:bg-chip'
      }`}
    >
      <input {...getInputProps()} />
      <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-10 w-10 text-accent ${isDragActive ? 'animate-bounce' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0L8 8m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
      </svg>
      <p className="font-medium text-ink-soft">
        {isDragActive ? 'Drop your CSV file here' : 'Drag and drop a CSV file, or click to browse'}
      </p>
      <p className="text-sm text-muted">CSV only, up to {MAX_UPLOAD_MB} MB</p>
    </div>
  )
}
