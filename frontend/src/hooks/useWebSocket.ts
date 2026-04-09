import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientAction, GameState, ServerMessage } from '../types/game';

const _WS_URL = import.meta.env.VITE_WS_URL ?? 'ws://localhost:8000/ws';
const _API_KEY = import.meta.env.VITE_API_KEY ?? '';
const WS_URL = _API_KEY ? `${_WS_URL}?key=${_API_KEY}` : _WS_URL;
const RECONNECT_DELAY_MS = 2000;

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

interface UseWebSocketReturn {
  gameState: GameState | null;
  status: ConnectionStatus;
  error: string | null;
  send: (action: ClientAction) => void;
}

export function useWebSocket(): UseWebSocketReturn {
  const wsRef = useRef<WebSocket | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    setStatus('connecting');

    ws.onopen = () => {
      setStatus('connected');
      setError(null);
    };

    ws.onmessage = (event: MessageEvent) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(event.data as string) as ServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'game_state') {
        setGameState(msg.state);
        setError(null);
      } else if (msg.type === 'error') {
        setError(msg.message);
      }
    };

    ws.onclose = () => {
      setStatus('disconnected');
      wsRef.current = null;
      reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY_MS);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((action: ClientAction) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(action));
    }
  }, []);

  return { gameState, status, error, send };
}
