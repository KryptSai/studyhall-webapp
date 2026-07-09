package main

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"regexp"
	"strconv"
	"time"
)

// Add new student
func addStudent(w http.ResponseWriter, r *http.Request) {
	var s Student
	json.NewDecoder(r.Body).Decode(&s)

	if s.PaidAmount > s.MonthlyFee {
		http.Error(w, "Paid amount cannot exceed monthly fee", http.StatusBadRequest)
		return
	}

	s.DueAmount = s.MonthlyFee - s.PaidAmount

	// 1️⃣ Validate Indian mobile number
	if !isValidIndianMobile(s.Mobile) {
		http.Error(w, "Invalid Indian mobile number", http.StatusBadRequest)
		return
	}

	tx, err := db.Begin()
	if err != nil {
		http.Error(w, "Failed to start transaction", 500)
		return
	}

	//  Check duplicate student (mobile + date)
	var existingID int
	err = tx.QueryRow(`
		SELECT id FROM students
		WHERE mobile_number = ? AND joining_date = ?
	`, s.Mobile, s.JoiningDate).Scan(&existingID)

	if err == nil {
		tx.Rollback()
		http.Error(w, "Student already exists for this date", http.StatusConflict)
		return
	}

	// Check cabin availability
	var isAllotted bool
	err = tx.QueryRow(
		`SELECT is_allotted FROM cabins WHERE cabin_number = ?`,
		s.Cabin,
	).Scan(&isAllotted)

	if err != nil || isAllotted {
		tx.Rollback()
		http.Error(w, "Cabin already allocated", http.StatusConflict)
		return
	}

	_, err = tx.Exec(`
		INSERT INTO students
		(student_name, mobile_number, cabin_number,
		monthly_fee, amount_paid, due_amount,
		joining_date)
		VALUES (?,?,?,?,?,?,?)
	`,
		s.Name, s.Mobile, s.Cabin,
		s.MonthlyFee, s.PaidAmount, s.DueAmount,
		s.JoiningDate,
	)

	if err != nil {
		tx.Rollback()
		http.Error(w, err.Error(), 500)
		return
	}

	_, err = tx.Exec(
		`UPDATE cabins SET is_allotted = 1 WHERE cabin_number = ?`,
		s.Cabin,
	)
	if err != nil {
		tx.Rollback()
		http.Error(w, err.Error(), 500)
		return
	}

	tx.Commit()
	w.WriteHeader(http.StatusCreated)
}

func isValidIndianMobile(mobile string) bool {
	re := regexp.MustCompile(`^[6-9]\d{9}$`)
	return re.MatchString(mobile)
}

// Get students by date
func getStudentsByDate(w http.ResponseWriter, r *http.Request) {
	date := r.URL.Query().Get("date")

	rows, _ := db.Query(`
	SELECT student_name, mobile_number, cabin_number,
		monthly_fee, amount_paid, due_amount
	FROM students
	WHERE joining_date = ? AND is_active = 1;
	`, date)

	var result []Student
	for rows.Next() {
		var s Student
		rows.Scan(&s.Name, &s.Mobile, &s.Cabin, &s.MonthlyFee)
		result = append(result, s)
	}

	json.NewEncoder(w).Encode(result)
}

