/**
 * ProTrack365 – GT06 Backend Configuration
 * ==========================================
 * Central configuration for TCP server, future API, and database paths.
 */

module.exports = {
  // GT06 TCP Ingestion Server
  tcp: {
    host: '0.0.0.0',
    port: 5023,                   // Standard GT06 port
    idleTimeoutMs: 5 * 60 * 1000, // Drop silent connections after 5 min
    maxConnections: 200,
  },

  // REST API + WebSocket (Phase 2 – placeholder)
  api: {
    host: '0.0.0.0',
    port: 5024,
  },

  // SQLite database (Phase 2 – placeholder)
  database: {
    path: './server/data/protrack.db',
  },

  // Logging
  log: {
    level: 'info',   // 'debug' | 'info' | 'warn' | 'error'
    timestamps: true,
  },
};
