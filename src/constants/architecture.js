/**
 * Fitz-Net platform architecture — the data behind the impact map on the
 * Status page.
 *
 * The map reads left to right along the request path: entry points → front
 * end → services → backends and third parties. Every node has a `slot` in
 * that grid. Hosting (Proxmox, its VMs, the Pi) is drawn as lanes underneath.
 *
 * Edges point from caller to callee, so `from` depends on `to`: if `to` goes
 * down, `from` loses whatever the edge's `effect` describes. Edges marked
 * `impact: false` are drawn but don't carry impact (the dependency is already
 * expressed the other way round).
 *
 * Links are drawn from the real cross-repo contracts:
 *   - fitz-net-website → fitz-net-api over REST, and → GamerBell over WebSocket
 *     directly (WebSocketButton.jsx), NOT via the API.
 *   - GamerBell is stateless and has no link to fitz-net-api at all.
 *   - GamerBell pulls firmware.bin from GitHub Releases and serves it OTA.
 *   - Fitz-Bot is its own island: JDA to Discord, REST to Radarr/Sonarr.
 */

export const NODE_TYPES = {
  FRONTEND: 'frontend',
  API_SERVER: 'api_server',
  BELL_RELAY: 'bell_relay',
  FIRMWARE: 'firmware',
  BOT: 'bot',
  DATABASE: 'database',
  AI_NODES: 'ai_nodes',
  EXTERNAL: 'external',
  PROXMOX_HOST: 'proxmox_host',
  RASPBERRY_PI: 'raspberry_pi',
  VM: 'vm',
};

export const NODE_STATUS = {
  ONLINE: 'ONLINE',
  DEGRADED: 'DEGRADED',
  OFFLINE: 'OFFLINE',
  UNKNOWN: 'UNKNOWN',
  INFERRED_ONLINE: 'INFERRED_ONLINE',
  INFERRED_UNKNOWN: 'INFERRED_UNKNOWN',
  UNMONITORED: 'UNMONITORED',
  EXTERNAL: 'EXTERNAL',
};

export const STATUS_LABEL = {
  [NODE_STATUS.ONLINE]: 'Online',
  [NODE_STATUS.DEGRADED]: 'Degraded',
  [NODE_STATUS.OFFLINE]: 'Offline',
  [NODE_STATUS.UNKNOWN]: 'Unknown',
  [NODE_STATUS.INFERRED_ONLINE]: 'Reachable (inferred)',
  [NODE_STATUS.INFERRED_UNKNOWN]: 'Unreachable (inferred)',
  [NODE_STATUS.UNMONITORED]: 'Not monitored',
  [NODE_STATUS.EXTERNAL]: 'External service',
};

/**
 * Link types. The line colour encodes the *protocol*; whether it flows encodes
 * *liveness*, so the two pieces of information never fight.
 */
export const LINK_KINDS = {
  http: { label: 'REST / HTTP', color: '#38bdf8' },
  ws: { label: 'WebSocket', color: '#a78bfa' },
  ota: { label: 'OTA firmware', color: '#fbbf24' },
  db: { label: 'Database', color: '#34d399' },
  external: { label: 'External API', color: '#f472b6' },
  hosts: { label: 'Hypervisor hosts VM', color: '#e57000', hosting: true },
  deployedOn: { label: 'Runs on host', color: '#c51a4a', hosting: true },
};

/** Map columns, left to right along the request path. */
export const MAP_COLUMNS = ['Entry points', 'Front end', 'Services', 'Backends & third parties'];

/** Visitors aren't a system we run, but every web request starts with them. */
export const VISITORS = {
  id: 'visitors',
  label: 'Visitors',
  slot: { col: 1, row: 1 },
  detail: { role: 'Anyone opening fitznet.org in a browser' },
};

