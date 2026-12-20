import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import JoenetSubnav, { JoenetSlotContext } from './JoenetSubnav.jsx';

describe('JoenetSubnav', () => {
  let slot;

  afterEach(() => {
    slot?.remove();
    slot = null;
  });

  const makeSlot = () => {
    slot = document.createElement('div');
    document.body.appendChild(slot);
    return slot;
  };

  it('should render the tab bar in place when there is no slot', () => {
    const { container } = render(
      <div data-testid="content">
        <JoenetSubnav>
          <p>Section tabs</p>
        </JoenetSubnav>
      </div>
    );

    expect(container.querySelector('[data-testid="content"]')).toHaveTextContent('Section tabs');
  });

  it('should move the content into the named slot when one is provided', () => {
    const subnav = makeSlot();

    render(
      <JoenetSlotContext.Provider value={{ subnav, keys: null }}>
        <JoenetSubnav>
          <p>Section tabs</p>
        </JoenetSubnav>
      </JoenetSlotContext.Provider>
    );

    expect(subnav).toContainElement(screen.getByText('Section tabs'));
  });

  it('should render in place when the condition does not hold', () => {
    const keys = makeSlot();

    const { container } = render(
      <JoenetSlotContext.Provider value={{ subnav: null, keys }}>
        <div data-testid="content">
          <JoenetSubnav slot="keys" when={false}>
            <p>Key card</p>
          </JoenetSubnav>
        </div>
      </JoenetSlotContext.Provider>
    );

    expect(keys).not.toContainElement(screen.getByText('Key card'));
    expect(container.querySelector('[data-testid="content"]')).toHaveTextContent('Key card');
  });
});
