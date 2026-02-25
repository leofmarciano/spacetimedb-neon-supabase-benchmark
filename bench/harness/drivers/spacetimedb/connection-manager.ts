// ============================================================================
// SpacetimeDB WebSocket connection manager
// ============================================================================

/**
 * Manages WebSocket connections to SpacetimeDB.
 * Handles connection lifecycle, reconnection, and multiple connections for concurrency.
 *
 * NOTE: This is a placeholder implementation. The actual implementation
 * depends on the spacetimedb npm package API which may vary by version.
 * The connection details will be filled in when integrating with the real SDK.
 */
export interface SpacetimeConnection {
  uri: string;
  moduleName: string;
  token?: string;
  connected: boolean;
}

export class SpacetimeConnectionManager {
  private uri: string;
  private moduleName: string;
  private token?: string;
  private connections: SpacetimeConnection[] = [];

  constructor(uri: string, moduleName: string, token?: string) {
    this.uri = uri;
    this.moduleName = moduleName;
    this.token = token;
  }

  /** Establish a connection to SpacetimeDB. */
  async connect(): Promise<SpacetimeConnection> {
    const conn: SpacetimeConnection = {
      uri: this.uri,
      moduleName: this.moduleName,
      token: this.token,
      connected: true,
    };
    this.connections.push(conn);
    return conn;
  }

  /** Disconnect all connections. */
  async disconnectAll(): Promise<void> {
    for (const conn of this.connections) {
      conn.connected = false;
    }
    this.connections = [];
  }

  /** Get a connection (round-robin for concurrency). */
  getConnection(): SpacetimeConnection {
    if (this.connections.length === 0) {
      throw new Error('No active connections');
    }
    return this.connections[0];
  }

  /** Health check. */
  async isHealthy(): Promise<boolean> {
    return this.connections.length > 0 && this.connections[0].connected;
  }
}
