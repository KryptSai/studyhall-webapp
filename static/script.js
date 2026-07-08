const studentsEl = document.getElementById("students");
const vacancyEl = document.getElementById("vacancy");

let editOldMobile = "";
let editJoinDate = "";
let changeMobile = "";
let changeJoinDate = "";
let lastSearchType = "";
let lastSearchValue = "";
let renewalDateEl;
let renewalsEl;
let overdueDateEl;
let overdueStudentsEl;
let overdueTotalEl;

function toast(message, isError = false) {
  const el = document.createElement("div");
  el.className = "toast" + (isError ? " error" : "");
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function addStudent() {
  const nameInput = document.getElementById("name");
  const mobileInput = document.getElementById("mobile");
  const cabinInput = document.getElementById("cabin");
  const feeInput = document.getElementById("monthlyFee");
  const paidInput = document.getElementById("amount");
  const dateInput = document.getElementById("date");

  const mobile = mobileInput.value.trim();
  const monthlyFee = parseInt(feeInput.value);
  const paidAmount = parseInt(paidInput.value);

  if (!isValidIndianMobile(mobile)) {
    toast("Please enter a valid Indian 10-digit mobile number", true);
    return;
  }

  if (isNaN(monthlyFee) || isNaN(paidAmount)) {
    toast("Please enter monthly fee and amount paid", true);
    return;
  }

  if (paidAmount > monthlyFee) {
    toast("Paid amount cannot exceed monthly fee", true);
    return;
  }

  fetch("/students", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      student_name: nameInput.value,
      mobile_number: mobile,
      cabin_number: parseInt(cabinInput.value),
      monthly_fee: monthlyFee,
      amount_paid: paidAmount,
      joining_date: dateInput.value,
    }),
  }).then((res) => {
    if (!res.ok) {
      return res.text().then((msg) => toast(msg, true));
    }
    toast("Student added successfully");
    loadVacantCabins();
    fetchVacancy();
    nameInput.value = "";
    mobileInput.value = "";
    paidInput.value = "";
  });
}

function renderStudentItem(s) {
  let historyHtml = "";
  if (s.payment_history && s.payment_history.length > 0) {
    historyHtml = `
      <div class="payment-history">
        <div class="payment-history-title">Payment History (Last 4 Months)</div>
        ${s.payment_history
          .map(
            (p) =>
              `${formatPeriod(p.period_start, p.period_end)} | Fee: ₹${p.monthly_fee} | Paid: ₹${p.amount_paid} | Due: ₹${p.due_amount}`
          )
          .join("<br>")}
      </div>`;
  } else {
    historyHtml = '<div class="payment-history"><em>No payment history</em></div>';
  }

  return `
    <li class="student-item">
      <div class="student-header">
        <span class="student-name">${escapeHtml(s.student_name)}</span>
        <span class="student-meta">
          <span>📞 ${s.mobile_number}</span>
          <span>Cabin ${s.cabin_number}</span>
        </span>
      </div>
      ${historyHtml}
      <div class="student-actions">
        <button class="btn btn-secondary" onclick="showEditForm('${escapeJs(s.student_name)}', '${s.mobile_number}', ${s.amount_paid}, '${escapeJs(s.joining_date || "")}')">Edit</button>
        <button class="btn btn-danger" onclick="vacateStudent('${s.mobile_number}', '${escapeJs(s.joining_date || "")}')">Vacate</button>
        <button class="btn btn-outline" onclick="showChangeCabin('${s.mobile_number}', '${escapeJs(s.joining_date || "")}')">Change Cabin</button>
      </div>
    </li>`;
}

function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

