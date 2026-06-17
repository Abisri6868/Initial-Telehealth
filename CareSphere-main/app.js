const API_URL = "http://localhost:5000";

// ── Auth helpers ────────────────────────────────────────────────
function userLogout() {
  sessionStorage.removeItem('cs_user_session');
  sessionStorage.removeItem('cs_admin_session');
  sessionStorage.removeItem('cs_user_name');
  sessionStorage.removeItem('cs_admin_email');
  
  if (typeof firebase !== 'undefined' && firebase.auth) {
    firebase.auth().signOut().then(() => {
      window.location.replace('/login');
    }).catch((err) => {
      console.error("Sign-out error:", err);
      window.location.replace('/login');
    });
  } else {
    window.location.replace('/login');
  }
}


document.addEventListener("DOMContentLoaded", () => {
  // Listen to Firebase Auth state change to update profile details and secure routes
  if (typeof firebase !== 'undefined' && firebase.auth) {
    firebase.auth().onAuthStateChanged((user) => {
      if (user) {
        // User logged in. Update UI.
        sessionStorage.setItem('cs_user_session', 'true');
        sessionStorage.setItem('cs_user_name', user.displayName || 'Patient User');
        
        const nameEl = document.querySelector('.sidebar-user-name');
        const roleEl = document.querySelector('.sidebar-user-role');
        const avatarEl = document.querySelector('.sidebar-user-avatar');
        
        if (nameEl) nameEl.textContent = user.displayName || 'Patient User';
        if (roleEl) roleEl.textContent = user.email || 'Patient';
        if (avatarEl && user.photoURL) avatarEl.src = user.photoURL;
      } else {
        // No user session. If not admin, redirect to login page.
        if (sessionStorage.getItem('cs_admin_session') !== 'true') {
          sessionStorage.removeItem('cs_user_session');
          sessionStorage.removeItem('cs_user_name');
          window.location.replace('/login');
        }
      }
    });
  }

  fetch(`${API_URL}/api/test`)
    .then((res) => res.json())
    .then((data) => console.log(data))
    .catch((err) => console.log(err));

  // ----------------------------------------------------
  // STATE DATA
  // ----------------------------------------------------
  const state = {
    activeSection: "dashboard-sect",
    vitals: {
      heartRate: 74,
      bloodPressure: { systolic: 118, diastolic: 79 },
      spo2: 98,
      temperature: 98.4,
    },
    chartInstance: null,
    chartDataPoints: {
      labels: [
        "10:00 AM",
        "11:00 AM",
        "12:00 PM",
        "01:00 PM",
        "02:00 PM",
        "03:00 PM",
        "04:00 PM",
      ],
      heartRate: [72, 70, 75, 78, 73, 76, 74],
      spo2: [98, 98, 97, 99, 98, 98, 98],
      sys: [120, 118, 119, 122, 117, 118, 118],
      dia: [80, 78, 79, 81, 77, 79, 79],
    },
    consultations: [
      {
        id: 1,
        doctorName: "Dr. Alana Vance",
        specialty: "Cardiologist",
        avatar:
          "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=100&h=100&q=80",
        time: "Today at 04:00 PM",
        rawTime: "16:00",
        canJoin: true,
      },
      {
        id: 2,
        doctorName: "Dr. Robert Chen",
        specialty: "Primary Care Physician",
        avatar:
          "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=100&h=100&q=80",
        time: "Tomorrow at 09:30 AM",
        rawTime: "09:30",
        canJoin: false,
      },
    ],
    prescriptions: [
      {
        id: "rx-1",
        name: "Albuterol HFA Inhaler",
        dosage: "90 mcg/actuation - 2 puffs every 4 hours as needed",
        refillsLeft: 2,
        status: "active",
      },
      {
        id: "rx-2",
        name: "Vitamin D3 (Cholecalciferol)",
        dosage: "50,000 IU - 1 capsule weekly",
        refillsLeft: 1,
        status: "active",
      },
      {
        id: "rx-3",
        name: "Amoxicillin Trihydrate",
        dosage: "500 mg - 3 times daily for 7 days",
        refillsLeft: 0,
        status: "pending",
      },
    ],
    selectedDate: "2026-06-15",
    selectedSlot: null,
    callActive: false,
    micMuted: false,
    cameraOn: true,
    scribeLogs: [],
    dialogueIndex: 0,
    dialogueTimer: null,
  };

  // ----------------------------------------------------
  // ROUTING / TAB NAVIGATION
  // ----------------------------------------------------
  const navItems = document.querySelectorAll(".sidebar-nav .nav-item");
  const contentSections = document.querySelectorAll(".content-section");
  const headerTitle = document.getElementById("header-section-title");
  const headerDesc = document.getElementById("header-section-desc");

  const sectionMeta = {
    "dashboard-sect": {
      title: "Patient Dashboard",
      desc: "Real-time health status and medical vitals overview.",
    },
    "ehr-sect": {
      title: "Electronic Health Records (EHR)",
      desc: "Your secure clinical documentation, lab summaries, and active prescriptions.",
    },
    "telehealth-sect": {
      title: "Telemedicine Chamber",
      desc: "Secure clinical video stream and AI medical transcription hub.",
    },
    "scheduler-sect": {
      title: "Appointment Scheduler",
      desc: "Book virtual consultations and schedule checkups with medical experts.",
    },
    "db-stats-sect": {
      title: "MongoDB Server Statistics",
      desc: "Live statistics, databases overview, and interactive database collection inspector.",
    },
  };

  function navigateToSection(targetId) {
    // Toggle Active Classes
    contentSections.forEach((section) => {
      if (section.id === targetId) {
        section.classList.add("active");
      } else {
        section.classList.remove("active");
      }
    });

    navItems.forEach((item) => {
      if (item.getAttribute("data-target") === targetId) {
        item.classList.add("active");
      } else {
        item.classList.remove("active");
      }
    });

    // Update Header Titles
    const meta = sectionMeta[targetId];
    if (meta) {
      headerTitle.textContent = meta.title;
      headerDesc.textContent = meta.desc;
    }

    state.activeSection = targetId;

    // Special load handling
    if (targetId === "dashboard-sect" && state.chartInstance) {
      // Recalculate charts if dashboard was hidden
      setTimeout(() => state.chartInstance.update(), 50);
    }

    if (targetId === "db-stats-sect") {
      fetchDbStats();
    }
  }

  navItems.forEach((item) => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const targetId = item.getAttribute("data-target");
      navigateToSection(targetId);
    });
  });

  // ----------------------------------------------------
  // TOAST NOTIFICATION UTILITY
  // ----------------------------------------------------
  const toastContainer = document.getElementById("toast-messages-container");

  function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast-message ${type}`;

    const iconName = type === "success" ? "check-circle-2" : "info";
    const iconColor = type === "success" ? "success" : "info";

    toast.innerHTML = `
            <div class="toast-icon ${iconColor}">
                <i data-lucide="${iconName}"></i>
            </div>
            <span class="toast-text">${message}</span>
        `;
    toastContainer.appendChild(toast);
    lucide.createIcons();

    // Remove after slide-out
    setTimeout(() => {
      toast.style.animation = "fadeIn 0.2s reverse forwards";
      setTimeout(() => toast.remove(), 200);
    }, 3000);
  }

  // ----------------------------------------------------
  // BIOMETRICS / VITALS SIMULATION
  // ----------------------------------------------------
  const hrVal = document.getElementById("val-heart-rate");
  const bpVal = document.getElementById("val-blood-pressure");
  const spo2Val = document.getElementById("val-spo2");
  const tempVal = document.getElementById("val-temperature");

  function updateBiometrics() {
    // Random slight fluctuations
    state.vitals.heartRate = Math.round(72 + Math.random() * 6 - 3);
    state.vitals.spo2 = Math.round(97 + Math.random() * 3);
    if (state.vitals.spo2 > 100) state.vitals.spo2 = 100;

    const bpSysDev = Math.round(Math.random() * 4 - 2);
    const bpDiaDev = Math.round(Math.random() * 2 - 1);
    state.vitals.bloodPressure.systolic = 118 + bpSysDev;
    state.vitals.bloodPressure.diastolic = 79 + bpDiaDev;

    state.vitals.temperature = (98.2 + Math.random() * 0.4).toFixed(1);

    // Update UI
    hrVal.textContent = state.vitals.heartRate;
    bpVal.textContent = `${state.vitals.bloodPressure.systolic}/${state.vitals.bloodPressure.diastolic}`;
    spo2Val.textContent = state.vitals.spo2;
    tempVal.textContent = state.vitals.temperature;

    // Push new data points into the trend arrays (keeping max 10 points)
    const timeNow = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    if (state.chartInstance) {
      state.chartInstance.data.labels.push(timeNow);
      state.chartInstance.data.datasets[0].data.push(state.vitals.heartRate);
      state.chartInstance.data.datasets[1].data.push(
        state.vitals.bloodPressure.systolic,
      );

      // Cap datasets to 10 points
      if (state.chartInstance.data.labels.length > 10) {
        state.chartInstance.data.labels.shift();
        state.chartInstance.data.datasets[0].data.shift();
        state.chartInstance.data.datasets[1].data.shift();
      }
      state.chartInstance.update("none"); // silent update
    }
  }

  // Run vitals tick every 3.5 seconds
  setInterval(updateBiometrics, 3500);

  // ----------------------------------------------------
  // CHART.JS INTEGRATION
  // ----------------------------------------------------
  const ctx = document.getElementById("vitalsTrendChart").getContext("2d");

  // Gradients
  const hrGradient = ctx.createLinearGradient(0, 0, 0, 300);
  hrGradient.addColorStop(0, "rgba(255, 75, 92, 0.35)");
  hrGradient.addColorStop(1, "rgba(255, 75, 92, 0)");

  const bpGradient = ctx.createLinearGradient(0, 0, 0, 300);
  bpGradient.addColorStop(0, "rgba(0, 210, 255, 0.35)");
  bpGradient.addColorStop(1, "rgba(132, 136, 137, 0)");

  state.chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: [...state.chartDataPoints.labels],
      datasets: [
        {
          label: "Heart Rate (BPM)",
          data: [...state.chartDataPoints.heartRate],
          borderColor: "#ff4b5c",
          borderWidth: 2,
          backgroundColor: hrGradient,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: "#ff4b5c",
          pointBorderColor: "#060913",
          pointBorderWidth: 2,
          pointHoverRadius: 6,
        },
        {
          label: "Systolic BP (mmHg)",
          data: [...state.chartDataPoints.sys],
          borderColor: "#00d2ff",
          borderWidth: 2,
          backgroundColor: bpGradient,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: "#00d2ff",
          pointBorderColor: "#060913",
          pointBorderWidth: 2,
          pointHoverRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "top",
          labels: {
            color: "#94a3b8",
            font: { family: "Outfit", size: 12 },
          },
        },
        tooltip: {
          backgroundColor: "#0d1426",
          titleColor: "#f1f5f9",
          bodyColor: "#94a3b8",
          borderColor: "rgba(0, 210, 255, 0.2)",
          borderWidth: 1,
          cornerRadius: 8,
          bodyFont: { family: "Outfit" },
          titleFont: { family: "Outfit", weight: "bold" },
        },
      },
      scales: {
        x: {
          grid: { color: "rgba(255, 255, 255, 0.03)" },
          ticks: { color: "#94a3b8", font: { family: "Outfit" } },
        },
        y: {
          grid: { color: "rgba(255, 255, 255, 0.03)" },
          ticks: { color: "#94a3b8", font: { family: "Outfit" } },
          min: 50,
          max: 150,
        },
      },
    },
  });

  // ----------------------------------------------------
  // CONSULTATIONS & VISITS LIST RENDER
  // ----------------------------------------------------
  const upcomingVisitsList = document.getElementById("upcoming-consults-list");

  function renderConsultations() {
    upcomingVisitsList.innerHTML = "";

    if (state.consultations.length === 0) {
      upcomingVisitsList.innerHTML = `<div style="text-align: center; color: var(--text-dim); padding: 20px;">No scheduled consultations.</div>`;
      return;
    }

    state.consultations.forEach((c) => {
      const card = document.createElement("div");
      card.className = "consult-card-item";

      let actionBtn = "";
      if (c.canJoin) {
        actionBtn = `<button class="join-call-btn" data-id="${c.id}">
                                <i data-lucide="video" style="width: 13px; height: 13px;"></i> Join Call
                             </button>`;
      } else {
        actionBtn = `<span style="font-size: 0.72rem; color: var(--text-dim); font-weight:600; padding: 6px 12px; background: rgba(255, 255, 255, 0.03); border-radius: 4px; border: 1px solid rgba(255, 255, 255, 0.05)">Scheduled</span>`;
      }

      card.innerHTML = `
                <div class="consult-doc-info">
                    <img src="${c.avatar}" alt="${c.doctorName}" class="doc-avatar">
                    <div>
                        <div class="doc-name">${c.doctorName}</div>
                        <div class="doc-specialty">${c.specialty}</div>
                    </div>
                </div>
                <div class="consult-time-btn">
                    <div class="consult-time">${c.time}</div>
                    ${actionBtn}
                </div>
            `;
      upcomingVisitsList.appendChild(card);
    });

    lucide.createIcons();

    // Event listeners for "Join Call" buttons
    upcomingVisitsList.querySelectorAll(".join-call-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const consultId = parseInt(btn.getAttribute("data-id"));
        const consult = state.consultations.find((c) => c.id === consultId);
        if (consult) {
          navigateToSection("telehealth-sect");
          initiateCall(consult);
        }
      });
    });
  }

  renderConsultations();

  // ----------------------------------------------------
  // EHR TAB SELECTORS & PRESCRIPTIONS
  // ----------------------------------------------------
  const recordTabBtns = document.querySelectorAll(".record-tab-btn");
  const recordPanelContents = document.querySelectorAll(
    ".record-panel-content",
  );
  const prescriptionsWrapper = document.getElementById(
    "prescriptions-list-wrapper",
  );

  recordTabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      recordTabBtns.forEach((b) => b.classList.remove("active"));
      recordPanelContents.forEach((p) => p.classList.remove("active"));

      btn.classList.add("active");
      document
        .getElementById(btn.getAttribute("data-tab"))
        .classList.add("active");
    });
  });

  function renderPrescriptions() {
    prescriptionsWrapper.innerHTML = "";
    state.prescriptions.forEach((rx) => {
      const card = document.createElement("div");
      card.className = "rx-card";

      const btnText = rx.refillsLeft > 0 ? "REQUEST REFILL" : "RENEW REQUIRED";
      const btnDisabled =
        rx.refillsLeft === 0 || rx.status === "pending" ? "disabled" : "";
      const statusClass = rx.status;
      const statusLabel = rx.status.toUpperCase();

      card.innerHTML = `
                <div class="rx-meta-top">
                    <div>
                        <div class="rx-title">${rx.name}</div>
                        <div class="rx-dosage">${rx.dosage}</div>
                    </div>
                    <span class="rx-status-badge ${statusClass}">${statusLabel}</span>
                </div>
                <div class="rx-refill-bar">
                    <span class="rx-refills-left">${rx.refillsLeft} refills remaining</span>
                    <button class="refill-action-btn" data-id="${rx.id}" ${btnDisabled}>${btnText}</button>
                </div>
            `;
      prescriptionsWrapper.appendChild(card);
    });

    // Add refill action listeners
    prescriptionsWrapper
      .querySelectorAll(".refill-action-btn")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          const rxId = btn.getAttribute("data-id");
          requestRefill(rxId);
        });
      });
  }

  function requestRefill(rxId) {
    const rx = state.prescriptions.find((r) => r.id === rxId);
    if (!rx || rx.refillsLeft <= 0) return;

    // Mock Refill Loading
    const btn = prescriptionsWrapper.querySelector(
      `.refill-action-btn[data-id="${rxId}"]`,
    );
    btn.textContent = "REQUESTING...";
    btn.disabled = true;

    setTimeout(() => {
      rx.refillsLeft -= 1;
      if (rx.refillsLeft === 0) {
        rx.status = "pending";
      }
      showToast(
        `Refill request for ${rx.name} successfully transmitted to pharmacy.`,
      );
      renderPrescriptions();
    }, 1500);
  }

  renderPrescriptions();

  // ----------------------------------------------------
  // TELEHEALTH CHAMBER SIMULATION
  // ----------------------------------------------------
  const drVideo = document.getElementById("dr-video-feed");
  const drPlaceholder = document.getElementById("dr-cam-off-placeholder");
  const myVideo = document.getElementById("my-video-feed");
  const myPlaceholder = document.getElementById("my-cam-off-placeholder");
  const subtitlesBar = document.getElementById("subtitles-overlay");
  const phraseLabel = document.getElementById("subtitle-phrase-content");
  const speakerLabel = document.getElementById("subtitle-speaker-label");
  const scribeFeed = document.getElementById("scribe-feed-output");

  const btnMute = document.getElementById("btn-toggle-mute");
  const btnCam = document.getElementById("btn-toggle-video");
  const btnScribe = document.getElementById("btn-toggle-scribe");
  const btnHangUp = document.getElementById("btn-hang-up");

  const scribeChatInput = document.getElementById("scribe-chat-input");
  const scribeChatSend = document.getElementById("scribe-chat-send");

  // Simulated speech triggers for Dr. Vance
  const consultationScript = [
    {
      speaker: "Dr. Vance",
      text: "Good afternoon, Sarah. Thank you for connecting on time. How are you feeling today?",
    },
    {
      speaker: "Dr. Vance",
      text: "I've reviewed your lipid panel results from last month. Your total cholesterol is slightly elevated at 210 mg/dL.",
    },
    {
      speaker: "Dr. Vance",
      text: "However, your HDL count looks excellent, which gives us a solid ratio. I see you've also been tracking your vitals.",
    },
    {
      speaker: "Dr. Vance",
      text: "Your resting heart rate is sitting nicely around 74 BPM. That's a great range for your activity level.",
    },
    {
      speaker: "Dr. Vance",
      text: "Have you experienced any shortness of breath or regular asthma tightness recently?",
    },
    {
      speaker: "Dr. Vance",
      text: "I will make a note here in your medical record. Let's continue monitoring and schedule a brief checkup in July.",
    },
  ];

  function addScribeLog(speaker, text) {
    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const line = document.createElement("div");
    line.className = "scribe-log-line";

    let speakerHTML = `<span class="scribe-log-speaker">${speaker}:</span>`;
    if (speaker === "[SYSTEM]") {
      line.style.borderLeftColor = "var(--text-dim)";
      speakerHTML = `<span style="color: var(--text-dim); font-weight:600;">[SYSTEM]</span>`;
    } else if (speaker === "You") {
      line.style.borderLeftColor = "var(--secondary)";
      speakerHTML = `<span style="color: var(--secondary); font-weight:600;">You:</span>`;
    }

    line.innerHTML = `
            <span class="scribe-log-timestamp">${time}</span>
            ${speakerHTML}
            <span>${text}</span>
        `;
    scribeFeed.appendChild(line);
    scribeFeed.scrollTop = scribeFeed.scrollHeight;
  }

  function initiateCall(consult) {
    if (state.callActive) return;

    state.callActive = true;
    state.dialogueIndex = 0;

    document.getElementById("video-partner-name").textContent =
      `${consult.doctorName} (${consult.specialty})`;

    // System Startup Log
    addScribeLog(
      "[SYSTEM]",
      `Secure peer-to-peer room connected. Room ID: CS-V-${consult.id}`,
    );

    // Simulating connection lag
    setTimeout(() => {
      if (!state.callActive) return;

      // Turn on Doctor camera
      drVideo.style.opacity = "1";
      drPlaceholder.style.display = "none";
      addScribeLog(
        "[SYSTEM]",
        `${consult.doctorName} joined the consultation.`,
      );
      showToast(`${consult.doctorName} has entered the room.`);

      // Show Subtitles overlay
      subtitlesBar.style.display = "block";

      // Kick off Dialogue simulation
      runDialogueTick(consult.doctorName);
    }, 1800);
  }

  function runDialogueTick(doctorName) {
    if (!state.callActive || state.dialogueIndex >= consultationScript.length) {
      if (state.callActive) {
        subtitlesBar.style.display = "none";
      }
      return;
    }

    const line = consultationScript[state.dialogueIndex];

    speakerLabel.textContent = `${doctorName}:`;
    phraseLabel.textContent = line.text;

    addScribeLog(doctorName, line.text);
    state.dialogueIndex++;

    // Trigger next line after 7 seconds
    state.dialogueTimer = setTimeout(() => {
      runDialogueTick(doctorName);
    }, 7000);
  }

  function terminateCall() {
    if (!state.callActive) return;

    state.callActive = false;
    clearTimeout(state.dialogueTimer);

    // Turn off camera visuals
    drVideo.style.opacity = "0";
    drPlaceholder.style.display = "flex";
    subtitlesBar.style.display = "none";

    addScribeLog("[SYSTEM]", "Telemedicine consultation session disconnected.");
    showToast("Consultation ended.", "info");
  }

  // Call Control Toggles
  btnMute.addEventListener("click", () => {
    state.micMuted = !state.micMuted;
    if (state.micMuted) {
      btnMute.classList.add("active-off");
      btnMute.innerHTML = `<i data-lucide="mic-off"></i>`;
      document.getElementById("my-audio-status-dot").style.background =
        "var(--danger)";
      document.getElementById("my-audio-status-dot").style.boxShadow =
        "0 0 5px var(--danger)";
      addScribeLog("[SYSTEM]", "Microphone muted by patient.");
    } else {
      btnMute.classList.remove("active-off");
      btnMute.innerHTML = `<i data-lucide="mic"></i>`;
      document.getElementById("my-audio-status-dot").style.background =
        "var(--success)";
      document.getElementById("my-audio-status-dot").style.boxShadow =
        "0 0 5px var(--success)";
      addScribeLog("[SYSTEM]", "Microphone unmuted.");
    }
    lucide.createIcons();
  });

  btnCam.addEventListener("click", () => {
    state.cameraOn = !state.cameraOn;
    if (!state.cameraOn) {
      btnCam.classList.add("active-off");
      myVideo.style.opacity = "0";
      myPlaceholder.style.display = "flex";
      addScribeLog("[SYSTEM]", "Webcam deactivated by patient.");
    } else {
      btnCam.classList.remove("active-off");
      myVideo.style.opacity = "1";
      myPlaceholder.style.display = "none";
      addScribeLog("[SYSTEM]", "Webcam activated.");
    }
  });

  btnHangUp.addEventListener("click", () => {
    terminateCall();
  });

  // Chat interface inside telehealth Scribe
  function sendMessage() {
    const text = scribeChatInput.value.trim();
    if (!text) return;

    addScribeLog("You", text);
    scribeChatInput.value = "";

    if (state.callActive) {
      // Simulated instant feedback from Doctor
      setTimeout(() => {
        if (!state.callActive) return;
        addScribeLog(
          "Dr. Alana Vance",
          "Understood. I will verify that symptom profile against your diagnostic records immediately.",
        );
        speakerLabel.textContent = "Dr. Alana Vance:";
        phraseLabel.textContent =
          "Understood. I will verify that symptom profile against your diagnostic records immediately.";
      }, 1500);
    } else {
      // Simulated feedback from CareSphere AI Assistant
      setTimeout(() => {
        addScribeLog(
          "AI Assistant",
          "Your message has been archived to the medical consultation record. Please connect to a call to discuss in real-time.",
        );
      }, 1200);
    }
  }

  scribeChatSend.addEventListener("click", sendMessage);
  scribeChatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendMessage();
  });

  // ----------------------------------------------------
  // APPOINTMENT SCHEDULER & CALENDAR
  // ----------------------------------------------------
  const daysWrapper = document.getElementById("calendar-days-wrapper");
  const monthTitle = document.getElementById("cal-month-title");
  const dateLabel = document.getElementById("selected-slot-date-label");
  const slotsWrapper = document.getElementById("slots-list-wrapper");
  const btnConfirmBooking = document.getElementById(
    "confirm-booking-action-btn",
  );

  let currentYear = 2026;
  let currentMonth = 5; // June (0-indexed)

  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const slotsDatabase = {
    "09:00 AM": { booked: false },
    "10:30 AM": { booked: true },
    "11:00 AM": { booked: false },
    "01:00 PM": { booked: false },
    "02:30 PM": { booked: true },
    "03:30 PM": { booked: false },
  };

  function renderCalendar(year, month) {
    daysWrapper.innerHTML = "";
    monthTitle.textContent = `${monthNames[month]} ${year}`;

    // Get first day of the month
    const firstDayIndex = new Date(year, month, 1).getDay();
    // Get number of days in the month
    const totalDays = new Date(year, month + 1, 0).getDate();
    // Get number of days in previous month
    const prevMonthTotalDays = new Date(year, month, 0).getDate();

    // Render previous month's tail days (muted)
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const cell = document.createElement("div");
      cell.className = "calendar-cell muted";
      cell.textContent = prevMonthTotalDays - i;
      daysWrapper.appendChild(cell);
    }

    // Render current month's days
    for (let day = 1; day <= totalDays; day++) {
      const cell = document.createElement("div");
      cell.className = "calendar-cell";
      cell.textContent = day;

      const dateString = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      cell.setAttribute("data-date", dateString);

      // Add visual dot for preset appointments
      if (day === 8 || day === 22) {
        cell.classList.add("has-appointment");
      }

      // Click Handler
      cell.addEventListener("click", () => {
        document
          .querySelectorAll(".calendar-cell")
          .forEach((c) => c.classList.remove("active-selected"));
        cell.classList.add("active-selected");
        state.selectedDate = dateString;
        state.selectedSlot = null;

        const formattedDate = new Date(year, month, day).toLocaleDateString(
          [],
          { weekday: "long", month: "long", day: "numeric", year: "numeric" },
        );
        dateLabel.textContent = formattedDate;

        renderSlots();
      });

      // Default selection
      if (day === 15 && month === 5) {
        cell.classList.add("active-selected");
        const formattedDate = new Date(year, month, day).toLocaleDateString(
          [],
          { weekday: "long", month: "long", day: "numeric", year: "numeric" },
        );
        dateLabel.textContent = formattedDate;
      }

      daysWrapper.appendChild(cell);
    }

    // Render next month's starting days (muted) to fill 42 cells grid
    const totalRendered = firstDayIndex + totalDays;
    const remainingCells = 42 - totalRendered;
    for (let i = 1; i <= remainingCells; i++) {
      const cell = document.createElement("div");
      cell.className = "calendar-cell muted";
      cell.textContent = i;
      daysWrapper.appendChild(cell);
    }

    renderSlots();
  }

  function renderSlots() {
    slotsWrapper.innerHTML = "";

    Object.keys(slotsDatabase).forEach((time) => {
      const slot = slotsDatabase[time];
      const btn = document.createElement("button");
      btn.className = "slot-option-btn";
      if (slot.booked) {
        btn.classList.add("booked");
        btn.disabled = true;
      }
      btn.textContent = time;

      btn.addEventListener("click", () => {
        if (slot.booked) return;

        slotsWrapper
          .querySelectorAll(".slot-option-btn")
          .forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        state.selectedSlot = time;
      });

      slotsWrapper.appendChild(btn);
    });
  }

  // Calendar navigations
  document.getElementById("cal-prev-month").addEventListener("click", () => {
    currentMonth--;
    if (currentMonth < 0) {
      currentMonth = 11;
      currentYear--;
    }
    renderCalendar(currentYear, currentMonth);
  });

  document.getElementById("cal-next-month").addEventListener("click", () => {
    currentMonth++;
    if (currentMonth > 11) {
      currentMonth = 0;
      currentYear++;
    }
    renderCalendar(currentYear, currentMonth);
  });

  renderCalendar(currentYear, currentMonth);

  // Confirm booking event
  btnConfirmBooking.addEventListener("click", () => {
    if (!state.selectedSlot) {
      showToast("Please choose an available appointment slot.", "info");
      return;
    }

    const docSelect = document.getElementById("booking-doc-select");
    const docName = docSelect.value;
    const docSpecialty = docSelect.options[docSelect.selectedIndex].text
      .split("(")[1]
      .slice(0, -1);
    const reason = document.getElementById("booking-reason-select").value;

    // Parse date for visual display
    const dateObj = new Date(state.selectedDate);
    const dateString = dateObj.toLocaleDateString([], {
      month: "short",
      day: "numeric",
    });

    // Add to consultations
    const newConsult = {
      id: state.consultations.length + 1,
      doctorName: docName,
      specialty: docSpecialty,
      avatar: docName.includes("Vance")
        ? "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=100&h=100&q=80"
        : docName.includes("Chen")
          ? "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=100&h=100&q=80"
          : "https://images.unsplash.com/photo-1594824813573-246434e33963?auto=format&fit=crop&w=100&h=100&q=80",
      time: `${dateString} at ${state.selectedSlot}`,
      rawTime: state.selectedSlot,
      canJoin: false,
    };

    state.consultations.push(newConsult);
    showToast(`Consultation successfully booked with ${docName}!`);

    // Reset selections
    state.selectedSlot = null;
    renderSlots();
    renderConsultations();
    navigateToSection("dashboard-sect");
  });

  // ----------------------------------------------------
  // SOS / EMERGENCY MODAL POPUP
  // ----------------------------------------------------
  const emergencyBtn = document.getElementById("emergency-panic-btn");
  const emergencyModal = document.getElementById("emergency-modal");
  const emergencyClose = document.getElementById("emergency-modal-close");
  const emergencyCancel = document.getElementById("emergency-cancel-btn");
  const emergencyConfirm = document.getElementById("emergency-confirm-btn");

  emergencyBtn.addEventListener("click", () => {
    emergencyModal.classList.add("active");
  });

  function closeEmergencyModal() {
    emergencyModal.classList.remove("active");
  }

  emergencyClose.addEventListener("click", closeEmergencyModal);
  emergencyCancel.addEventListener("click", closeEmergencyModal);

  emergencyConfirm.addEventListener("click", () => {
    closeEmergencyModal();
    showToast(
      "CRITICAL ALERT: Emergency beacon active. Clinical team notified.",
      "success",
    );
  });

  // ----------------------------------------------------
  // DATABASE STATS RENDERING & INTEGRATION
  // ----------------------------------------------------
  function fetchDbStats() {
    fetch(`${API_URL}/api/db-stats`)
      .then((res) => {
        if (!res.ok) throw new Error("Database stats endpoint failed");
        return res.json();
      })
      .then((payload) => {
        if (payload.success) {
          renderDbStats(payload.data);
        } else {
          showToast("Failed to fetch database stats", "error");
        }
      })
      .catch((err) => {
        console.error("DB Stats Error:", err);
        showToast("Error connecting to database stats API", "error");
      });
  }

  function formatBytes(bytes, decimals = 2) {
    if (!+bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
  }

  function formatUptime(seconds) {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    
    const parts = [];
    if (d > 0) parts.push(`${d}d`);
    if (h > 0) parts.push(`${h}h`);
    if (m > 0) parts.push(`${m}m`);
    parts.push(`${s}s`);
    return parts.join(" ");
  }

  function renderDbStats(data) {
    // 1. Summary Cards
    document.getElementById("db-stat-host").textContent = data.host;
    document.getElementById("db-stat-total-dbs").textContent = data.totalDbs;
    document.getElementById("db-stat-total-cols").textContent = data.totalCollections;
    document.getElementById("db-stat-edition").textContent = data.edition;
    document.getElementById("db-stat-cluster").innerHTML = `<span>Cluster: <strong>${data.clusterType}</strong></span>`;
    document.getElementById("db-stat-uptime").textContent = formatUptime(data.uptime);

    // Update status dot/text if connected
    const statusFooter = document.getElementById("db-stat-status");
    statusFooter.innerHTML = `
      <span class="status-indicator online"></span>
      <span>Connected (v${data.version})</span>
    `;

    // 2. Database List and Collections
    const dbListContainer = document.getElementById("db-list-container");
    dbListContainer.innerHTML = "";
    
    data.dbs.forEach((db) => {
      const dbItem = document.createElement("div");
      dbItem.className = "db-info-item";
      
      const collectionsTags = db.collections.map(c => `<span class="db-col-tag">${c}</span>`).join("");
      
      dbItem.innerHTML = `
        <div class="db-info-meta">
          <span class="db-info-name">${db.name}</span>
          <span class="db-info-size">${formatBytes(db.sizeOnDisk)}</span>
        </div>
        <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 500;">Collections (${db.collectionsCount}):</div>
        <div class="db-info-collections">
          ${db.collectionsCount > 0 ? collectionsTags : '<span style="font-size: 0.72rem; color: var(--text-dim); font-style: italic;">None</span>'}
        </div>
      `;
      dbListContainer.appendChild(dbItem);
    });

    // 3. Collection Breakdown for caresphere DB Inspector
    const inspectorColsList = document.getElementById("inspector-collections-list");
    inspectorColsList.innerHTML = "";

    if (data.caresphereCollections && data.caresphereCollections.length > 0) {
      data.caresphereCollections.forEach((col) => {
        const colBtn = document.createElement("button");
        colBtn.className = "collection-item-btn";
        colBtn.setAttribute("data-col", col.name);
        
        colBtn.innerHTML = `
          <span class="collection-item-name">${col.name}</span>
          <span class="collection-item-count">${col.documentCount}</span>
        `;
        
        colBtn.addEventListener("click", () => {
          // Toggle selected class
          inspectorColsList.querySelectorAll(".collection-item-btn").forEach(b => b.classList.remove("selected"));
          colBtn.classList.add("selected");
          
          // Fetch and display sample documents
          inspectCollection(col.name, col.documentCount);
        });

        inspectorColsList.appendChild(colBtn);
      });
    } else {
      inspectorColsList.innerHTML = `<div style="text-align: center; color: var(--text-dim); padding: 12px; font-size: 0.8rem;">No collections found.</div>`;
    }
  }

  // Helper to escape HTML for security in document JSON viewer
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // Syntax highlighting for JSON
  function syntaxHighlightJson(json) {
    if (typeof json !== 'string') {
      json = JSON.stringify(json, undefined, 2);
    }
    json = escapeHtml(json);
    return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g, function (match) {
      let cls = 'json-number';
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          cls = 'json-property';
        } else {
          cls = 'json-string';
        }
      } else if (/true|false/.test(match)) {
        cls = 'json-boolean';
      } else if (/null/.test(match)) {
        cls = 'json-null';
      }
      return '<span class="' + cls + '">' + match + '</span>';
    });
  }

  function inspectCollection(colName, totalDocs) {
    const colTitleEl = document.getElementById("inspector-selected-col-title");
    const colCountEl = document.getElementById("inspector-selected-col-count");
    const docContainer = document.getElementById("inspector-documents-container");

    colTitleEl.textContent = `Collection: ${colName}`;
    colCountEl.textContent = `(${totalDocs} records total)`;
    
    docContainer.innerHTML = `
      <div class="viewer-placeholder" style="flex-direction: row; gap: 8px;">
        <i data-lucide="loader-2" class="animate-spin" style="color: var(--primary); width: 18px; height: 18px;"></i>
        <span>Fetching sample records...</span>
      </div>
    `;
    lucide.createIcons();

    fetch(`${API_URL}/api/db-stats/collection/${colName}`)
      .then((res) => {
        if (!res.ok) throw new Error("Document inspection endpoint failed");
        return res.json();
      })
      .then((payload) => {
        if (payload.success) {
          renderSampleDocuments(payload.data, docContainer);
        } else {
          docContainer.innerHTML = `<div class="viewer-placeholder"><p style="color: var(--danger)">Error: ${payload.message}</p></div>`;
        }
      })
      .catch((err) => {
        console.error("Inspector error:", err);
        docContainer.innerHTML = `<div class="viewer-placeholder"><p style="color: var(--danger)">Failed to connect to data inspector API</p></div>`;
      });
  }

  function renderSampleDocuments(docs, container) {
    container.innerHTML = "";
    
    if (docs.length === 0) {
      container.innerHTML = `
        <div class="viewer-placeholder">
          <i data-lucide="info" style="width: 36px; height: 36px; color: var(--text-dim); margin-bottom: 8px;"></i>
          <p>This collection is empty. No documents to display.</p>
        </div>
      `;
      lucide.createIcons();
      return;
    }

    docs.forEach((doc, idx) => {
      const docBox = document.createElement("div");
      docBox.className = "doc-entry-box";
      
      docBox.innerHTML = `
        <span class="doc-entry-num">#${idx + 1}</span>
        <pre class="json-pre">${syntaxHighlightJson(doc)}</pre>
      `;
      container.appendChild(docBox);
    });
  }
});
