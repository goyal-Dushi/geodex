// Package ws implements the real-time alert WebSocket hub (`GET /ws/alerts`).
//
// Concurrency model vs. Node.js:
// Node runs your JS on ONE thread; an `EventEmitter` or `ws` server never has
// two callbacks touching the same Map at the same instant. Go runs goroutines
// (cheap green threads, started with `go fn()`) truly in parallel across CPU
// cores, so shared state needs protection:
//   - Channels (`chan T`) are typed, thread-safe queues — think of an async
//     message queue / `emitter.emit()` where the receiver processes messages
//     one at a time. `ch <- v` sends, `v := <-ch` receives (blocking).
//   - `sync.RWMutex` is a lock: many readers OR one writer at a time.
//
// The Hub's `Run` loop is the single "owner" goroutine that mutates the client
// set in response to register / unregister / broadcast messages.
package ws

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"

	"geofencing-system/backend/internal/models"
)

// WsAlertMessage is the JSON pushed to subscribers. It is a type ALIAS
// (note the `=`) of models.AlertEvent — the same type under a second name,
// like `export type WsAlertMessage = AlertEvent` in TypeScript.
type WsAlertMessage = models.AlertEvent

// AlertBroadcast targets one user's connections with one alert.
type AlertBroadcast struct {
	UserID  string
	Payload WsAlertMessage
}

const (
	writeWait      = 10 * time.Second // max time to write one message
	pongWait       = 60 * time.Second // client must answer a ping within this window
	pingPeriod     = 30 * time.Second // keepalive ping interval (< pongWait)
	maxMessageSize = 1024             // we don't expect client messages; keep reads tiny
	sendBufferSize = 64               // per-client queued messages before it's deemed "slow"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	// Auth is done via the Cognito token in `?token=`, so any origin may connect.
	CheckOrigin: func(r *http.Request) bool { return true },
}

// Client is one connected browser tab.
type Client struct {
	hub    *Hub
	conn   *websocket.Conn
	userID string
	send   chan []byte // buffered outbound queue drained by writePump
}

// Hub tracks connected clients and fans out alerts to the right user.
type Hub struct {
	clients    map[*Client]bool // pointer keys: identity-based, like a JS Set<Client>
	broadcast  chan AlertBroadcast
	register   chan *Client
	unregister chan *Client
	mu         sync.RWMutex
	done       chan struct{} // closed when Run exits (struct{} = zero-byte "signal" type)
}

// NewHub creates an idle hub; start it with `go hub.Run(ctx)`.
func NewHub() *Hub {
	return &Hub{
		clients:    make(map[*Client]bool),
		broadcast:  make(chan AlertBroadcast, 256),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		done:       make(chan struct{}),
	}
}

// Run is the hub's event loop. `select` waits on several channels at once and
// handles whichever is ready first — conceptually like a single
// `emitter.on(...)` dispatcher, but for typed channels. Cancelling ctx (on
// server shutdown) closes every client connection and stops the loop.
func (h *Hub) Run(ctx context.Context) {
	defer close(h.done)
	for {
		select {
		case <-ctx.Done():
			h.mu.Lock()
			for c := range h.clients {
				delete(h.clients, c)
				close(c.send) // writePump sees the closed channel and sends a Close frame
			}
			h.mu.Unlock()
			return

		case c := <-h.register:
			h.mu.Lock()
			h.clients[c] = true
			h.mu.Unlock()
			log.Printf("ws: client connected (user=%s, total=%d)", c.userID, h.ClientCount())

		case c := <-h.unregister:
			h.removeClient(c)

		case msg := <-h.broadcast:
			payload, err := json.Marshal(msg.Payload)
			if err != nil {
				log.Printf("ws: marshal alert: %v", err)
				continue
			}

			var slow []*Client
			h.mu.RLock() // read lock: we only iterate here
			for c := range h.clients {
				if c.userID != msg.UserID {
					continue // tenants only receive their own alerts
				}
				// Non-blocking send: if the client's buffer is full, don't stall
				// the whole hub — mark it for disconnection instead.
				select {
				case c.send <- payload:
				default:
					slow = append(slow, c)
				}
			}
			h.mu.RUnlock()

			for _, c := range slow {
				log.Printf("ws: dropping slow client (user=%s)", c.userID)
				h.removeClient(c)
			}
		}
	}
}

// removeClient deletes a client and closes its send channel exactly once.
func (h *Hub) removeClient(c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock() // unlock runs when the function returns, even on panic
	if _, ok := h.clients[c]; ok {
		delete(h.clients, c)
		close(c.send)
	}
}

// Broadcast queues an alert for every connection owned by userID. Safe to
// call from any goroutine (controllers call it via `go func() {...}()`).
func (h *Hub) Broadcast(userID string, alert WsAlertMessage) {
	select {
	case h.broadcast <- AlertBroadcast{UserID: userID, Payload: alert}:
	case <-h.done: // hub stopped (shutting down): drop silently instead of blocking forever
	}
}

// ClientCount returns the number of connected clients (read-locked).
func (h *Hub) ClientCount() int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.clients)
}

// ServeWS upgrades an already-authenticated HTTP request to a WebSocket and
// starts the client's read/write goroutines. Each connection gets TWO
// goroutines — Go's standard pattern, since a gorilla connection supports one
// concurrent reader and one concurrent writer.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request, userID string) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		// Upgrade already wrote an HTTP error response to the client.
		log.Printf("ws: upgrade failed: %v", err)
		return
	}

	client := &Client{hub: h, conn: conn, userID: userID, send: make(chan []byte, sendBufferSize)}

	select {
	case h.register <- client:
	case <-h.done:
		_ = conn.Close()
		return
	}

	go client.writePump()
	go client.readPump()
}

// readPump consumes inbound frames. We don't expect client messages, but we
// MUST keep reading to process pong / close control frames and to notice
// disconnects promptly.
func (c *Client) readPump() {
	defer func() {
		select {
		case c.hub.unregister <- c:
		case <-c.hub.done:
		}
		_ = c.conn.Close()
	}()

	c.conn.SetReadLimit(maxMessageSize)
	_ = c.conn.SetReadDeadline(time.Now().Add(pongWait))
	c.conn.SetPongHandler(func(string) error {
		// Every pong pushes the deadline forward — a heartbeat timeout.
		return c.conn.SetReadDeadline(time.Now().Add(pongWait))
	})

	for {
		if _, _, err := c.conn.ReadMessage(); err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseNormalClosure) {
				log.Printf("ws: unexpected close (user=%s): %v", c.userID, err)
			}
			return
		}
	}
}

// writePump is the ONLY goroutine that writes to the connection. It drains
// the `send` channel and emits a ping every 30s to keep proxies/load
// balancers from dropping idle connections.
func (c *Client) writePump() {
	ticker := time.NewTicker(pingPeriod) // ≈ setInterval
	defer func() {
		ticker.Stop() // ≈ clearInterval
		_ = c.conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.send:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				// The hub closed our channel: say goodbye politely.
				_ = c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := c.conn.WriteMessage(websocket.TextMessage, message); err != nil {
				return
			}

		case <-ticker.C:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
