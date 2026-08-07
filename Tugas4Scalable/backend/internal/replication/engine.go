package replication

import (
	"fmt"
	"time"

	"cap-theorem-backend/internal/network"
	"cap-theorem-backend/internal/node"
)

// Message represents a replication event log entry
type Message struct {
	From      string    `json:"from"`
	To        string    `json:"to"`
	Value     int       `json:"value"`
	Success   bool      `json:"success"`
	Timestamp time.Time `json:"timestamp"`
	Note      string    `json:"note"`
}

// Engine handles replicating writes across nodes
type Engine struct{}

func New() *Engine {
	return &Engine{}
}

// Replicate attempts to propagate a value from the source node to all reachable nodes.
// Returns a log of replication messages.
func (e *Engine) Replicate(
	sourceID string,
	value int,
	nodeManager *node.Manager,
	net *network.Network,
) []Message {
	var log []Message
	reachable := net.GetReachableFrom(sourceID)

	for _, targetID := range reachable {
		target, err := nodeManager.GetNode(targetID)
		if err != nil {
			log = append(log, Message{
				From:      sourceID,
				To:        targetID,
				Value:     value,
				Success:   false,
				Timestamp: time.Now(),
				Note:      fmt.Sprintf("Node not found: %v", err),
			})
			continue
		}
		target.SetData(value, fmt.Sprintf("replication from %s", sourceID))
		log = append(log, Message{
			From:      sourceID,
			To:        targetID,
			Value:     value,
			Success:   true,
			Timestamp: time.Now(),
			Note:      "Replicated successfully",
		})
	}
	return log
}

// Sync performs a "last-write-wins" sync across all nodes.
// The node with the most recent update propagates its data to all reachable nodes.
func (e *Engine) Sync(
	nodeManager *node.Manager,
	net *network.Network,
) []Message {
	var log []Message
	nodes := nodeManager.AllNodes()

	// Find the node with the most recent update
	var latestNode *node.Node
	var latestTime time.Time

	for _, n := range nodes {
		_, t := n.GetData()
		if latestNode == nil || t.After(latestTime) {
			latestNode = n
			latestTime = t
		}
	}

	if latestNode == nil {
		return log
	}

	latestData, _ := latestNode.GetData()

	// Propagate latest value to all reachable nodes from latestNode
	reachable := net.GetReachableFrom(latestNode.ID)
	for _, targetID := range reachable {
		target, err := nodeManager.GetNode(targetID)
		if err != nil {
			continue
		}
		currentData, _ := target.GetData()
		if currentData != latestData {
			target.SetData(latestData, fmt.Sprintf("sync from %s", latestNode.ID))
			log = append(log, Message{
				From:      latestNode.ID,
				To:        targetID,
				Value:     latestData,
				Success:   true,
				Timestamp: time.Now(),
				Note:      fmt.Sprintf("Synced (overwritten %d → %d via last-write-wins)", currentData, latestData),
			})
		}
	}

	if len(log) == 0 {
		log = append(log, Message{
			From:      latestNode.ID,
			To:        "all",
			Value:     latestData,
			Success:   true,
			Timestamp: time.Now(),
			Note:      "All reachable nodes already consistent",
		})
	}
	return log
}