export const ARCHITECTURE_NODES = [
  // ---- Edge tier: devices we own + third-party systems we depend on --------
  {
    id: 'esp32-bell',
    label: 'ESP32 Bell',
    type: NODE_TYPES.FIRMWARE,
    slot: { col: 1, row: 3 },
    statusSource: { kind: 'inferred', from: 'gamerbell', rule: 'ota-reachable' },
    detail: {
      repo: 'Esp32FitznetBell',
      role: 'ESP32 bell button — WS2812B ring, OLED, OTA self-flash',
      facts: [
        'Button GPIO 13, 12-LED ring GPIO 5, OLED on I²C 21/22',
        'Sends PRESSED / RELEASED over wss to GamerBell /ws',
        'Polls GET /count every 10s, checks OTA every 60s',
      ],
    },
  },
  {
    id: 'github-releases',
    label: 'GitHub Releases',
    type: NODE_TYPES.EXTERNAL,
    slot: { col: 4, row: 3 },
    accent: 0xa1a1aa,
    statusSource: { kind: 'external' },
    detail: {
      role: 'Source of firmware.bin for OTA updates',
      facts: ['mattlol85/Esp32FitznetBell releases', 'Cut a release → every bell self-updates'],
    },
  },
  {
    id: 'discord',
    label: 'Discord',
    type: NODE_TYPES.EXTERNAL,
    slot: { col: 4, row: 4 },
    accent: 0x5865f2,
    statusSource: { kind: 'external' },
    detail: { role: 'Gateway Fitz-Bot connects to via JDA' },
  },
  {
    id: 'joenet-media',
    label: 'Radarr / Sonarr',
    type: NODE_TYPES.EXTERNAL,
    slot: { col: 4, row: 5 },
    accent: 0xf59e0b,
    statusSource: { kind: 'external' },
    detail: {
      role: 'JoeNet media stack Fitz-Bot drives',
      facts: ['Radarr :7878 (movies)', 'Sonarr :8989 (TV)'],
    },
  },

  // ---- App tier -----------------------------------------------------------
  {
    id: 'fitz-net-website',
    label: 'fitz-net-website',
    type: NODE_TYPES.FRONTEND,
    slot: { col: 2, row: 1 },
    statusSource: { kind: 'actuator', configName: 'fitz-net-website' },
    detail: {
      repo: 'fitz-net-website',
      role: 'React 19 + Vite SPA (this app)',
      facts: ['Calls fitz-net-api over REST', 'Opens its own WebSocket to GamerBell'],
    },
  },
  {
    id: 'fitz-net-api',
    label: 'fitz-net-api',
    type: NODE_TYPES.API_SERVER,
    slot: { col: 3, row: 1 },
    statusSource: { kind: 'actuator', configName: 'fitz-net-api' },
    detail: {
      repo: 'fitz-net-api',
      role: 'Java 21 / Spring Boot 3.4 REST backend',
      facts: [
        '/user/create, /login, /readAll, /delete',
        '/node/register, /node/heartbeat, /node/list',
        'JWT auth, MongoDB persistence, Prometheus metrics',
      ],
    },
  },
  {
    id: 'gamerbell',
    label: 'GamerBell',
    type: NODE_TYPES.BELL_RELAY,
    slot: { col: 3, row: 3 },
    statusSource: { kind: 'actuator', configName: 'gamerbell' },
    detail: {
      repo: 'GamerBell',
      role: 'Stateless WebSocket relay + OTA firmware server',
      facts: [
        '/ws — broadcasts button events to every session',
        'GET /count — active session count',
        'GET /api/firmware/latest — streams .bin, 304 when current',
        'POST /api/devices/log — device telemetry into Loki',
        'No database by design — sessions are in-memory',
      ],
    },
  },
  {
    id: 'fitz-bot',
    label: 'Fitz-Bot',
    type: NODE_TYPES.BOT,
    slot: { col: 3, row: 4 },
    statusSource: { kind: 'unmonitored' },
    detail: {
      repo: 'Fitz-Bot',
      role: 'Discord bot (JDA 5) — voice milestones, media requests',
      facts: [
        'Radarr / Sonarr download commands',
        'Thymeleaf dashboard + actuator',
        'Runs on its own Raspberry Pi, not the Proxmox box',
        'No health endpoint wired up to this page yet',
      ],
    },
  },

  // ---- Data tier ----------------------------------------------------------
  {
    id: 'mongo',
    label: 'MongoDB',
    type: NODE_TYPES.DATABASE,
    slot: { col: 4, row: 1 },
    statusSource: {
      kind: 'nested-health',
      configName: 'fitz-net-api',
      path: ['components', 'mongo'],
      fallbackPath: ['components', 'mongoHealth'],
    },
    detail: {
      role: "fitz-net-api's datastore — users and AI node registry",
      facts: ['Health surfaced through the API actuator, not probed directly'],
    },
  },
  {
    id: 'ai-nodes',
    label: 'AI Worker Nodes',
    type: NODE_TYPES.AI_NODES,
    slot: { col: 4, row: 2 },
    statusSource: { kind: 'fleet' },
    jumpToAiNodes: true,
    detail: {
      role: 'GPU workers that register with fitz-net-api and heartbeat',
      facts: [
        'Enrolled via /node/enrollment-token',
        'Healthy while at least one worker is online — full roster in the fleet below',
      ],
    },
  },
];

