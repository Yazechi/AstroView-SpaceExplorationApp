import { Component } from 'react';

export default class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unable to initialize 3D WebGL renderer.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="ss-webgl-fallback">
          <div className="ss-webgl-fallback-card">
            <h3>3D Renderer Unavailable</h3>
            <p>{this.state.message}</p>
            <p className="ss-webgl-fallback-hint">
              Please verify hardware acceleration / WebGL is enabled in your browser and reload.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Reload View
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
