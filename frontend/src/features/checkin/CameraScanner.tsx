import { useEffect, useRef, useState } from 'react'
import type { IScannerControls } from '@zxing/browser'
import { Notice } from '../../components/UI'

const holdMs = 2000
const repeatGapMs = 850

function cameraError(error: unknown) {
  switch (error instanceof DOMException ? error.name : '') {
    case 'NotAllowedError': return 'Camera permission was denied. Allow camera access or enter a ticket code manually.'
    case 'NotFoundError':
    case 'OverconstrainedError': return 'The selected camera is unavailable. Choose a different camera or enter a code manually.'
    case 'NotReadableError': return 'The camera may be in use. Close the other app or enter a code manually.'
    default: return 'Could not start the camera. You can still enter ticket codes manually.'
  }
}

export function CameraScanner({ enabled, busy, scan }: {
  enabled: boolean; busy: boolean; scan: (code: string) => Promise<void>
}) {
  const preview = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const controls = useRef<IScannerControls | null>(null)
  const generation = useRef(0)
  const submitted = useRef(false)
  const resume = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lastSeen = useRef({ value: '', time: 0 })
  const current = useRef({ busy, scan })
  useEffect(() => { current.current = { busy, scan } }, [busy, scan])
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([])
  const [cameraId, setCameraId] = useState('')
  const [state, setState] = useState<'off' | 'starting' | 'ready' | 'paused'>('off')
  const [error, setError] = useState('')

  useEffect(() => () => {
    generation.current++
    clearTimeout(resume.current)
    controls.current?.stop()
    stream.current?.getTracks().forEach(track => track.stop())
  }, [])

  function stop() {
    generation.current++
    clearTimeout(resume.current)
    resume.current = undefined
    controls.current?.stop()
    controls.current = null
    stream.current?.getTracks().forEach(track => track.stop())
    stream.current = null
    setState('off')
  }

  async function start(selected: string) {
    setError('')
    if (!window.isSecureContext) {
      setError('Camera access requires HTTPS. You can enter a ticket code manually.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser does not support camera access. You can enter a ticket code manually.')
      return
    }
    const attempt = ++generation.current
    lastSeen.current = { value: '', time: 0 }
    setState('starting')
    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser')
      if (attempt !== generation.current) return
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false, video: selected ? { deviceId: { exact: selected } } : { facingMode: { ideal: 'environment' } },
      })
      if (attempt !== generation.current || !preview.current) {
        media.getTracks().forEach(track => track.stop())
        return
      }
      stream.current = media
      const devices = await BrowserQRCodeReader.listVideoInputDevices()
      if (attempt !== generation.current || !preview.current) return
      setCameras(devices)
      setCameraId(media.getVideoTracks()[0]?.getSettings().deviceId ?? selected)
      const reader = new BrowserQRCodeReader(undefined, { delayBetweenScanSuccess: 200, delayBetweenScanAttempts: 150 })
      const capture = await reader.decodeFromStream(media, preview.current, async result => {
        if (!result || attempt !== generation.current) return
        const value = result.getText().trim().toUpperCase()
        const now = performance.now()
        const repeated = lastSeen.current.value === value && now - lastSeen.current.time < repeatGapMs
        lastSeen.current = { value, time: now }
        if (submitted.current || resume.current !== undefined || current.current.busy || repeated) return
        submitted.current = true
        setState('paused')
        try {
          if (/^(EVT|DEMO)-[0-9A-F]{32}$/.test(value)) {
            setError('')
            await current.current.scan(value)
          } else {
            setError('Invalid ticket QR code. Scan an event ticket or enter a code manually.')
          }
        } finally {
          submitted.current = false
          if (attempt === generation.current) {
            resume.current = setTimeout(() => {
              resume.current = undefined
              setError(''); setState('ready')
            }, holdMs)
          }
        }
      })
      if (attempt !== generation.current) capture.stop()
      else {
        controls.current = capture
        if (!submitted.current) setState('ready')
      }
    } catch (failure) {
      if (attempt !== generation.current) return
      stop()
      setError(cameraError(failure))
    }
  }

  function changeCamera(value: string) {
    setCameraId(value)
    if (state !== 'off') {
      stop()
      void start(value)
    }
  }

  const statusText = state === 'starting' ? 'Starting camera…' : state === 'paused' ? 'Scan paused'
    : state === 'ready' ? 'Ready to scan' : 'Camera off'
  return <section className="scanner-panel" aria-labelledby="scanner-heading">
    <div className="scanner-heading">
      <h2 id="scanner-heading">Scan QR ticket</h2>
      <span className={'scanner-status ' + state} role="status">{statusText}</span>
    </div>
    <div className="scan-preview">
      <video ref={preview} playsInline muted autoPlay hidden={state === 'off'} aria-hidden="true" />
      <span className="scan-guide" aria-hidden="true"><i /><i /><i /><i /></span>
      <p>{enabled ? 'Position the QR inside the frame' : 'Select an event to start scanning'}</p>
    </div>
    <div className="actions">
      {state === 'off'
        ? <button type="button" disabled={!enabled || busy}
            onClick={() => void start(cameraId)}>Start camera</button>
        : <button type="button" className="secondary" onClick={stop}>Stop camera</button>}
    </div>
    {cameras.length > 1 && <div className="field mt-3">
      <label htmlFor="check-in-camera">Camera</label>
      <select id="check-in-camera" value={cameraId} disabled={state === 'starting' || state === 'paused' || busy}
        onChange={event => changeCamera(event.target.value)}>
        {cameras.map((camera, index) => <option value={camera.deviceId} key={camera.deviceId}>
          {camera.label || 'Camera ' + (index + 1)}</option>)}
      </select>
    </div>}
    {error && <Notice tone="error">{error}</Notice>}
  </section>
}
