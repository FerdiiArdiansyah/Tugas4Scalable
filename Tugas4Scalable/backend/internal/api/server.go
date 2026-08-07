package api

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/mux"
	"github.com/gorilla/websocket"

	capEngine "cap-theorem-backend/internal/cap"
	"cap-theorem-backend/internal/network"
	"cap-theorem-backend/internal/node"
	"cap-theorem-backend/internal/replication"
)

// ----- WebSocket Hub -----

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

type Hub struct {
	mu      sync.Mutex
	clients map[*websocket.Conn]bool
}

func newHub() *Hub {
	return &Hub{clients: make(map[*websocket.Conn]bool)}
}

func (h *Hub) register(conn *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.clients[conn] = true
}

func (h *Hub) unregister(conn *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.clients, conn)
}

func (h *Hub) broadcast(event WSEvent) {
	h.mu.Lock()
	defer h.mu.Unlock()
	data, _ := json.Marshal(event)
	for conn := range h.clients {
		if err := conn.WriteMessage(websocket.TextMessage, data); err != nil {
			conn.Close()
			delete(h.clients, conn)
		}
	}
}

// ----- WebSocket Event -----

type WSEvent struct {
	Type      string      `json:"type"`
	Payload   interface{} `json:"payload"`
	Timestamp time.Time   `json:"timestamp"`
}

// ----- Server -----

type Server struct {
	router      *mux.Router
	hub         *Hub
	nodeManager *node.Manager
	network     *network.Network
	replEngine  *replication.Engine
	capEngine   *capEngine.Engine
}

func NewServer() *Server {
	nm := node.NewManager()
	ids := []string{}
	for _, n := range nm.AllNodes() {
		ids = append(ids, n.ID)
	}
	net := network.New(ids)

	s := &Server{
		router:      mux.NewRouter(),
		hub:         newHub(),
		nodeManager: nm,
		network:     net,
		replEngine:  replication.New(),
		capEngine:   capEngine.NewEngine(capEngine.ModeCP),
	}
	s.routes()
	return s
}

func (s *Server) Router() http.Handler {
	return s.router
}

func (s *Server) routes() {
	s.router.HandleFunc("/ws", s.handleWS)
	s.router.HandleFunc("/api/state", s.handleGetState).Methods("GET")
	s.router.HandleFunc("/api/write", s.handleWrite).Methods("POST")
	s.router.HandleFunc("/api/partition", s.handlePartition).Methods("POST")
	s.router.HandleFunc("/api/heal", s.handleHeal).Methods("POST")
	s.router.HandleFunc("/api/sync", s.handleSync).Methods("POST")
	s.router.HandleFunc("/api/mode", s.handleSetMode).Methods("POST")
	s.router.HandleFunc("/api/reset", s.handleReset).Methods("POST")
	s.router.HandleFunc("/api/add-node", s.handleAddNode).Methods("POST")
}

// ----- Helpers -----

func writeJSON(w http.ResponseWriter, status int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func (s *Server) broadcastState(eventType string, extra interface{}) {
	type StatePayload struct {
		Nodes   []node.NodeSnapshot        `json:"nodes"`
		Network map[string]map[string]bool `json:"network"`
		Mode    string                     `json:"mode"`
		Extra   interface{}                `json:"extra,omitempty"`
	}
	s.hub.broadcast(WSEvent{
		Type: eventType,
		Payload: StatePayload{
			Nodes:   s.nodeManager.Snapshots(),
			Network: s.network.GetMatrix(),
			Mode:    string(s.capEngine.Mode),
			Extra:   extra,
		},
		Timestamp: time.Now(),
	})
}

// ----- Handlers -----

func (s *Server) handleWS(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println("WS upgrade error:", err)
		return
	}
	s.hub.register(conn)
	defer func() {
		s.hub.unregister(conn)
		conn.Close()
	}()
	// Send initial state
	s.broadcastState("init", nil)
	// Keep alive
	for {
		if _, _, err := conn.ReadMessage(); err != nil {
			break
		}
	}
}

