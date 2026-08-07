package network

import (
	"fmt"
	"sync"
)

// Network manages connectivity between nodes using an adjacency matrix
type Network struct {
	mu          sync.RWMutex
	nodeIDs     []string
	connections map[string]map[string]bool // connections[a][b] = can communicate
}

func New(nodeIDs []string) *Network {
	net := &Network{
		nodeIDs:     append([]string{}, nodeIDs...),
		connections: make(map[string]map[string]bool),
	}
	// Initialize all nodes as fully connected
	for _, a := range nodeIDs {
		net.connections[a] = make(map[string]bool)
		for _, b := range nodeIDs {
			net.connections[a][b] = true
		}
	}
	return net
}

// CanCommunicate returns true if node a can send messages to node b
func (n *Network) CanCommunicate(from, to string) bool {
	n.mu.RLock()
	defer n.mu.RUnlock()
	if from == to {
		return true
	}
	row, ok := n.connections[from]
	if !ok {
		return false
	}
	return row[to]
}

// Partition isolates a set of nodes from the rest
// Returns the list of broken links as string pairs
func (n *Network) Partition(isolatedNodes []string) [][]string {
	n.mu.Lock()
	defer n.mu.Unlock()

	isolatedSet := make(map[string]bool)
	for _, id := range isolatedNodes {
		isolatedSet[id] = true
	}

	var brokenLinks [][]string
	for _, a := range n.nodeIDs {
		for _, b := range n.nodeIDs {
			if a == b {
				continue
			}
			// If one is isolated and the other is not → break link
			if isolatedSet[a] != isolatedSet[b] {
				if n.connections[a][b] {
					brokenLinks = append(brokenLinks, []string{a, b})
				}
				n.connections[a][b] = false
				n.connections[b][a] = false
			}
		}
	}
	return brokenLinks
}

// Heal restores all connections
func (n *Network) Heal() {
	n.mu.Lock()
	defer n.mu.Unlock()
	for _, a := range n.nodeIDs {
		for _, b := range n.nodeIDs {
			n.connections[a][b] = true
		}
	}
}

// GetMatrix returns the current connection matrix as a snapshot
func (n *Network) GetMatrix() map[string]map[string]bool {
	n.mu.RLock()
	defer n.mu.RUnlock()
	snapshot := make(map[string]map[string]bool)
	for a, row := range n.connections {
		snapshot[a] = make(map[string]bool)
		for b, v := range row {
			snapshot[a][b] = v
		}
	}
	return snapshot
}

// AddNode adds a new node and connects it to all existing nodes
func (n *Network) AddNode(id string) error {
	n.mu.Lock()
	defer n.mu.Unlock()
	for _, existing := range n.nodeIDs {
		if existing == id {
			return fmt.Errorf("node %s already in network", id)
		}
	}
	n.nodeIDs = append(n.nodeIDs, id)
	n.connections[id] = make(map[string]bool)
	for _, existing := range n.nodeIDs {
		n.connections[id][existing] = true
		n.connections[existing][id] = true
	}
	return nil
}

// GetReachableFrom returns all nodes reachable from the given node
func (n *Network) GetReachableFrom(fromID string) []string {
	n.mu.RLock()
	defer n.mu.RUnlock()
	var reachable []string
	for _, id := range n.nodeIDs {
		if id != fromID && n.connections[fromID][id] {
			reachable = append(reachable, id)
		}
	}
	return reachable
}

// IsFullyConnected returns true if all nodes can reach all other nodes
func (n *Network) IsFullyConnected() bool {
	n.mu.RLock()
	defer n.mu.RUnlock()
	for _, a := range n.nodeIDs {
		for _, b := range n.nodeIDs {
			if a != b && !n.connections[a][b] {
				return false
			}
		}
	}
	return true
}

// NodeIDs returns the list of node IDs tracked by this network
func (n *Network) NodeIDs() []string {
	n.mu.RLock()
	defer n.mu.RUnlock()
	return append([]string{}, n.nodeIDs...)
}
