const studentsEl  = document.getElementById("students");
const searchDateEl = document.getElementById("searchDate");
const vacancyEl   = document.getElementById("vacancy");
// const renewalsEl = document.getElementById("renewals");
// const renewalDateEl = document.getElementById("renewalDate");
const totalInput  = document.getElementById("totalAmount");
const paidInput   = document.getElementById("amount");


let editOldMobile = "";
let editJoinDate  = "";
let currentCabin = 0;
let renewalDateEl;
let renewalsEl;

function addStudent() {
  const nameInput   = document.getElementById("name");
  const mobileInput = document.getElementById("mobile");
  const cabinInput  = document.getElementById("cabin");
  const feeInput    = document.getElementById("monthlyFee"); // 👈 FIX
  const paidInput   = document.getElementById("amount");
  const dateInput   = document.getElementById("date");

  const mobile = mobileInput.value.trim();
  const monthlyFee = parseInt(feeInput.value);
  const paidAmount = parseInt(paidInput.value);

  if (!isValidIndianMobile(mobile)) {
    alert("Please enter a valid Indian 10-digit mobile number");
    return;
  }

  if (isNaN(monthlyFee) || isNaN(paidAmount)) {
    alert("Please enter monthly fee and amount paid");
    return;
  }

  if (paidAmount > monthlyFee) {
    alert("Paid amount cannot exceed monthly fee");
    return;
  }

  fetch('/students', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      student_name: nameInput.value,
      mobile_number: mobile,
      cabin_number: parseInt(cabinInput.value),

      monthly_fee: monthlyFee,      // ✅ IMPORTANT
      amount_paid: paidAmount,      // ✅ IMPORTANT

      joining_date: dateInput.value
    })
  })
  .then(res => {
    if (!res.ok) {
      return res.text().then(msg => alert(msg));
    }
    alert("Student Added Successfully");
    loadVacantCabins();
    fetchVacancy();
  });
}





function fetchStudents() {
  fetch('/students/by-date?date=' + searchDate.value)
    .then(res => res.json())
    .then(data => {
studentsEl.innerHTML = '';

data.forEach(s => {
studentsEl.innerHTML += `
  <li>
    <b>Name:</b> ${s.student_name}<br/>
    <b>Mobile:</b> ${s.mobile_number}<br/>
    <b>Cabin:</b> ${s.cabin_number}<br/>
    <b>Amount:</b> ₹${s.amount_paid}<br/><br/>

    <button onclick="showEditForm(
      '${s.student_name}',
      '${s.mobile_number}',
      ${s.amount_paid},
      '${searchDateEl.value}'
    )">Edit</button>

    <button onclick="vacateStudent('${s.mobile_number}', '${searchDateEl.value}')">
      Vacate / Release Cabin
    </button>

    <button onclick="showChangeCabin(
    '${s.mobile_number}',
    '${searchDateEl.value}',
    ${s.cabin_number}
    )">
    Change Cabin
    </button>

    <hr/>
  </li>
`;
    });

    });
}

function fetchStudentByMobile() {
  const mobile = document.getElementById("searchMobile").value.trim();

  if (!isValidIndianMobile(mobile)) {
    alert("Enter valid Indian mobile number");
    return;
  }

  fetch('/students/by-mobile?mobile=' + mobile)
    .then(res => res.json())
    .then(data => {
      studentsEl.innerHTML = '';

      if (!Array.isArray(data) || data.length === 0) {
        studentsEl.innerHTML = "<li>No active student found</li>";
        return;
      }

      data.forEach(s => {
        let historyHtml = `
          <b>Payment History (Last 4 Months)</b><br/>
          --------------------------------<br/>
        `;

        if (s.payment_history && s.payment_history.length > 0) {
          s.payment_history.forEach(p => {
            historyHtml += `
              ${formatPeriod(p.period_start, p.period_end)}
              | Fee: ₹${p.monthly_fee}
              | Paid: ₹${p.amount_paid}
              | Due: ₹${p.due_amount}<br/>
            `;
          });
        } else {
          historyHtml += "<i>No payment history</i><br/>";
        }

        studentsEl.innerHTML += `
          <li>
            <b>Name:</b> ${s.student_name}<br/>
            <b>Mobile:</b> ${s.mobile_number}<br/>
            <b>Cabin:</b> ${s.cabin_number}<br/><br/>

            ${historyHtml}
            <br/>

            <button onclick="showEditForm(
              '${s.student_name}',
              '${s.mobile_number}',
              ${s.amount_paid},
              '${s.joining_date || ''}'
            )">Edit</button>

            <button onclick="vacateStudent('${s.mobile_number}', '${s.joining_date || ''}')">
              Vacate / Release Cabin
            </button>

            <button onclick="showChangeCabin(
              '${s.mobile_number}',
              '${s.joining_date || ''}',
              ${s.cabin_number}
            )">
              Change Cabin
            </button>

            <hr/>
          </li>
        `;
      });
    });
}