function escapeJs(s) {
  return (s || "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function fetchStudentByCabin() {
  const cabin = parseInt(document.getElementById("searchCabin").value);

  if (isNaN(cabin)) {
    toast("Enter valid cabin number", true);
    return;
  }

  lastSearchType = "cabin";
  lastSearchValue = cabin;

  fetch("/students/by-cabin?cabin=" + cabin)
    .then((res) => res.json())
    .then((data) => {
      studentsEl.innerHTML = "";
      studentsEl.classList.remove("student-list");
      studentsEl.classList.add("student-list");

      if (!Array.isArray(data) || data.length === 0) {
        studentsEl.innerHTML = '<li class="empty-state">No active student in this cabin</li>';
        return;
      }

      data.forEach((s) => {
        studentsEl.innerHTML += renderStudentItem(s);
      });
    });
}

function fetchStudentByMobile() {
  const mobile = document.getElementById("searchMobile").value.trim();
  if (!isValidIndianMobile(mobile)) {
    toast("Enter valid Indian mobile number", true);
    return;
  }

  lastSearchType = "mobile";
  lastSearchValue = mobile;

  fetch("/students/by-mobile?mobile=" + encodeURIComponent(mobile))
    .then((res) => res.json())
    .then((data) => {
      studentsEl.innerHTML = "";
      studentsEl.classList.remove("student-list");
      studentsEl.classList.add("student-list");

      if (!Array.isArray(data) || data.length === 0) {
        studentsEl.innerHTML = '<li class="empty-state">No active student found for this mobile number</li>';
        return;
      }

      data.forEach((s) => {
        studentsEl.innerHTML += renderStudentItem(s);
      });
    });
}

function refreshStudentList() {
  if (lastSearchType === "cabin" && lastSearchValue !== "") {
    document.getElementById("searchCabin").value = lastSearchValue;
    fetchStudentByCabin();
    return;
  }

  if (lastSearchType === "mobile" && lastSearchValue !== "") {
    document.getElementById("searchMobile").value = lastSearchValue;
    fetchStudentByMobile();
  }
}

function fetchVacancy() {
  fetch("/cabins/vacant")
    .then((res) => res.json())
    .then((data) => {
      vacancyEl.innerHTML = `<strong>${data.count} vacant</strong>`;
      if (data.cabins && data.cabins.length > 0) {
        vacancyEl.innerHTML += `<span class="vacancy-list"> ${data.cabins.join(", ")}</span>`;
      }
    })
    .catch(() => {
      vacancyEl.textContent = "—";
    });
}

function isValidIndianMobile(mobile) {
  return /^[6-9]\d{9}$/.test(mobile);
}

function loadVacantCabins() {
  fetch("/cabins/vacant")
    .then((res) => res.json())
    .then((data) => {
      const cabinSelect = document.getElementById("cabin");
      cabinSelect.innerHTML = "";
      data.cabins.forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = "Cabin " + c;
        cabinSelect.appendChild(opt);
      });
    });
}

window.onload = function () {
  loadVacantCabins();
  fetchVacancy();
  renewalDateEl = document.getElementById("renewalDate");
  renewalsEl = document.getElementById("renewals");
  overdueDateEl = document.getElementById("overdueDate");
  overdueStudentsEl = document.getElementById("overdueStudents");
  overdueTotalEl = document.getElementById("overdueTotal");

  const today = new Date().toISOString().slice(0, 10);
  const dateInput = document.getElementById("date");
  if (dateInput) dateInput.value = today;
  if (renewalDateEl) renewalDateEl.value = today;
  if (overdueDateEl) overdueDateEl.value = today;
};

function vacateStudent(mobile, joiningDate) {
  if (!confirm("Are you sure this student is leaving the study hall?")) {
    return;
  }

  fetch("/students/release", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mobile_number: mobile,
      joining_date: joiningDate,
    }),
  }).then((res) => {
    if (!res.ok) {
      return res.text().then((msg) => toast(msg, true));
    }
    toast("Cabin released successfully");
    refreshStudentList();
    loadVacantCabins();
    fetchVacancy();
  });
}

function showEditForm(name, mobile, amount, joinDate) {
  const box = document.getElementById("editBox");
  box.style.display = "flex";

  document.getElementById("editName").value = name;
  document.getElementById("editAmount").value = amount;

  editOldMobile = mobile;
  editJoinDate = joinDate;
}

function closeEdit() {
  document.getElementById("editBox").style.display = "none";
}

function submitEdit() {
  const name = document.getElementById("editName").value;
  const amount = parseInt(document.getElementById("editAmount").value);

  if (isNaN(amount) || amount < 0) {
    toast("Enter valid amount", true);
    return;
  }

  fetch("/students/edit", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mobile_old: editOldMobile,
      student_name: name,
      amount_paid: amount,
      joining_date: editJoinDate,
    }),
  }).then((res) => {
    if (!res.ok) {
      return res.text().then((msg) => toast(msg, true));
    }
    toast("Student updated successfully");
    closeEdit();
    refreshStudentList();
  });
}

function showChangeCabin(mobile, joinDate) {
  changeMobile = mobile;
  changeJoinDate = joinDate;

  const box = document.getElementById("changeCabinBox");
  box.style.display = "flex";

  loadVacantCabinsForChange();
}

