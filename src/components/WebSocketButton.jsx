import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { withCorrelationId } from '../utils/tracing';
import '../css/WebSocketButton.css';

function buildGamerbellWsUrl() {
  const host = window.location.hostname;
  if (host === 'localhost' || host.startsWith('127.')) {
    return 'ws://localhost:8080/ws';
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const base = host.replace(/^www\./, '');
  return `${proto}//gamerbell.${base}/ws`;
}

// Page heading shared by every state. Duo postures that need the whole screen for the bell hide it in CSS.
function WebSocketPageHeader() {
  return (
    <div className="ui-page-header websocket-page-header">
      <div className="websocket-page-header__text">
        <p className="ui-eyebrow">Realtime</p>
        <h1 className="ui-page-header__title">WebSocket</h1>
        <p className="ui-page-header__subtitle">
          Press and hold the bell to send a press event over the live socket.
        </p>
      </div>
    </div>
  );
}

function WebSocketButton() {
  const { user, isAuthenticated } = useAuth();
  const isUserAuthenticated = isAuthenticated();
  const [connectionState, setConnectionState] = useState('connecting');
  const [isPressed, setIsPressed] = useState(false);
  const [ledOn, setLedOn] = useState(false);
  const [screenText, setScreenText] = useState('');
  const socketRef = useRef(null);
  const isHeldRef = useRef(false);
  const retryCountRef = useRef(0);
  const retryTimeoutRef = useRef(null);
  const isUnmountingRef = useRef(false);
  const deviceId = `web-${user?.username || 'anonymous'}`;
  const isConnected = connectionState === 'connected';

  const cleanupSocket = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }

    const currentSocket = socketRef.current;
    if (currentSocket) {
      currentSocket.onopen = null;
      currentSocket.onmessage = null;
      currentSocket.onerror = null;
      currentSocket.onclose = null;

      if (currentSocket.readyState === WebSocket.OPEN || currentSocket.readyState === WebSocket.CONNECTING) {
        currentSocket.close();
      }

      socketRef.current = null;
    }
  }, []);

  const initializeSocket = useCallback(() => {
    if (!isUserAuthenticated || isUnmountingRef.current) {
      return;
    }

    cleanupSocket();
    setConnectionState('connecting');

    const socket = new WebSocket(withCorrelationId(buildGamerbellWsUrl()));
    socketRef.current = socket;
    let hasHandledFailure = false;

    const handleSocketFailure = () => {
      if (hasHandledFailure || isUnmountingRef.current) {
        return;
      }

      hasHandledFailure = true;
      setIsPressed(false);
      setLedOn(false);
      setScreenText('');

      if (retryCountRef.current < 3) {
        const nextRetryCount = retryCountRef.current + 1;
        retryCountRef.current = nextRetryCount;
        setConnectionState('connecting');
        retryTimeoutRef.current = window.setTimeout(() => {
          retryTimeoutRef.current = null;
          initializeSocket();
        }, nextRetryCount * 2000);
        return;
      }

      setConnectionState('error');
    };

    socket.onopen = () => {
      retryCountRef.current = 0;
      setConnectionState('connected');
      console.log('Connected to Fitz-Net Bell server');
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('Received event:', data);

        if (data.deviceId && data.buttonEvent) {
          if (data.buttonEvent === 'PRESSED') {
            setIsPressed(true);
            setLedOn(true);
            setScreenText(`Device ${data.deviceId} Pressed!`);
          } else if (data.buttonEvent === 'RELEASED') {
            setIsPressed(false);
            setLedOn(false);
            setScreenText('');
          }
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    socket.onerror = (error) => {
      console.error('WebSocket error:', error);
      handleSocketFailure();
    };

    socket.onclose = () => {
      console.log('WebSocket disconnected');
      handleSocketFailure();
    };
  }, [cleanupSocket, isUserAuthenticated]);

  useEffect(() => {
    isUnmountingRef.current = false;

    if (!isUserAuthenticated) {
      return () => {
        isUnmountingRef.current = true;
        cleanupSocket();
      };
    }

    initializeSocket();

    return () => {
      isUnmountingRef.current = true;
      cleanupSocket();
    };
  }, [cleanupSocket, initializeSocket, isUserAuthenticated]);

  const handleRetry = () => {
    retryCountRef.current = 0;
    initializeSocket();
  };

  const sendButtonEvent = (buttonEvent) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      const message = JSON.stringify({ deviceId, buttonEvent });
      socketRef.current.send(message);
      console.log('Sent:', message);
    }
  };

  // Pointer events cover mouse and touch with one press and one release. Separate touch and mouse
  // handlers rang the bell twice per tap, because browsers follow a tap with simulated mouse events.
  const handlePress = () => {
    if (isHeldRef.current) return;
    isHeldRef.current = true;
    sendButtonEvent('PRESSED');
  };

  const handleRelease = () => {
    if (!isHeldRef.current) return;
    isHeldRef.current = false;
    sendButtonEvent('RELEASED');
  };

  if (!isUserAuthenticated) {
    return (
      <div className="ui-page ui-page--narrow websocket-page">
        <WebSocketPageHeader />
        <div className="websocket-container">
          <div className="ui-card websocket-card">
            <p>Please <Link to="/login">log in</Link> to use the FitzNet Bell.</p>
          </div>
        </div>
      </div>
    );
  }

  if (connectionState === 'error') {
    return (
      <div className="ui-page ui-page--narrow websocket-page">
        <WebSocketPageHeader />
        <div className="websocket-container">
          <div className="ui-card websocket-card">
            <h2 className="websocket-title">FitzNet Bell Web Edition</h2>
            <div className="connection-error">
              <div className="ui-alert ui-alert--danger" role="alert">
                <p className="error-message">Unable to connect to FitzNet Bell. The service may be offline.</p>
              </div>
              <button type="button" className="ui-btn ui-btn--secondary retry-button" onClick={handleRetry}>
                Retry Connection
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ui-page ui-page--narrow websocket-page">
      <WebSocketPageHeader />
      <div className="websocket-container">
        <div className="ui-card websocket-card">
          <div className="websocket-pane websocket-pane--display">
            <h2 className="websocket-title">FitzNet Bell Web Edition</h2>

            <div className="connection-status">
              <span className={`ui-badge ${isConnected ? 'ui-badge--success' : 'ui-badge--warning'}`}>
                <span
                  className={`ui-dot ${isConnected ? 'ui-dot--success ui-dot--live' : 'ui-dot--warning'} status-indicator ${isConnected ? 'connected' : 'disconnected'}`}
                  aria-hidden="true"
                ></span>
                <span className="status-text">
                  {isConnected ? 'Connected' : 'Connecting to FitzNet websocket...'}
                </span>
              </span>
            </div>

            <div className="output-section">
              <div className="led-container">
                <div className={`led ${ledOn ? 'on' : 'off'}`} aria-hidden="true"></div>
                <span className="led-label">Status LED</span>
              </div>

              <div className="screen" role="status" aria-live="polite">
                {screenText || <span className="screen-placeholder">Waiting for button press...</span>}
              </div>
            </div>
          </div>

          <div className="websocket-pane websocket-pane--controls">
            <p className="instruction-text">Click and hold the button to send a press event.</p>

            <button
              type="button"
              className={`ws-button ${isPressed ? 'pressed' : ''}`}
              onPointerDown={handlePress}
              onPointerUp={handleRelease}
              onPointerLeave={handleRelease}
              onPointerCancel={handleRelease}
              disabled={!isConnected}
            >
              Press Me
            </button>

            <div className="device-info">
              <small>Device ID: <code>{deviceId}</code></small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WebSocketButton;