func (s *Server) handleGetState(w http.ResponseWriter, r *http.Request) {
	type StateResponse struct {
		Nodes   []node.NodeSnapshot        `json:"nodes"`
		Network map[string]map[string]bool `json:"network"`
		Mode    string                     `json:"mode"`
	}
	writeJSON(w, http.StatusOK, StateResponse{
		Nodes:   s.nodeManager.Snapshots(),
		Network: s.network.GetMatrix(),
		Mode:    string(s.capEngine.Mode),
	})
}

func (s *Server) handleWrite(w http.ResponseWriter, r *http.Request) {
	var req struct {
		NodeID string `json:"nodeId"`
		Value  int    `json:"value"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
		return
	}

	targetNode, err := s.nodeManager.GetNode(req.NodeID)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
		return
	}

	partitioned := !s.network.IsFullyConnected()
	reachable := s.network.GetReachableFrom(req.NodeID)
	decision := s.capEngine.Evaluate(partitioned, len(reachable), len(s.nodeManager.AllNodes())-1)

	type WriteResponse struct {
		Decision    capEngine.Decision    `json:"decision"`
		Replication []replication.Message `json:"replication"`
	}

	var replLog []replication.Message
	if decision.Allowed {
		targetNode.SetData(req.Value, "client")
		replLog = s.replEngine.Replicate(req.NodeID, req.Value, s.nodeManager, s.network)
	}

	resp := WriteResponse{Decision: decision, Replication: replLog}
	writeJSON(w, http.StatusOK, resp)
	s.broadcastState("write", resp)
}

func (s *Server) handlePartition(w http.ResponseWriter, r *http.Request) {
	var req struct {
		IsolateNodes []string `json:"isolateNodes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
		return
	}
	brokenLinks := s.network.Partition(req.IsolateNodes)
	resp := map[string]interface{}{
		"message":     fmt.Sprintf("Partitioned: %v isolated", req.IsolateNodes),
		"brokenLinks": brokenLinks,
	}
	writeJSON(w, http.StatusOK, resp)
	s.broadcastState("partition", resp)
}

func (s *Server) handleHeal(w http.ResponseWriter, r *http.Request) {
	s.network.Heal()
	resp := map[string]string{"message": "Network healed. All connections restored."}
	writeJSON(w, http.StatusOK, resp)
	s.broadcastState("heal", resp)
}

func (s *Server) handleSync(w http.ResponseWriter, r *http.Request) {
	log := s.replEngine.Sync(s.nodeManager, s.network)
	resp := map[string]interface{}{
		"message": "Synchronization complete (last-write-wins)",
		"log":     log,
	}
	writeJSON(w, http.StatusOK, resp)
	s.broadcastState("sync", resp)
}

func (s *Server) handleSetMode(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Mode string `json:"mode"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
		return
	}
	switch capEngine.Mode(req.Mode) {
	case capEngine.ModeCP, capEngine.ModeAP:
		s.capEngine.SetMode(capEngine.Mode(req.Mode))
	default:
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "mode must be CP or AP"})
		return
	}
	resp := map[string]string{"mode": req.Mode, "message": fmt.Sprintf("CAP mode set to %s", req.Mode)}
	writeJSON(w, http.StatusOK, resp)
	s.broadcastState("modeChange", resp)
}

func (s *Server) handleReset(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Value int `json:"value"`
	}
	req.Value = 100 // default
	json.NewDecoder(r.Body).Decode(&req)
	s.nodeManager.ResetAll(req.Value)
	s.network.Heal()
	resp := map[string]interface{}{"message": "Simulation reset", "value": req.Value}
	writeJSON(w, http.StatusOK, resp)
	s.broadcastState("reset", resp)
}

func (s *Server) handleAddNode(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ID    string `json:"id"`
		Value int    `json:"value"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
		return
	}
	if err := s.nodeManager.AddNode(req.ID, req.Value); err != nil {
		writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
		return
	}
	if err := s.network.AddNode(req.ID); err != nil {
		writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
		return
	}
	resp := map[string]string{"message": fmt.Sprintf("Node %s added", req.ID)}
	writeJSON(w, http.StatusOK, resp)
	s.broadcastState("addNode", resp)
}