function loadVacantCabinsForChange() {
  fetch("/cabins/vacant")
    .then((res) => res.json())
    .then((data) => {
      const select = document.getElementById("newCabin");
      select.innerHTML = "";
      data.cabins.forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = "Cabin " + c;
        select.appendChild(opt);
      });
    });
}

function submitCabinChange() {
  const newCabin = parseInt(document.getElementById("newCabin").value);

  fetch("/students/change-cabin", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mobile_number: changeMobile,
      joining_date: changeJoinDate,
      new_cabin: newCabin,
    }),
  }).then((res) => {
    if (!res.ok) {
      return res.text().then((msg) => toast(msg, true));
    }
    toast("Cabin changed successfully");
    closeChangeCabin();
    refreshStudentList();
    loadVacantCabins();
    fetchVacancy();
  });
}

function closeChangeCabin() {
  document.getElementById("changeCabinBox").style.display = "none";
}

function fetchRenewals() {
  if (!renewalDateEl || !renewalDateEl.value) {
    toast("Please select a date", true);
    return;
  }

  fetch("/students/renewals?date=" + renewalDateEl.value)
    .then((res) => {
      if (!res.ok) {
        return res.text().then((msg) => {
          throw new Error(msg || "Failed to fetch renewals");
        });
      }
      return res.json();
    })
    .then((data) => {
      renewalsEl.innerHTML = "";

      if (!Array.isArray(data) || data.length === 0) {
        renewalsEl.innerHTML = '<li class="empty-state">No renewals due</li>';
        return;
      }

      data.forEach((s) => {
        renewalsEl.innerHTML += renderStudentItem(s);
      });
    })
    .catch((err) => toast(err.message, true));
}

function fetchOverdueDues() {
  if (!overdueDateEl || !overdueDateEl.value) {
    toast("Please select a date", true);
    return;
  }

  fetch("/students/overdue-dues?date=" + overdueDateEl.value)
    .then((res) => {
      if (!res.ok) {
        return res.text().then((msg) => {
          throw new Error(msg || "Failed to fetch overdue dues");
        });
      }
      return res.json();
    })
    .then((data) => {
      const students = Array.isArray(data.students) ? data.students : [];
      const totalDue = Number.isFinite(data.total_due) ? data.total_due : 0;

      overdueTotalEl.textContent = `Total Due: ₹${totalDue}`;
      overdueStudentsEl.innerHTML = "";

      if (students.length === 0) {
        overdueStudentsEl.innerHTML = '<li class="empty-state">No overdue dues for the selected date</li>';
        return;
      }

      students.forEach((s) => {
        overdueStudentsEl.innerHTML += `
          <li class="student-item">
            <div class="student-header">
              <span class="student-name">${escapeHtml(s.student_name)}</span>
              <span class="student-meta">
                <span>📞 ${escapeHtml(s.mobile_number)}</span>
                <span>Cabin ${s.cabin_number}</span>
                <span>Due ₹${s.due_amount}</span>
              </span>
            </div>
          </li>`;
      });
    })
    .catch((err) => toast(err.message, true));
}

function formatPeriod(start, end) {
  const s = new Date(start);
  const e = new Date(end);
  const options = { month: "short", day: "numeric" };
  return `${s.toLocaleDateString("en-US", options)} – ${e.toLocaleDateString("en-US", options)}`;
}

function recordPayment() {
  const mobile = document.getElementById("payMobile").value.trim();
  const periodStart = document.getElementById("payPeriodStart").value;
  const periodEnd = document.getElementById("payPeriodEnd").value;
  const monthlyFee = parseInt(document.getElementById("payMonthlyFee").value);
  const amountPaid = parseInt(document.getElementById("payAmountPaid").value);

  if (!isValidIndianMobile(mobile)) {
    toast("Enter valid Indian mobile number", true);
    return;
  }

  if (!periodStart || !periodEnd) {
    toast("Select payment period", true);
    return;
  }

  if (isNaN(monthlyFee) || isNaN(amountPaid)) {
    toast("Enter fee and paid amount", true);
    return;
  }

  if (amountPaid > monthlyFee) {
    toast("Paid amount cannot exceed monthly fee", true);
    return;
  }

  fetch("/payments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mobile_number: mobile,
      period_start: periodStart,
      period_end: periodEnd,
      monthly_fee: monthlyFee,
      amount_paid: amountPaid,
    }),
  }).then((res) => {
    if (!res.ok) {
      return res.text().then((msg) => toast(msg, true));
    }
    toast("Payment recorded successfully");
    fetchRenewals();
  });
}