function fetchStudentByCabin() {
  const cabin = parseInt(document.getElementById("searchCabin").value);

  if (isNaN(cabin)) {
    alert("Enter valid cabin number");
    return;
  }

  fetch('/students/by-cabin?cabin=' + cabin)
    .then(res => res.json())
    .then(data => {
      studentsEl.innerHTML = '';

      if (!Array.isArray(data) || data.length === 0) {
        studentsEl.innerHTML = "<li>No active student in this cabin</li>";
        return;
      }

      data.forEach(s => {
        let historyHtml = `
          <b>Payment History (Last 4 Months)</b><br/>
          --------------------------------<br/>
        `;

        if (s.payment_history && s.payment_history.length > 0) {
          s.payment_history.forEach(p => {
            historyHtml += `
              ${formatPeriod(p.period_start, p.period_end)}
              | Fee: ₹${p.monthly_fee}
              | Paid: ₹${p.amount_paid}
              | Due: ₹${p.due_amount}<br/>
            `;
          });
        } else {
          historyHtml += "<i>No payment history</i><br/>";
        }

        studentsEl.innerHTML += `
          <li>
            <b>Name:</b> ${s.student_name}<br/>
            <b>Mobile:</b> ${s.mobile_number}<br/>
            <b>Cabin:</b> ${s.cabin_number}<br/><br/>

            ${historyHtml}
            <br/>

            <button onclick="showEditForm(
              '${s.student_name}',
              '${s.mobile_number}',
              ${s.amount_paid},
              '${s.joining_date || ''}'
            )">Edit</button>

            <button onclick="vacateStudent('${s.mobile_number}', '${s.joining_date || ''}')">
              Vacate / Release Cabin
            </button>

            <button onclick="showChangeCabin(
              '${s.mobile_number}',
              '${s.joining_date || ''}',
              ${s.cabin_number}
            )">
              Change Cabin
            </button>

            <hr/>
          </li>
        `;
      });
    });
}



function fetchVacancy() {
  fetch('/cabins/vacant')
    .then(res => res.json())
    .then(data => {
     vacancyEl.innerText = `Vacant: ${data.count}\n${data.cabins.join(', ')}`;

    });
}

function isValidIndianMobile(mobile) {
  const indianMobileRegex = /^[6-9]\d{9}$/;
  return indianMobileRegex.test(mobile);
}

function loadVacantCabins() {
  fetch('/cabins/vacant')
    .then(res => res.json())
    .then(data => {
      const cabinSelect = document.getElementById("cabin");
      cabinSelect.innerHTML = '';
      data.cabins.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = "Cabin " + c;
        cabinSelect.appendChild(opt);
      });
    });
}

window.onload = function () {
  loadVacantCabins();

  renewalDateEl = document.getElementById("renewalDate");
  renewalsEl = document.getElementById("renewals");
};


function vacateStudent(mobile, joiningDate) {
  if (!confirm("Are you sure this student is leaving the study hall?")) {
    return;
  }

  fetch('/students/release', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mobile_number: mobile,
      joining_date: joiningDate
    })
  })
  .then(res => {
    if (!res.ok) {
      return res.text().then(msg => alert(msg));
    }

    alert("Cabin released successfully");

    // Refresh UI
    fetchStudents();      // refresh student list
    loadVacantCabins();   // refresh cabin dropdown
    fetchVacancy();       // refresh vacancy list
  });
}

function showEditForm(name, mobile, amount, joinDate) {
  document.getElementById("editBox").style.display = "block";

  document.getElementById("editName").value = name;
//   document.getElementById("editMobile").value = mobile;
  document.getElementById("editAmount").value = amount;

  editOldMobile = mobile;
  editJoinDate  = joinDate;
}

function closeEdit() {
  document.getElementById("editBox").style.display = "none";
}

function submitEdit() {
  const name   = document.getElementById("editName").value;
//   const mobile = document.getElementById("editMobile").value;
  const amount = parseInt(document.getElementById("editAmount").value);

  if (!isValidIndianMobile(mobile)) {
    alert("Invalid Indian mobile number");
    return;
  }

  fetch('/students/edit', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mobile_old: editOldMobile,
    //   mobile_new: mobile,
      student_name: name,
      amount_paid: amount,
      joining_date: editJoinDate
    })
  }).then(res => {
    if (!res.ok) {
      return res.text().then(msg => alert(msg));
    }

    alert("Student updated successfully");
    closeEdit();
    fetchStudents();
  });
}

function showChangeCabin(mobile, joinDate, cabin) {
  changeMobile = mobile;
  changeJoinDate = joinDate;
  currentCabin = cabin;

  const box = document.getElementById("changeCabinBox");
  box.style.display = "block";

  loadVacantCabinsForChange();
}

function loadVacantCabinsForChange() {
  fetch('/cabins/vacant')
    .then(res => res.json())
    .then(data => {
      const select = document.getElementById("newCabin");
      select.innerHTML = '';

      data.cabins.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = "Cabin " + c;
        select.appendChild(opt);
      });
    });
}

