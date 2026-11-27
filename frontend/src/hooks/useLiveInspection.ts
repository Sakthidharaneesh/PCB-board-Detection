import { useEffect, useState } from 'react';

export function useLiveInspection(url = 'ws://localhost:8000/live') {
  const [event, setEvent] = useState<unknown>(null);
  useEffect(() => {
    const socket = new WebSocket(url);
    socket.onmessage = (message) => setEvent(JSON.parse(message.data));
    return () => socket.close();
  }, [url]);
  return event;
}
