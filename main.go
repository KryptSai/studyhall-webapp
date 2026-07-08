// package ekalavya

package main

import (
	"log"
	"net/http"
	"os"
	"strings"
)

func main() {
	initDB()

	staticFS := http.FileServer(http.Dir("./static"))
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		// Prevent stale UI when static files change during development.
		if r.URL.Path == "/" ||
			strings.HasSuffix(r.URL.Path, ".html") ||
			strings.HasSuffix(r.URL.Path, ".css") ||
			strings.HasSuffix(r.URL.Path, ".js") {
			w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate")
			w.Header().Set("Pragma", "no-cache")
			w.Header().Set("Expires", "0")
		}
		staticFS.ServeHTTP(w, r)
	})
	http.HandleFunc("/students", addStudent)
	http.HandleFunc("/students/by-date", getStudentsByDate)
	http.HandleFunc("/cabins/vacant", getVacantCabins)
	http.HandleFunc("/students/release", releaseCabin)
	http.HandleFunc("/students/edit", editStudent)
	http.HandleFunc("/students/change-cabin", changeCabin)
	http.HandleFunc("/students/renewals", getMonthlyRenewals)
	http.HandleFunc("/students/overdue-dues", getOverdueDues)
	http.HandleFunc("/payments", recordPayment)
	http.HandleFunc("/students/by-mobile", getStudentByMobile)
	http.HandleFunc("/students/by-cabin", getStudentByCabin)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Ekalavya Study Hall running on http://localhost:%s", port)
	if err := http.ListenAndServe(":"+port, nil); err != nil {
		log.Fatal(err)
	}
}