export const ARCHITECTURE_EDGES = [
  { from: 'visitors', to: 'fitz-net-website', kind: 'http', note: 'browse fitznet.org', effect: 'the whole site' },
  {
    from: 'fitz-net-website',
    to: 'fitz-net-api',
    kind: 'http',
    note: '/user/*, /node/list',
    effect: 'sign-in, accounts and the AI node list',
  },
  { from: 'fitz-net-website', to: 'gamerbell', kind: 'ws', note: '/ws — button events', effect: 'the live bell button' },
  {
    from: 'esp32-bell',
    to: 'gamerbell',
    kind: 'ws',
    note: 'PRESSED/RELEASED, /count, device logs',
    effect: 'bell presses and OTA updates',
  },
  { from: 'gamerbell', to: 'github-releases', kind: 'ota', note: 'pulls firmware.bin', effect: 'new firmware for OTA' },
  { from: 'gamerbell', to: 'esp32-bell', kind: 'ota', note: 'serves OTA update', impact: false },
  {
    from: 'fitz-net-api',
    to: 'mongo',
    kind: 'db',
    note: 'Spring Data MongoDB',
    effect: 'everything that reads or writes users and nodes',
  },
  {
    from: 'fitz-net-api',
    to: 'ai-nodes',
    kind: 'http',
    note: 'register / heartbeat / list',
    effect: 'AI chat — no GPU worker to run on',
  },
  { from: 'fitz-bot', to: 'discord', kind: 'external', note: 'JDA gateway', effect: 'the bot being online in Discord' },
  {
    from: 'fitz-bot',
    to: 'joenet-media',
    kind: 'external',
    note: 'Radarr :7878 / Sonarr :8989',
    effect: 'movie and TV download requests',
  },
];

// ---- Hosting: what everything runs on (drawn as lanes under the map) -------

export const PROXMOX_NODE = {
  id: 'proxmox',
  label: 'Proxmox VE',
  type: NODE_TYPES.PROXMOX_HOST,
  statusSource: { kind: 'unmonitored' },
  detail: {
    role: 'Hypervisor host — the Docker stack and the game-server VM run on this box',
  },
};

/** Fitz-Bot lives on its own little box, off to the side of the hypervisor. */
export const RASPBERRY_PI_NODE = {
  id: 'raspberry-pi',
  label: 'Raspberry Pi',
  type: NODE_TYPES.RASPBERRY_PI,
  statusSource: { kind: 'unmonitored' },
  detail: {
    role: 'Single-board host dedicated to Fitz-Bot',
    facts: [
      'Runs the Fitz-Bot Discord service',
      'Separate physical machine from the Proxmox host',
    ],
  },
};

export const VM_NODES = [
  {
    id: 'vm-docker',
    label: 'docker-vm',
    type: NODE_TYPES.VM,
    statusSource: { kind: 'unmonitored' },
    dockerStack: ['fitz-net-website', 'fitz-net-api', 'gamerbell', 'mongo'],
    detail: { role: 'Runs the Fitz-Net Docker stack' },
  },
  {
    id: 'vm-gameserver',
    label: 'game-server-vm',
    type: NODE_TYPES.VM,
    statusSource: { kind: 'unmonitored' },
    dockerStack: [],
    detail: { role: 'Test VM — provisioned but currently running nothing' },
  },
];

export const INFRA_EDGES = [
  ...VM_NODES.map((vm) => ({
    from: 'proxmox',
    to: vm.id,
    kind: 'hosts',
    impact: false,
  })),
  { from: 'fitz-bot', to: 'raspberry-pi', kind: 'deployedOn', note: 'deployed on this Pi', impact: false },
];

/**
 * Hosting dependencies, dependent first: if a host goes down, everything on it
 * goes with it. Derived from the VM stacks so the two can't drift apart.
 */
export const HOSTING_DEPENDENCIES = [
  ...VM_NODES.map((vm) => ({ from: vm.id, to: 'proxmox', effect: `everything in ${vm.label}` })),
  ...VM_NODES.flatMap((vm) =>
    vm.dockerStack.map((serviceId) => ({ from: serviceId, to: vm.id, effect: `its container in ${vm.label}` }))
  ),
  { from: 'fitz-bot', to: 'raspberry-pi', effect: 'the machine it runs on' },
];

/** Every system on the Status page (visitors are drawn, but aren't a system). */
export const ALL_NODES = [...ARCHITECTURE_NODES, PROXMOX_NODE, RASPBERRY_PI_NODE, ...VM_NODES];

export const ALL_EDGES = [...ARCHITECTURE_EDGES, ...INFRA_EDGES];
