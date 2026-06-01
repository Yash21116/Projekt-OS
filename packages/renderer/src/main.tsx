import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary] Uncaught render error:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          height: '100vh', width: '100vw',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          background: '#0C0C0C', color: '#fff',
          fontFamily: 'monospace', padding: '40px',
          boxSizing: 'border-box',
        }}>
          <h1 style={{ color: '#f87171', marginBottom: '16px', fontSize: '18px' }}>
            ⚠ Render Error
          </h1>
          <pre style={{
            background: '#1a1a1a', border: '1px solid #333',
            borderRadius: '8px', padding: '16px',
            maxWidth: '800px', width: '100%',
            overflow: 'auto', fontSize: '12px',
            color: '#fca5a5', whiteSpace: 'pre-wrap',
          }}>
            {this.state.error.message}
            {'\n\n'}
            {this.state.error.stack}
          </pre>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '24px', padding: '8px 20px',
              background: '#2DD4BF', color: '#000',
              border: 'none', borderRadius: '6px',
              cursor: 'pointer', fontSize: '13px',
            }}
          >
            Reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)
