package node

import (
	"fmt"
	"sync"
	"time"
)

// Node represents a single distributed node in the simulation
type Node struct {
	mu          sync.RWMutex
	ID          string    `json:"id"`
	Data        int       `json:"data"`
	Online      bool      `json:"online"`
	PartitionID int       `json:"partitionId"`
	LastUpdated time.Time `json:"lastUpdated"`
	UpdatedBy   string    `json:"updatedBy"`
}

func New(id string, initialData int) *Node {
	return &Node{
		ID:          id,
		Data:        initialData,
		Online:      true,
		PartitionID: 0,
		LastUpdated: time.Now(),
		UpdatedBy:   "init",
	}
}

func (n *Node) SetData(value int, source string) {
	n.mu.Lock()
	defer n.mu.Unlock()
	n.Data = value
	n.LastUpdated = time.Now()
	n.UpdatedBy = source
}

func (n *Node) GetData() (int, time.Time) {
	n.mu.RLock()
	defer n.mu.RUnlock()
	return n.Data, n.LastUpdated
}

func (n *Node) SetOnline(online bool) {
	n.mu.Lock()
	defer n.mu.Unlock()
	n.Online = online
}

func (n *Node) IsOnline() bool {
	n.mu.RLock()
	defer n.mu.RUnlock()
	return n.Online
}

func (n *Node) Snapshot() NodeSnapshot {
	n.mu.RLock()
	defer n.mu.RUnlock()
	return NodeSnapshot{
		ID:          n.ID,
		Data:        n.Data,
		Online:      n.Online,
		PartitionID: n.PartitionID,
		LastUpdated: n.LastUpdated,
		UpdatedBy:   n.UpdatedBy,
	}
}

// NodeSnapshot is a read-only copy for JSON serialization
type NodeSnapshot struct {
	ID          string    `json:"id"`
	Data        int       `json:"data"`
	Online      bool      `json:"online"`
	PartitionID int       `json:"partitionId"`
	LastUpdated time.Time `json:"lastUpdated"`
	UpdatedBy   string    `json:"updatedBy"`
}

// Manager holds all nodes in the simulation
type Manager struct {
	mu    sync.RWMutex
	nodes map[string]*Node
	order []string
}

func NewManager() *Manager {
	m := &Manager{
		nodes: make(map[string]*Node),
	}
	// Initialize with 3 default nodes
	for _, id := range []string{"A", "B", "C"} {
		n := New(id, 100)
		m.nodes[id] = n
		m.order = append(m.order, id)
	}
	return m
}

func (m *Manager) GetNode(id string) (*Node, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	n, ok := m.nodes[id]
	if !ok {
		return nil, fmt.Errorf("node %s not found", id)
	}
	return n, nil
}

func (m *Manager) AllNodes() []*Node {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var result []*Node
	for _, id := range m.order {
		result = append(result, m.nodes[id])
	}
	return result
}

func (m *Manager) Snapshots() []NodeSnapshot {
	nodes := m.AllNodes()
	var snaps []NodeSnapshot
	for _, n := range nodes {
		snaps = append(snaps, n.Snapshot())
	}
	return snaps
}

func (m *Manager) AddNode(id string, initialData int) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, exists := m.nodes[id]; exists {
		return fmt.Errorf("node %s already exists", id)
	}
	m.nodes[id] = New(id, initialData)
	m.order = append(m.order, id)
	return nil
}

func (m *Manager) ResetAll(value int) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	for _, n := range m.nodes {
		n.SetData(value, "reset")
		n.SetOnline(true)
		n.mu.Lock()
		n.PartitionID = 0
		n.mu.Unlock()
	}
}
