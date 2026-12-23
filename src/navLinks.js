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
  // `description` is shown on the home page's quick-link cards (Fitz-Net only).
  const links = [{ to: '/status', label: 'Status', description: 'Live health of every service and node.' }];
  if (!authenticated) return links;
  links.push(
    { to: '/liveboard', label: '\u201cThe Board\u201d', description: 'A shared real-time message board.' },
    { to: '/websocket', label: 'WebSocket', description: 'Poke the STOMP connection and watch it reply.' }
  );
  const gated = [
    { to: '/ai', label: 'Matt-GPT', permission: 'AI_USER', description: 'Chat with the self-hosted model fleet.' },
    { to: '/joenet', label: 'Joenet', permission: 'JOENET_USER', description: "Joe's corner of the network." },
    { to: '/marine-park', label: 'Marine-Park', permission: 'MARINE_PARK_GAME', description: 'Play the Unity web build.' },
    {
      to: '/christmas-tree',
      label: 'Christmas Tree',
      permission: 'CHRISTMAS_TREE',
      description: 'Lights, colours and effects for the tree.',
    },
    { to: '/admin', label: 'Admin', permission: 'ADMIN', description: 'Users, permissions and enrollment tokens.' },
  ];
  return links.concat(gated.filter(({ permission }) => hasPermission?.(permission)));
}
