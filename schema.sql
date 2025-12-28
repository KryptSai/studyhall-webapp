CREATE TABLE IF NOT EXISTS students (
    mobile_number TEXT PRIMARY KEY,

    student_name TEXT NOT NULL,
    cabin_number INTEGER NOT NULL,

    monthly_fee INTEGER NOT NULL,
    amount_paid INTEGER NOT NULL,
    due_amount INTEGER NOT NULL,

    joining_date DATE NOT NULL,
    left_date DATE,
    is_active BOOLEAN DEFAULT 1
);


CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    student_mobile TEXT NOT NULL,

    period_start DATE NOT NULL,
    period_end DATE NOT NULL,

    monthly_fee INTEGER NOT NULL,
    amount_paid INTEGER NOT NULL,
    due_amount INTEGER NOT NULL,

    paid_on DATE,

    FOREIGN KEY (student_mobile)
        REFERENCES students(mobile_number)
);








CREATE TABLE IF NOT EXISTS cabins (
    cabin_number INTEGER PRIMARY KEY,
    is_allotted BOOLEAN DEFAULT 0
);