func getStudentByMobile(w http.ResponseWriter, r *http.Request) {
	mobile := r.URL.Query().Get("mobile")
	if mobile == "" {
		http.Error(w, "mobile number required", http.StatusBadRequest)
		return
	}

	var s Student
	var joinDateStr string

	err := db.QueryRow(`
		SELECT student_name,
		       mobile_number,
		       cabin_number,
		       monthly_fee,
		       amount_paid,
		       due_amount,
		       DATE(joining_date)
		FROM students
		WHERE mobile_number = ? AND is_active = 1
	`, mobile).Scan(
		&s.Name,
		&s.Mobile,
		&s.Cabin,
		&s.MonthlyFee,
		&s.PaidAmount,
		&s.DueAmount,
		&joinDateStr,
	)

	if err == sql.ErrNoRows {
		json.NewEncoder(w).Encode([]interface{}{})
		return
	}
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}

	s.JoiningDate = joinDateStr

	// Fetch last 4 payments
	pRows, _ := db.Query(`
		SELECT period_start, period_end,
		       monthly_fee, amount_paid, due_amount
		FROM payments
		WHERE student_mobile = ?
		ORDER BY period_start DESC
		LIMIT 4
	`, mobile)

	history := make([]PaymentHistory, 0)
	for pRows.Next() {
		var ph PaymentHistory
		pRows.Scan(
			&ph.PeriodStart,
			&ph.PeriodEnd,
			&ph.MonthlyFee,
			&ph.AmountPaid,
			&ph.DueAmount,
		)
		history = append(history, ph)
	}
	pRows.Close()

	response := []RenewalResponse{
		{
			Student:        s,
			PaymentHistory: history,
		},
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func getStudentByCabin(w http.ResponseWriter, r *http.Request) {
	cabinStr := r.URL.Query().Get("cabin")
	if cabinStr == "" {
		http.Error(w, "cabin number required", http.StatusBadRequest)
		return
	}

	cabin, err := strconv.Atoi(cabinStr)
	if err != nil {
		http.Error(w, "invalid cabin number", http.StatusBadRequest)
		return
	}

	var s Student
	var joinDateStr string

	err = db.QueryRow(`
		SELECT student_name,
		       mobile_number,
		       cabin_number,
		       monthly_fee,
		       amount_paid,
		       due_amount,
		       DATE(joining_date)
		FROM students
		WHERE cabin_number = ?
		  AND is_active = 1
	`, cabin).Scan(
		&s.Name,
		&s.Mobile,
		&s.Cabin,
		&s.MonthlyFee,
		&s.PaidAmount,
		&s.DueAmount,
		&joinDateStr,
	)

	if err == sql.ErrNoRows {
		json.NewEncoder(w).Encode([]interface{}{})
		return
	}
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}

	s.JoiningDate = joinDateStr

	// Fetch last 4 payments
	pRows, _ := db.Query(`
		SELECT period_start, period_end,
		       monthly_fee, amount_paid, due_amount
		FROM payments
		WHERE student_mobile = ?
		ORDER BY period_start DESC
		LIMIT 4
	`, s.Mobile)

	history := make([]PaymentHistory, 0)
	for pRows.Next() {
		var ph PaymentHistory
		pRows.Scan(
			&ph.PeriodStart,
			&ph.PeriodEnd,
			&ph.MonthlyFee,
			&ph.AmountPaid,
			&ph.DueAmount,
		)
		history = append(history, ph)
	}
	pRows.Close()

	response := []RenewalResponse{
		{
			Student:        s,
			PaymentHistory: history,
		},
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

// Get vacant cabins
func getVacantCabins(w http.ResponseWriter, r *http.Request) {
	rows, _ := db.Query(`SELECT cabin_number FROM cabins WHERE is_allotted = 0`)
	var cabins []int
	for rows.Next() {
		var c int
		rows.Scan(&c)
		cabins = append(cabins, c)
	}
	json.NewEncoder(w).Encode(map[string]interface{}{
		"count":  len(cabins),
		"cabins": cabins,
	})
}

func releaseCabin(w http.ResponseWriter, r *http.Request) {
	type ReleaseRequest struct {
		Mobile      string `json:"mobile_number"`
		JoiningDate string `json:"joining_date"`
	}

	var req ReleaseRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	tx, err := db.Begin()
	if err != nil {
		http.Error(w, "Failed to start transaction", 500)
		return
	}

	// 1️⃣ Find active student & cabin
	var cabin int
	err = tx.QueryRow(`
		SELECT cabin_number
		FROM students
		WHERE mobile_number = ? AND joining_date = ? AND is_active = 1
	`, req.Mobile, req.JoiningDate).Scan(&cabin)

	if err == sql.ErrNoRows {
		tx.Rollback()
		http.Error(w, "Active student not found", http.StatusNotFound)
		return
	}

	if err != nil {
		tx.Rollback()
		http.Error(w, err.Error(), 500)
		return
	}

	// 2️⃣ Remove payment history, then delete student record
	_, err = tx.Exec(`
		DELETE FROM payments WHERE student_mobile = ?
	`, req.Mobile)
	if err != nil {
		tx.Rollback()
		http.Error(w, err.Error(), 500)
		return
	}

	_, err = tx.Exec(`
		DELETE FROM students
		WHERE mobile_number = ? AND joining_date = ?
	`, req.Mobile, req.JoiningDate)

	if err != nil {
		tx.Rollback()
		http.Error(w, err.Error(), 500)
		return
	}

	// 3️⃣ Release cabin
	_, err = tx.Exec(`
		UPDATE cabins SET is_allotted = 0 WHERE cabin_number = ?
	`, cabin)

	if err != nil {
		tx.Rollback()
		http.Error(w, err.Error(), 500)
		return
	}

	tx.Commit()
	w.WriteHeader(http.StatusOK)
}

func editStudent(w http.ResponseWriter, r *http.Request) {
	type EditStudentRequest struct {
		MobileOld string `json:"mobile_old"`
		// MobileNew string `json:"mobile_new"`
		Name     string `json:"student_name"`
		Amount   int    `json:"amount_paid"`
		JoinDate string `json:"joining_date"`
	}

	var req EditStudentRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	// // Validate mobile
	// if !isValidIndianMobile(req.MobileNew) {
	// 	http.Error(w, "Invalid Indian mobile number", http.StatusBadRequest)
	// 	return
	// }

	// Ensure student exists and active
	res, err := db.Exec(`
		UPDATE students
		SET student_name = ?,amount_paid = ?
		WHERE mobile_number = ?
		  AND joining_date = ?
		  AND is_active = 1
	`, req.Name, req.Amount, req.MobileOld, req.JoinDate)

	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}

	rows, _ := res.RowsAffected()
	if rows == 0 {
		http.Error(w, "Active student not found", http.StatusNotFound)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func changeCabin(w http.ResponseWriter, r *http.Request) {
	type ChangeCabinRequest struct {
		Mobile      string `json:"mobile_number"`
		JoiningDate string `json:"joining_date"`
		NewCabin    int    `json:"new_cabin"`
	}

	var req ChangeCabinRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	tx, err := db.Begin()
	if err != nil {
		http.Error(w, "Failed to start transaction", 500)
		return
	}

	// 1️⃣ Fetch current cabin of active student
	var oldCabin int
	err = tx.QueryRow(`
		SELECT cabin_number
		FROM students
		WHERE mobile_number = ?
		  AND joining_date = ?
		  AND is_active = 1
	`, req.Mobile, req.JoiningDate).Scan(&oldCabin)

	if err == sql.ErrNoRows {
		tx.Rollback()
		http.Error(w, "Active student not found", http.StatusNotFound)
		return
	}
	if err != nil {
		tx.Rollback()
		http.Error(w, err.Error(), 500)
		return
	}

	// 2️⃣ Check new cabin availability
	var isAllotted bool
	err = tx.QueryRow(`
		SELECT is_allotted FROM cabins WHERE cabin_number = ?
	`, req.NewCabin).Scan(&isAllotted)

	if err != nil {
		tx.Rollback()
		http.Error(w, "Invalid cabin number", http.StatusBadRequest)
		return
	}

	if isAllotted {
		tx.Rollback()
		http.Error(w, "Selected cabin is already allocated", http.StatusConflict)
		return
	}

	// 3️⃣ Update student cabin
	_, err = tx.Exec(`
		UPDATE students
		SET cabin_number = ?
		WHERE mobile_number = ?
		  AND joining_date = ?
		  AND is_active = 1
	`, req.NewCabin, req.Mobile, req.JoiningDate)

	if err != nil {
		tx.Rollback()
		http.Error(w, err.Error(), 500)
		return
	}

	// 4️⃣ Release old cabin
	_, err = tx.Exec(`
		UPDATE cabins SET is_allotted = 0 WHERE cabin_number = ?
	`, oldCabin)

	if err != nil {
		tx.Rollback()
		http.Error(w, err.Error(), 500)
		return
	}

	// 5️⃣ Allocate new cabin
	_, err = tx.Exec(`
		UPDATE cabins SET is_allotted = 1 WHERE cabin_number = ?
	`, req.NewCabin)

	if err != nil {
		tx.Rollback()
		http.Error(w, err.Error(), 500)
		return
	}

	tx.Commit()
	w.WriteHeader(http.StatusOK)
}

func getMonthlyRenewals(w http.ResponseWriter, r *http.Request) {
	inputDateStr := r.URL.Query().Get("date")
	if inputDateStr == "" {
		http.Error(w, "date is required", http.StatusBadRequest)
		return
	}

	inputDate, err := time.Parse("2006-01-02", inputDateStr)
	if err != nil {
		http.Error(w, "invalid date format", http.StatusBadRequest)
		return
	}
	rows, err := db.Query(`
		SELECT student_name,
			mobile_number,
			cabin_number,
			monthly_fee,
			amount_paid,
			due_amount,
			DATE(joining_date)
		FROM students
		WHERE is_active = 1
	`)
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}
	defer rows.Close()

	// // ✅ IMPORTANT: initialize slice
	// result := make([]Student, 0)

	// for rows.Next() {
	// 	var s Student
	// 	var joiningDateStr string

	// 	rows.Scan(
	// 		&s.Name,
	// 		&s.Mobile,
	// 		&s.Cabin,
	// 		&s.MonthlyFee,
	// 		&joiningDateStr,
	// 	)

	// 	joiningDate, _ := time.Parse("2006-01-02", joiningDateStr)

	// 	if isRenewalDue(joiningDate, inputDate) {
	// 		result = append(result, s)
	// 	}
	// }

	// w.Header().Set("Content-Type", "application/json")
	// json.NewEncoder(w).Encode(result)
	response := make([]RenewalResponse, 0)

	for rows.Next() {
		var s Student
		var joinDateStr string

		rows.Scan(
			&s.Name,
			&s.Mobile,
			&s.Cabin,
			&s.MonthlyFee,
			&s.PaidAmount,
			&s.DueAmount,
			&joinDateStr,
		)
		joiningDate, _ := time.Parse("2006-01-02", joinDateStr)

		if !isRenewalDue(joiningDate, inputDate) {
			continue
		}

		// fetch last 4 payments
		pRows, _ := db.Query(`
			SELECT period_start, period_end,
			       monthly_fee, amount_paid, due_amount
			FROM payments
			WHERE student_mobile = ?
			ORDER BY period_start DESC
			LIMIT 4
		`, s.Mobile)

		history := make([]PaymentHistory, 0)
		for pRows.Next() {
			var ph PaymentHistory
			pRows.Scan(
				&ph.PeriodStart,
				&ph.PeriodEnd,
				&ph.MonthlyFee,
				&ph.AmountPaid,
				&ph.DueAmount,
			)
			history = append(history, ph)
		}
		pRows.Close()

		response = append(response, RenewalResponse{
			Student:        s,
			PaymentHistory: history,
		})
	}

	json.NewEncoder(w).Encode(response)
}

func getOverdueDues(w http.ResponseWriter, r *http.Request) {
	inputDateStr := r.URL.Query().Get("date")
	if inputDateStr == "" {
		http.Error(w, "date is required", http.StatusBadRequest)
		return
	}

	inputDate, err := time.Parse("2006-01-02", inputDateStr)
	if err != nil {
		http.Error(w, "invalid date format", http.StatusBadRequest)
		return
	}

	rows, err := db.Query(`
		SELECT student_name,
		       mobile_number,
		       cabin_number,
		       monthly_fee,
		       amount_paid,
		       DATE(joining_date)
		FROM students
		WHERE is_active = 1
	`)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	response := make([]OverdueDueResponse, 0)
	totalDue := 0

	for rows.Next() {
		var name, mobile, joiningDateStr string
		var cabin, monthlyFee, joiningPaid int

		if err := rows.Scan(&name, &mobile, &cabin, &monthlyFee, &joiningPaid, &joiningDateStr); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		joiningDate, err := time.Parse("2006-01-02", joiningDateStr)
		if err != nil {
			continue
		}

		if inputDate.Before(joiningDate) {
			continue
		}

		renewalsDue := renewalCountUpto(joiningDate, inputDate)
		billableMonths := 1 + renewalsDue
		expectedAmount := billableMonths * monthlyFee

		var renewalPaid sql.NullInt64
		err = db.QueryRow(`
			SELECT COALESCE(SUM(amount_paid), 0)
			FROM payments
			WHERE student_mobile = ?
			  AND DATE(period_start) > DATE(?)
			  AND DATE(period_start) <= DATE(?)
		`, mobile, joiningDateStr, inputDateStr).Scan(&renewalPaid)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		totalPaid := joiningPaid + int(renewalPaid.Int64)
		dueAmount := expectedAmount - totalPaid
		if dueAmount <= 0 {
			continue
		}

		response = append(response, OverdueDueResponse{
			Name:      name,
			Mobile:    mobile,
			Cabin:     cabin,
			DueAmount: dueAmount,
		})
		totalDue += dueAmount
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"students":  response,
		"total_due": totalDue,
	})
}

func isRenewalDue(joiningDate, inputDate time.Time) bool {
	// Do not count the joining month itself
	if joiningDate.Year() == inputDate.Year() &&
		joiningDate.Month() == inputDate.Month() {
		return false
	}

	joinDay := joiningDate.Day()

	// Last day of input month
	lastDay := time.Date(
		inputDate.Year(),
		inputDate.Month()+1,
		0,
		0, 0, 0, 0,
		inputDate.Location(),
	).Day()

	expectedDay := joinDay
	if joinDay > lastDay {
		expectedDay = lastDay
	}

	return inputDate.Day() == expectedDay
}

func renewalCountUpto(joiningDate, inputDate time.Time) int {
	if inputDate.Before(joiningDate) {
		return 0
	}

	joinDay := joiningDate.Day()
	count := 0

	monthCursor := time.Date(
		joiningDate.Year(),
		joiningDate.Month()+1,
		1,
		0, 0, 0, 0,
		joiningDate.Location(),
	)

	lastMonth := time.Date(
		inputDate.Year(),
		inputDate.Month(),
		1,
		0, 0, 0, 0,
		inputDate.Location(),
	)

	for !monthCursor.After(lastMonth) {
		lastDay := time.Date(
			monthCursor.Year(),
			monthCursor.Month()+1,
			0,
			0, 0, 0, 0,
			monthCursor.Location(),
		).Day()

		dueDay := joinDay
		if dueDay > lastDay {
			dueDay = lastDay
		}

		dueDate := time.Date(
			monthCursor.Year(),
			monthCursor.Month(),
			dueDay,
			0, 0, 0, 0,
			monthCursor.Location(),
		)

		if !dueDate.After(inputDate) {
			count++
		}

		monthCursor = monthCursor.AddDate(0, 1, 0)
	}

	return count
}

func recordPayment(w http.ResponseWriter, r *http.Request) {
	var p Payment
	if err := json.NewDecoder(r.Body).Decode(&p); err != nil {
		http.Error(w, "Invalid request", 400)
		return
	}

	if p.AmountPaid > p.MonthlyFee {
		http.Error(w, "Paid amount cannot exceed monthly fee", 400)
		return
	}

	// ✅ Ensure student exists & active
	var exists bool
	err := db.QueryRow(`
		SELECT EXISTS(
			SELECT 1 FROM students
			WHERE mobile_number = ? AND is_active = 1
		)
	`, p.Mobile).Scan(&exists)

	if err != nil || !exists {
		http.Error(w, "Active student not found", 404)
		return
	}

	due := p.MonthlyFee - p.AmountPaid

	_, err = db.Exec(`
		INSERT INTO payments
		(student_mobile, period_start, period_end,
		 monthly_fee, amount_paid, due_amount, paid_on)
		VALUES (?, ?, ?, ?, ?, ?, DATE('now'))
	`,
		p.Mobile,
		p.PeriodStart,
		p.PeriodEnd,
		p.MonthlyFee,
		p.AmountPaid,
		due,
	)

	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}

	w.WriteHeader(http.StatusCreated)
}
