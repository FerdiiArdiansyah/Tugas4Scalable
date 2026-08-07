log
# CAP Theorem Simulator — Project Commands

.PHONY: backend frontend dev

backend:
	cd backend && go run main.go

frontend:
	cd frontend && npm run dev

dev:
	@echo "Starting backend on :8080 and frontend on :3000 ..."
	@cd backend && go run main.go & cd frontend && npm run dev
