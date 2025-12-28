// package ekalavya

package main

import (
	"log"
	"net/http"
)

func main() {
	initDB()

	http.Handle("/", http.FileServer(http.Dir("./static")))
	http.HandleFunc("/students", addStudent)
	http.HandleFunc("/students/by-date", getStudentsByDate)
	http.HandleFunc("/cabins/vacant", getVacantCabins)
	http.HandleFunc("/students/release", releaseCabin)
	http.HandleFunc("/students/edit", editStudent)
	http.HandleFunc("/students/change-cabin", changeCabin)
	http.HandleFunc("/students/renewals", getMonthlyRenewals)
	http.HandleFunc("/payments", recordPayment)
	http.HandleFunc("/students/by-mobile", getStudentByMobile)
	http.HandleFunc("/students/by-cabin", getStudentByCabin)







	log.Println("Ekalavya Study Hall running on http://localhost:8080")
	http.ListenAndServe(":8080", nil)
}
