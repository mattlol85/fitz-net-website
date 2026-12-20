/** The pages this person can open, in order: the navbar's links and the home page's quick links. */
export function navLinks({ isFitzNet, authenticated, hasPermission }) {
  if (!isFitzNet) {
    return authenticated
      ? [
          { to: '/', label: 'Home', className: 'nav-link--home' },
          { to: '/recipes', label: 'Recipes' },
          { to: '/pantry', label: 'Pantry' },
          { to: '/spider', label: 'Spider' },
        ]
      : [];
  }
  const links = [{ to: '/status', label: 'Status' }];
  if (!authenticated) return links;
  links.push(
    { to: '/liveboard', label: '\u201cThe Board\u201d' },
    { to: '/websocket', label: 'WebSocket' }
  );
  const gated = [
    { to: '/ai', label: 'Matt-GPT', permission: 'AI_USER' },
    { to: '/joenet', label: 'Joenet', permission: 'JOENET_USER' },
    { to: '/marine-park', label: 'Marine-Park', permission: 'MARINE_PARK_GAME' },
    { to: '/christmas-tree', label: 'Christmas Tree', permission: 'CHRISTMAS_TREE' },
    { to: '/admin', label: 'Admin', permission: 'ADMIN' },
  ];
  return links.concat(gated.filter(({ permission }) => hasPermission?.(permission)));
}