function submitCabinChange() {
  const newCabin = parseInt(document.getElementById("newCabin").value);

  fetch('/students/change-cabin', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mobile_number: changeMobile,
      joining_date: changeJoinDate,
      new_cabin: newCabin
    })
  })
  .then(res => {
    if (!res.ok) {
      return res.text().then(msg => alert(msg));
    }

    alert("Cabin changed successfully");

    closeChangeCabin();
    fetchStudents();
    loadVacantCabins();
    fetchVacancy();
  });
}

function closeChangeCabin() {
  document.getElementById("changeCabinBox").style.display = "none";
}

// function fetchRenewals() {
//   if (!renewalDateEl || !renewalDateEl.value) {
//     alert("Please select a date");
//     return;
//   }

//   fetch('/students/renewals?date=' + renewalDateEl.value)
//     .then(res => {
//       if (!res.ok) {
//         return res.text().then(msg => {
//           throw new Error(msg || "Failed to fetch renewals");
//         });
//       }
//       return res.json();
//     })
//     .then(data => {
//       // ✅ SAFETY CHECK
//       if (!Array.isArray(data)) {
//         renewalsEl.innerHTML = "<li>No renewals due</li>";
//         return;
//       }

//       renewalsEl.innerHTML = '';

//       if (data.length === 0) {
//         renewalsEl.innerHTML = "<li>No renewals due</li>";
//         return;
//       }

//       data.forEach(s => {
//         renewalsEl.innerHTML += `
//           <li>
//             <b>Name:</b> ${s.student_name}<br/>
//             <b>Mobile:</b> ${s.mobile_number}<br/>
//             <b>Cabin:</b> ${s.cabin_number}<br/>
//             <b>Total:</b> ₹${s.monthly_fee}<br/>
//             <b>Paid:</b> ₹${s.amount_paid}<br/>
//             <b>Due:</b> ₹${s.due_amount}<br/>
//             <hr/>
//           </li>
//         `;
//       });
//     })
//     .catch(err => {
//       alert(err.message);
//     });
// }

function fetchRenewals() {
  if (!renewalDateEl || !renewalDateEl.value) {
    alert("Please select a date");
    return;
  }

  fetch('/students/renewals?date=' + renewalDateEl.value)
    .then(res => {
      if (!res.ok) {
        return res.text().then(msg => {
          throw new Error(msg || "Failed to fetch renewals");
        });
      }
      return res.json();
    })
    .then(data => {
      renewalsEl.innerHTML = '';

      if (!Array.isArray(data) || data.length === 0) {
        renewalsEl.innerHTML = "<li>No renewals due</li>";
        return;
      }

      data.forEach(s => {
        let historyHtml = '';

        if (Array.isArray(s.payment_history) && s.payment_history.length > 0) {
          historyHtml += `
            <b>Payment History (Last 4 Months)</b><br/>
            --------------------------------<br/>
          `;

          s.payment_history.forEach(p => {
            historyHtml += `
              ${formatPeriod(p.period_start, p.period_end)}
              | Fee: ₹${p.monthly_fee}
              | Paid: ₹${p.amount_paid}
              | Due: ₹${p.due_amount}<br/>
            `;
          });
        } else {
          historyHtml = "<i>No payment history available</i><br/>";
        }

        renewalsEl.innerHTML += `
          <li>
            <b>Name:</b> ${s.student_name}<br/>
            <b>Mobile:</b> ${s.mobile_number}<br/>
            <b>Cabin:</b> ${s.cabin_number}<br/><br/>
            ${historyHtml}
            <hr/>
          </li>
        `;
      });
    })
    .catch(err => {
      alert(err.message);
    });
}

function formatPeriod(start, end) {
  const s = new Date(start);
  const e = new Date(end);

  const options = { month: 'short', day: 'numeric' };

  return `${s.toLocaleDateString('en-US', options)} – ${e.toLocaleDateString('en-US', options)}`;
}

function recordPayment() {
  const mobile = document.getElementById("payMobile").value.trim();
  const periodStart = document.getElementById("payPeriodStart").value;
  const periodEnd = document.getElementById("payPeriodEnd").value;
  const monthlyFee = parseInt(document.getElementById("payMonthlyFee").value);
  const amountPaid = parseInt(document.getElementById("payAmountPaid").value);

  if (!isValidIndianMobile(mobile)) {
    alert("Enter valid Indian mobile number");
    return;
  }

  if (!periodStart || !periodEnd) {
    alert("Select payment period");
    return;
  }

  if (isNaN(monthlyFee) || isNaN(amountPaid)) {
    alert("Enter fee and paid amount");
    return;
  }

  if (amountPaid > monthlyFee) {
    alert("Paid amount cannot exceed monthly fee");
    return;
  }

  fetch('/payments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mobile_number: mobile,
      period_start: periodStart,
      period_end: periodEnd,
      monthly_fee: monthlyFee,
      amount_paid: amountPaid
    })
  })
  .then(res => {
    if (!res.ok) {
      return res.text().then(msg => alert(msg));
    }

    alert("Payment recorded successfully");

    // Optional refresh
    fetchRenewals();
  });
}















