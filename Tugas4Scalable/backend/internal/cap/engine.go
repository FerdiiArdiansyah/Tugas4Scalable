package cap

// Mode represents a CAP theorem trade-off mode
type Mode string

const (
	ModeCP Mode = "CP" // Consistency + Partition Tolerance
	ModeAP Mode = "AP" // Availability + Partition Tolerance
)

// Decision contains the result of evaluating a write request
type Decision struct {
	Mode        Mode   `json:"mode"`
	Allowed     bool   `json:"allowed"`
	Reason      string `json:"reason"`
	Partitioned bool   `json:"partitioned"`
}

// Engine decides whether a write should proceed based on CAP mode and network state
type Engine struct {
	Mode Mode
}

func NewEngine(mode Mode) *Engine {
	return &Engine{Mode: mode}
}

// Evaluate returns a Decision for a write request given whether a partition exists
func (e *Engine) Evaluate(partitionExists bool, reachableCount, totalCount int) Decision {
	if !partitionExists {
		return Decision{
			Mode:        e.Mode,
			Allowed:     true,
			Reason:      "Network is healthy. All nodes reachable.",
			Partitioned: false,
		}
	}

	switch e.Mode {
	case ModeCP:
		return Decision{
			Mode:        ModeCP,
			Allowed:     false,
			Reason:      "CP mode: Network partition detected. Write aborted to preserve consistency.",
			Partitioned: true,
		}
	case ModeAP:
		return Decision{
			Mode:        ModeAP,
			Allowed:     true,
			Reason:      "AP mode: Partition detected but write accepted. Data may be temporarily inconsistent.",
			Partitioned: true,
		}
	default:
		return Decision{
			Mode:        e.Mode,
			Allowed:     false,
			Reason:      "Unknown CAP mode.",
			Partitioned: partitionExists,
		}
	}
}

func (e *Engine) SetMode(mode Mode) {
	e.Mode = mode
}
