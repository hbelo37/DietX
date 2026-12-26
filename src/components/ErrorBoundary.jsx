import { Component } from 'react'

// Without this, one bad piece of data leaves the whole page blank.
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('Screen crashed:', error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="empty">
        <h1>Something went wrong</h1>
        <p className="muted">This screen could not be shown. Your saved plans are safe.</p>
        <a href="/dashboard" className="btn">Go to Today</a>
      </main>
    )
  }
}
