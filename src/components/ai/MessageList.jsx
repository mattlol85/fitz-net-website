import React, { useEffect, useMemo, useRef } from 'react';
import MessageBubble from './MessageBubble';
import { MessageControls } from './messageControls';

/**
 * The messages of the open conversation. The whole page scrolls (not this list), so following
 * the stream is done with a sentinel: stay pinned to the end while the reader is near the
 * bottom, stop following when they scroll up to read, and re-pin when `resetKey` changes.
 */
export default function MessageList({
  messages,
  resetKey,
  streaming = false,
  catalogue = null,
  target = null,
  onRegenerate,
  onEdit,
  onOpenPicker,
  onRefreshModels,
}) {
  const endRef = useRef(null);
  const stickRef = useRef(true);

  // Duo postures scroll a pane (not the page), so listen for scroll anywhere and measure the
  // scroller that holds the messages.
  useEffect(() => {
    const onScroll = (event) => {
      const target = event.target;
      let distance;
      if (target === document) {
        distance = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      } else if (target instanceof Element && endRef.current && target.contains(endRef.current)) {
        distance = target.scrollHeight - target.clientHeight - target.scrollTop;
      } else {
        return;
      }
      stickRef.current = distance < 120;
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', onScroll, { capture: true });
  }, []);

  useEffect(() => {
    stickRef.current = true;
  }, [resetKey]);

  // The user just sent something: follow the reply even if they had scrolled up.
  const last = messages[messages.length - 1];
  useEffect(() => {
    if (last?.role === 'user') stickRef.current = true;
  }, [last?.clientKey, last?.role]);

  useEffect(() => {
    if (stickRef.current && typeof endRef.current?.scrollIntoView === 'function') {
      // Instant, not smooth: smooth animations get cancelled by each streamed token.
      endRef.current.scrollIntoView({ block: 'end' });
    }
  }, [messages]);

  const controls = useMemo(
    () => ({ disabled: streaming, catalogue, target, onRegenerate, onEdit, onOpenPicker, onRefreshModels }),
    [streaming, catalogue, target, onRegenerate, onEdit, onOpenPicker, onRefreshModels]
  );

  return (
    <MessageControls.Provider value={controls}>
      <div className="ai-chat__messages" data-testid="ai-chat-messages">
        {messages.map((m, index) => (
          <MessageBubble
            key={m.clientKey ?? m.id}
            message={m}
            laterCount={messages.length - 1 - index}
            isLast={index === messages.length - 1}
          />
        ))}
        <div ref={endRef} aria-hidden="true" />
      </div>
    </MessageControls.Provider>
  );
}
