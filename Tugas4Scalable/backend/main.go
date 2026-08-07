package main

import (
	"log"
	"net/http"

	"github.com/rs/cors"

	"cap-theorem-backend/internal/api"
)

func main() {
	server := api.NewServer()

	c := cors.New(cors.Options{
		AllowedOrigins:   []string{"http://localhost:3000"},
		AllowedMethods:   []string{"GET", "POST", "OPTIONS"},
		AllowedHeaders:   []string{"Content-Type"},
		AllowCredentials: true,
	})

	handler := c.Handler(server.Router())

	log.Println("CAP Theorem Simulation backend running on :8080")
	log.Fatal(http.ListenAndServe(":8080", handler))
}
