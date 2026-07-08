package main

type Student struct {
	Name   string `json:"student_name"`
	Mobile string `json:"mobile_number"`
	Cabin  int    `json:"cabin_number"`

	MonthlyFee int `json:"monthly_fee"`
	PaidAmount int `json:"amount_paid"`
	DueAmount  int `json:"due_amount"`

	JoiningDate string `json:"joining_date"`
}

type Payment struct {
	Mobile      string `json:"mobile_number"`
	PeriodStart string `json:"period_start"`
	PeriodEnd   string `json:"period_end"`
	MonthlyFee  int    `json:"monthly_fee"`
	AmountPaid  int    `json:"amount_paid"`
}

type PaymentHistory struct {
	PeriodStart string `json:"period_start"`
	PeriodEnd   string `json:"period_end"`
	MonthlyFee  int    `json:"monthly_fee"`
	AmountPaid  int    `json:"amount_paid"`
	DueAmount   int    `json:"due_amount"`
}

type RenewalResponse struct {
	Student
	PaymentHistory []PaymentHistory `json:"payment_history"`
}

type OverdueDueResponse struct {
	Name      string `json:"student_name"`
	Mobile    string `json:"mobile_number"`
	Cabin     int    `json:"cabin_number"`
	DueAmount int    `json:"due_amount"`
}
