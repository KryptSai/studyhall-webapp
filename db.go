package main

import (
	"database/sql"
	"log"
	"os"

	_ "github.com/mattn/go-sqlite3"
)

var db *sql.DB

func initDB() {
	var err error
	db, err = sql.Open("sqlite3", "./ekalavya.db")
	if err != nil {
		log.Fatal(err)
	}

	schema, err := os.ReadFile("schema.sql")
	if err != nil {
		log.Fatal(err)
	}

	_, err = db.Exec(string(schema))
	if err != nil {
		log.Fatal(err)
	}

	// insert cabins 1–110 if empty
	for i := 1; i <= 110; i++ {
		db.Exec("INSERT OR IGNORE INTO cabins(cabin_number) VALUES(?)", i)
	}
}
