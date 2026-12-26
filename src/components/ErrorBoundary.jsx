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
      <main className="message">
        <h1 className="title">Something went wrong</h1>
        <p className="lead">This screen could not be shown. Your saved plans are safe.</p>
        <a href="/dashboard" className="btn-primary">Go to Home</a>
      </main>
    )
  }
}
