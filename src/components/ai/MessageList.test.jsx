import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import MessageList from './MessageList';
import { makeMessage } from './aiTestData';

// jsdom has no layout, so the pane's scroll position is set by hand before each scroll event.
function scrollPane(pane, scrollTop) {
  Object.defineProperty(pane, 'scrollHeight', { configurable: true, value: 1000 });
  Object.defineProperty(pane, 'clientHeight', { configurable: true, value: 400 });
  Object.defineProperty(pane, 'scrollTop', { configurable: true, value: scrollTop });
  fireEvent.scroll(pane);
}

const first = makeMessage({ id: 'm1', role: 'user', content: 'Question' });
const reply = makeMessage({ id: 'm2', seq: 2, role: 'assistant', content: 'Answer' });

describe('MessageList', () => {
  let scrollIntoView;

  beforeEach(() => {
    scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    delete Element.prototype.scrollIntoView;
  });

  test('should keep following a new reply while the messages pane is near its end', () => {
    const { container, rerender } = render(
      <div data-testid="pane"><MessageList messages={[first]} resetKey="c1" /></div>
    );
    scrollIntoView.mockClear();

    scrollPane(container.querySelector('[data-testid="pane"]'), 580);
    rerender(<div data-testid="pane"><MessageList messages={[first, reply]} resetKey="c1" /></div>);

    expect(scrollIntoView).toHaveBeenCalled();
  });

  test('should stop following a new reply once the reader scrolls the pane up', () => {
    const { container, rerender } = render(
      <div data-testid="pane"><MessageList messages={[first]} resetKey="c1" /></div>
    );
    scrollIntoView.mockClear();

    scrollPane(container.querySelector('[data-testid="pane"]'), 100);
    rerender(<div data-testid="pane"><MessageList messages={[first, reply]} resetKey="c1" /></div>);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
